import crypto from "node:crypto";
import { ServicioBase } from "./ServicioBase";

export interface ResultadoSubidaR2 {
  url: string;
  key: string;
  mimeType: string;
  bytes: number;
}

interface RespuestaCloudflareAccounts {
  success?: boolean;
  result?: Array<{ id?: string; name?: string }>;
}

const MAX_BYTES_IMAGEN = 5 * 1024 * 1024; // 5 MB
const CACHE_GLOBAL_KEY = "__puertosurfR2AccountId";

function obtenerAccountCache(): string | null {
  const g = globalThis as Record<string, unknown>;
  return typeof g[CACHE_GLOBAL_KEY] === "string" ? (g[CACHE_GLOBAL_KEY] as string) : null;
}

function guardarAccountCache(accountId: string): void {
  const g = globalThis as Record<string, unknown>;
  g[CACHE_GLOBAL_KEY] = accountId;
}

function sha256Hex(datos: Buffer | string): string {
  return crypto.createHash("sha256").update(datos).digest("hex");
}

function hmacSha256(clave: Buffer | string, texto: string): Buffer {
  return crypto.createHmac("sha256", clave).update(texto).digest();
}

function detectarImagenPorMagicos(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  if (
    buffer.subarray(4, 8).toString("ascii") === "ftyp" &&
    ["avif", "avis"].includes(buffer.subarray(8, 12).toString("ascii"))
  ) {
    return { mime: "image/avif", ext: "avif" };
  }
  return null;
}

function limpiarSegmentoRuta(valor: string): string {
  return (
    valor
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 64) || "general"
  );
}

/**
 * Servicio POO para almacenamiento organizado de flyers y fotos de jurados en Cloudflare R2.
 * Firma peticiones S3 vía AWS Signature V4 usando exclusivamente variables de entorno.
 */
export class ServicioR2 extends ServicioBase {
  constructor() {
    super(15000, 1);
  }

  private obtenerConfiguracionEnv() {
    const publicBase = (process.env.PUBLIC_R2 || "").trim().replace(/\/+$/, "");
    const accessKeyId = (process.env.KEY_ID_R2 || "").trim();
    const secretAccessKey = (process.env.SECRET_ACCESS_ID_R2 || "").trim();
    const tokenApi = (process.env.TOKEN_R2 || "").trim();
    const bucket = (process.env.R2_BUCKET || "surf").trim();
    const accountIdEnv = (process.env.R2_ACCOUNT_ID || "").trim();

    if (!publicBase || !accessKeyId || !secretAccessKey) {
      throw new Error(
        "El almacenamiento de imágenes R2 no está configurado en el servidor."
      );
    }

    return {
      publicBase,
      accessKeyId,
      secretAccessKey,
      tokenApi,
      bucket,
      accountIdEnv,
    };
  }

  private async resolverAccountId(): Promise<string> {
    const { accountIdEnv, tokenApi } = this.obtenerConfiguracionEnv();
    if (accountIdEnv) return accountIdEnv;

    const cached = obtenerAccountCache();
    if (cached) return cached;

    if (!tokenApi) {
      throw new Error(
        "Falta R2_ACCOUNT_ID o TOKEN_R2 para identificar la cuenta de Cloudflare R2."
      );
    }

    const resp = await this.fetchJson<RespuestaCloudflareAccounts>(
      "https://api.cloudflare.com/client/v4/accounts",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${tokenApi}`,
        },
        cache: "no-store",
      }
    );

    const accountId = resp.result?.find((a) => Boolean(a.id))?.id;
    if (!resp.success || !accountId) {
      throw new Error(
        "No se pudo resolver la cuenta de Cloudflare R2 con las credenciales activas."
      );
    }

    guardarAccountCache(accountId);
    return accountId;
  }

  private firmarPeticionS3(params: {
    metodo: "PUT" | "DELETE";
    host: string;
    rutaCanonica: string;
    payload: Buffer | string;
    contentType?: string;
    accessKeyId: string;
    secretAccessKey: string;
  }): Record<string, string> {
    const ahora = new Date();
    const amzDate = ahora.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const fechaCorta = amzDate.slice(0, 8);
    const payloadHash = sha256Hex(params.payload);

    const cabecerasMap = new Map<string, string>([
      ["host", params.host],
      ["x-amz-content-sha256", payloadHash],
      ["x-amz-date", amzDate],
    ]);
    if (params.contentType) {
      cabecerasMap.set("content-type", params.contentType);
    }

    const clavesOrdenadas = Array.from(cabecerasMap.keys()).sort();
    const cabecerasCanonicas = clavesOrdenadas
      .map((k) => `${k}:${cabecerasMap.get(k)}\n`)
      .join("");
    const headersFirmados = clavesOrdenadas.join(";");

    const solicitudCanonica = [
      params.metodo,
      params.rutaCanonica,
      "",
      cabecerasCanonicas,
      headersFirmados,
      payloadHash,
    ].join("\n");

    const alcance = `${fechaCorta}/auto/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      alcance,
      sha256Hex(solicitudCanonica),
    ].join("\n");

    const kFecha = hmacSha256(`AWS4${params.secretAccessKey}`, fechaCorta);
    const kRegion = hmacSha256(kFecha, "auto");
    const kServicio = hmacSha256(kRegion, "s3");
    const kSigning = hmacSha256(kServicio, "aws4_request");
    const firma = crypto
      .createHmac("sha256", kSigning)
      .update(stringToSign)
      .digest("hex");

    const resultado: Record<string, string> = {
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${alcance}, SignedHeaders=${headersFirmados}, Signature=${firma}`,
    };
    if (params.contentType) {
      resultado["Content-Type"] = params.contentType;
      resultado["Cache-Control"] = "public, max-age=31536000, immutable";
    }
    return resultado;
  }

  /**
   * Sube una imagen validada a Cloudflare R2 dentro de una estructura organizada por entidad.
   */
  public static async subirImagen(params: {
    buffer: Buffer;
    categoria: "flyers" | "jurados" | "surfistas";
    carpetaId: string;
    prefijoArchivo?: string;
  }): Promise<ResultadoSubidaR2> {
    const instancia = new ServicioR2();
    return instancia.subirImagen(params);
  }

  public async subirImagen(params: {
    buffer: Buffer;
    categoria: "flyers" | "jurados" | "surfistas";
    carpetaId: string;
    prefijoArchivo?: string;
  }): Promise<ResultadoSubidaR2> {
    if (params.buffer.length === 0) {
      throw new Error("El archivo de imagen está vacío.");
    }
    if (params.buffer.length > MAX_BYTES_IMAGEN) {
      throw new Error("La imagen supera el tamaño máximo permitido de 5 MB.");
    }

    const detectado = detectarImagenPorMagicos(params.buffer);
    if (!detectado) {
      throw new Error(
        "Formato de imagen no permitido. Usa JPG, PNG, WebP o AVIF."
      );
    }

    const cfg = this.obtenerConfiguracionEnv();
    const accountId = await this.resolverAccountId();
    const host = `${accountId}.r2.cloudflarestorage.com`;
    const carpeta = limpiarSegmentoRuta(params.carpetaId);
    const prefijo = limpiarSegmentoRuta(
      params.prefijoArchivo ?? (params.categoria === "flyers" ? "flyer" : "foto")
    );
    const sufijo = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const baseCarpeta =
      params.categoria === "flyers"
        ? "eventos"
        : params.categoria === "surfistas"
          ? "surfistas"
          : "jurados";
    const key = `${baseCarpeta}/${carpeta}/${prefijo}-${sufijo}.${detectado.ext}`;

    const rutaCanonica = `/${cfg.bucket}/${key
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;

    const headers = this.firmarPeticionS3({
      metodo: "PUT",
      host,
      rutaCanonica,
      payload: params.buffer,
      contentType: detectado.mime,
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    });

    const resp = await fetch(`https://${host}${rutaCanonica}`, {
      method: "PUT",
      headers,
      body: new Uint8Array(params.buffer),
      signal: AbortSignal.timeout(this.timeoutPorDefectoMs),
    });

    if (!resp.ok) {
      throw new Error(
        `No se pudo almacenar la imagen en Cloudflare R2 (HTTP ${resp.status}).`
      );
    }

    return {
      url: `${cfg.publicBase}/${key}`,
      key,
      mimeType: detectado.mime,
      bytes: params.buffer.length,
    };
  }

  /**
   * Elimina de forma segura un objeto previo en R2 sin interrumpir flujos principales ante fallos aislados.
   */
  public static async eliminarObjetoSeguro(key: string | null | undefined): Promise<void> {
    if (!key || !key.trim()) return;
    try {
      const instancia = new ServicioR2();
      const cfg = instancia.obtenerConfiguracionEnv();
      const accountId = await instancia.resolverAccountId();
      const host = `${accountId}.r2.cloudflarestorage.com`;
      const rutaCanonica = `/${cfg.bucket}/${key
        .trim()
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;
      const headers = instancia.firmarPeticionS3({
        metodo: "DELETE",
        host,
        rutaCanonica,
        payload: "",
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      });
      await fetch(`https://${host}${rutaCanonica}`, {
        method: "DELETE",
        headers,
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      // Eliminación en segundo plano no bloqueante
    }
  }
}
