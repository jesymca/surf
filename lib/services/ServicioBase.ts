/**
 * Error tipado para peticiones HTTP o fallos de red en la capa de servicios.
 */
export class ErrorServicioHttp extends Error {
  public readonly status: number;
  public readonly url: string;
  public readonly detalle?: string;

  /**
   * Inicializa una instancia de error HTTP seguro.
   * @param mensaje - Mensaje descriptivo en español para diagnóstico.
   * @param status - Código HTTP devuelto o 0 si fue un error de red/timeout.
   * @param url - URL consultada.
   * @param detalle - Información adicional opcional del fallo.
   */
  constructor(mensaje: string, status: number, url: string, detalle?: string) {
    super(mensaje);
    this.name = "ErrorServicioHttp";
    this.status = status;
    this.url = url;
    this.detalle = detalle;
  }
}

/**
 * Opciones extendidas para peticiones JSON con soporte de timeout y reintentos.
 */
export interface OpcionesFetchJson extends RequestInit {
  /** Tiempo máximo de espera por intento en milisegundos (por defecto 8000 ms). */
  timeoutMs?: number;
  /** Cantidad de reintentos ante fallos de red o errores 5xx (por defecto 1). */
  reintentos?: number;
}

/**
 * Clase base orientada a objetos para servicios HTTP y de dominio.
 * Centraliza llamadas JSON con timeout mediante AbortController, cabeceras seguras
 * y normalización uniforme de errores.
 */
export abstract class ServicioBase {
  protected readonly timeoutPorDefectoMs: number;
  protected readonly reintentosPorDefecto: number;

  /**
   * Configura los parámetros base de resiliencia HTTP para el servicio hijo.
   * @param timeoutPorDefectoMs - Timeout base en milisegundos.
   * @param reintentosPorDefecto - Número base de reintentos ante fallos transitorios.
   */
  constructor(timeoutPorDefectoMs = 8000, reintentosPorDefecto = 1) {
    this.timeoutPorDefectoMs = timeoutPorDefectoMs;
    this.reintentosPorDefecto = reintentosPorDefecto;
  }

  /**
   * Ejecuta una petición HTTP esperando respuesta JSON con control de timeout y reintentos.
   * @param url - Dirección URL de destino.
   * @param options - Opciones estándar de fetch junto con timeoutMs y reintentos.
   * @returns Carga útil JSON tipada como `T`.
   */
  protected async fetchJson<T>(
    url: string,
    options: OpcionesFetchJson = {}
  ): Promise<T> {
    const {
      timeoutMs = this.timeoutPorDefectoMs,
      reintentos = this.reintentosPorDefecto,
      headers: headersEntrada,
      signal: signalExterna,
      ...restoOpciones
    } = options;

    const cabeceras = new Headers(headersEntrada);
    if (!cabeceras.has("Accept")) {
      cabeceras.set("Accept", "application/json");
    }
    if (
      restoOpciones.body &&
      !(restoOpciones.body instanceof FormData) &&
      !cabeceras.has("Content-Type")
    ) {
      cabeceras.set("Content-Type", "application/json");
    }

    let ultimoError: unknown;
    const totalIntentos = Math.max(1, reintentos + 1);

    for (let intento = 1; intento <= totalIntentos; intento += 1) {
      const controlador = new AbortController();
      const temporizador = setTimeout(() => controlador.abort(), timeoutMs);

      const cancelarPorExterna = () => controlador.abort();
      if (signalExterna) {
        if (signalExterna.aborted) {
          clearTimeout(temporizador);
          throw new ErrorServicioHttp(
            "La petición HTTP fue cancelada antes de iniciarse.",
            0,
            url
          );
        }
        signalExterna.addEventListener("abort", cancelarPorExterna, { once: true });
      }

      try {
        const respuesta = await fetch(url, {
          ...restoOpciones,
          headers: cabeceras,
          signal: controlador.signal,
        });

        const textoCrudo = await respuesta.text();

        if (!respuesta.ok) {
          const errorHttp = new ErrorServicioHttp(
            `Error HTTP ${respuesta.status} al consultar el servicio externo.`,
            respuesta.status,
            url,
            textoCrudo.slice(0, 300)
          );
          if (respuesta.status >= 500 && intento < totalIntentos) {
            ultimoError = errorHttp;
            continue;
          }
          throw errorHttp;
        }

        if (!textoCrudo.trim()) {
          return {} as T;
        }

        try {
          return JSON.parse(textoCrudo) as T;
        } catch {
          throw new ErrorServicioHttp(
            "La respuesta recibida no contiene un formato JSON válido.",
            respuesta.status,
            url,
            textoCrudo.slice(0, 200)
          );
        }
      } catch (error) {
        if (error instanceof ErrorServicioHttp) {
          ultimoError = error;
          if (error.status > 0 && error.status < 500) {
            throw error;
          }
        } else if (error instanceof Error && error.name === "AbortError") {
          ultimoError = new ErrorServicioHttp(
            `Tiempo de espera agotado (${timeoutMs} ms) al consultar el servicio externo.`,
            0,
            url
          );
        } else {
          ultimoError = new ErrorServicioHttp(
            `Fallo de red al conectar con el servicio externo: ${this.normalizarMensajeError(error)}`,
            0,
            url
          );
        }

        if (intento >= totalIntentos) {
          throw ultimoError;
        }
      } finally {
        clearTimeout(temporizador);
        if (signalExterna) {
          signalExterna.removeEventListener("abort", cancelarPorExterna);
        }
      }
    }

    throw ultimoError instanceof Error
      ? ultimoError
      : new ErrorServicioHttp("Error desconocido en petición HTTP.", 0, url);
  }

  /**
   * Convierte cualquier valor de error en un mensaje legible en español.
   * @param error - Excepción o valor capturado.
   * @returns Mensaje de error normalizado.
   */
  protected normalizarMensajeError(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    if (typeof error === "string" && error.trim().length > 0) {
      return error;
    }
    return "Ocurrió un error inesperado en el servicio.";
  }
}
