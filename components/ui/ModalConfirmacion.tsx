"use client";

import * as React from "react";
import { AlertTriangle, HelpCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Variantes visuales del diálogo de confirmación. */
export type VarianteConfirmacion = "primario" | "peligro" | "aviso";

/** Opciones aceptadas por `useConfirmar()` y `<ModalConfirmacion />`. */
export interface OpcionesConfirmacion {
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  variante?: VarianteConfirmacion;
}

interface SolicitudPendiente {
  opciones: OpcionesConfirmacion;
  resolver: (confirmado: boolean) => void;
}

const ConfirmDialogContext = React.createContext<
  ((opciones: OpcionesConfirmacion) => Promise<boolean>) | null
>(null);

/** Propiedades para usar `<ModalConfirmacion />` de forma declarativa. */
export interface ModalConfirmacionProps extends OpcionesConfirmacion {
  abierto: boolean;
  alConfirmar: () => void;
  alCancelar: () => void;
  cargando?: boolean;
}

/**
 * Diálogo modal accesible (`role="dialog"`, `aria-modal="true"`) que reemplaza
 * las confirmaciones nativas bloqueantes con soporte de `Escape`, focus-trap,
 * clic en backdrop y retorno automático del foco al elemento disparador.
 */
export function ModalConfirmacion({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  variante = "primario",
  alConfirmar,
  alCancelar,
  cargando = false,
}: ModalConfirmacionProps) {
  const tituloId = React.useId();
  const descripcionId = React.useId();
  const dialogoRef = React.useRef<HTMLDivElement>(null);
  const cancelarRef = React.useRef<HTMLButtonElement>(null);
  const focoPrevioRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!abierto) return;

    focoPrevioRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const idFrame = window.requestAnimationFrame(() => {
      cancelarRef.current?.focus();
    });

    const manejarTeclado = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !cargando) {
        evento.preventDefault();
        alCancelar();
        return;
      }

      if (evento.key !== "Tab" || !dialogoRef.current) return;
      const enfocables = Array.from(
        dialogoRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (enfocables.length === 0) return;

      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];

      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };

    document.addEventListener("keydown", manejarTeclado);

    return () => {
      window.cancelAnimationFrame(idFrame);
      document.removeEventListener("keydown", manejarTeclado);
      document.body.style.overflow = overflowPrevio;
      if (focoPrevioRef.current && typeof focoPrevioRef.current.focus === "function") {
        focoPrevioRef.current.focus();
      }
    };
  }, [abierto, alCancelar, cargando]);

  if (!abierto) return null;

  const esPeligro = variante === "peligro";
  const esAviso = variante === "aviso";

  return (
    <div
      className="modal-backdrop"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && !cargando) {
          alCancelar();
        }
      }}
    >
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descripcionId}
        className="modal-dialogo relative"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full",
                esPeligro
                  ? "bg-coral/15 text-coral"
                  : esAviso
                    ? "bg-sun/25 text-ocean-deep"
                    : "bg-foam text-ocean"
              )}
            >
              {esPeligro || esAviso ? (
                <AlertTriangle className="size-5" aria-hidden="true" />
              ) : (
                <HelpCircle className="size-5" aria-hidden="true" />
              )}
            </div>

            <div className="space-y-1.5">
              <h2
                id={tituloId}
                className="font-display text-lg font-bold text-ocean"
              >
                {titulo}
              </h2>
              <p
                id={descripcionId}
                className="text-sm leading-relaxed text-slate-600"
              >
                {mensaje}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={cargando}
            onClick={alCancelar}
            aria-label="Cerrar diálogo de confirmación"
            className="boton-tactil inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-foam hover:text-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun disabled:opacity-50"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={cancelarRef}
            type="button"
            disabled={cargando}
            onClick={alCancelar}
            className="boton-tactil inline-flex min-h-[42px] items-center justify-center rounded-lg border border-foam-dark bg-white px-4 py-2 text-sm font-semibold text-ocean hover:bg-foam focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun disabled:cursor-not-allowed disabled:opacity-50"
          >
            {textoCancelar}
          </button>

          <button
            type="button"
            disabled={cargando}
            onClick={alConfirmar}
            className={cn(
              "boton-tactil inline-flex min-h-[42px] items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun disabled:cursor-not-allowed disabled:opacity-50",
              esPeligro
                ? "bg-coral text-white hover:bg-[#d12d35]"
                : esAviso
                  ? "bg-sun text-ocean-deep hover:bg-sun-dark"
                  : "bg-ocean text-white hover:bg-ocean-deep"
            )}
          >
            {cargando ? "Procesando..." : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Proveedor global para invocación imperativa de confirmaciones mediante `useConfirmar()`.
 */
export function ConfirmDialogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [solicitud, setSolicitud] = React.useState<SolicitudPendiente | null>(
    null
  );
  const colaRef = React.useRef<SolicitudPendiente[]>([]);

  const procesarSiguiente = React.useCallback(() => {
    const siguiente = colaRef.current.shift() ?? null;
    setSolicitud(siguiente);
  }, []);

  const confirmar = React.useCallback((opciones: OpcionesConfirmacion) => {
    return new Promise<boolean>((resolver) => {
      const nueva: SolicitudPendiente = { opciones, resolver };
      setSolicitud((actual) => {
        if (!actual) return nueva;
        colaRef.current.push(nueva);
        return actual;
      });
    });
  }, []);

  const responder = React.useCallback(
    (resultado: boolean) => {
      if (!solicitud) return;
      solicitud.resolver(resultado);
      procesarSiguiente();
    },
    [solicitud, procesarSiguiente]
  );

  return (
    <ConfirmDialogContext.Provider value={confirmar}>
      {children}

      <ModalConfirmacion
        abierto={Boolean(solicitud)}
        titulo={solicitud?.opciones.titulo ?? ""}
        mensaje={solicitud?.opciones.mensaje ?? ""}
        textoConfirmar={solicitud?.opciones.textoConfirmar}
        textoCancelar={solicitud?.opciones.textoCancelar}
        variante={solicitud?.opciones.variante}
        alConfirmar={() => responder(true)}
        alCancelar={() => responder(false)}
      />
    </ConfirmDialogContext.Provider>
  );
}

/**
 * Hook que retorna una función asíncrona accesible para confirmar acciones críticas.
 */
export function useConfirmar(): (
  opciones: OpcionesConfirmacion
) => Promise<boolean> {
  const contexto = React.useContext(ConfirmDialogContext);
  if (!contexto) {
    throw new Error(
      "useConfirmar debe utilizarse dentro de <ConfirmDialogProvider>."
    );
  }
  return contexto;
}
