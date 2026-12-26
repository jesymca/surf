import { cn } from "@/lib/utils";

/** Configuración visual accesible de los colores oficiales de lycra en el agua. */
export interface EstiloLycra {
  nombre: string;
  swatchClass: string;
  badgeClass: string;
}

export const ESTILOS_LYCRA: Record<string, EstiloLycra> = {
  ROJO: {
    nombre: "Rojo",
    swatchClass: "bg-[#dc2626] border-[#991b1b]",
    badgeClass: "bg-[#dc2626] text-white border-[#991b1b]",
  },
  AZUL: {
    nombre: "Azul",
    swatchClass: "bg-[#2563eb] border-[#1e40af]",
    badgeClass: "bg-[#2563eb] text-white border-[#1e40af]",
  },
  VERDE: {
    nombre: "Verde",
    swatchClass: "bg-[#16a34a] border-[#166534]",
    badgeClass: "bg-[#16a34a] text-white border-[#166534]",
  },
  AMARILLO: {
    nombre: "Amarillo",
    swatchClass: "bg-[#eab308] border-[#a16207]",
    badgeClass: "bg-[#eab308] text-ocean-deep border-[#a16207]",
  },
  BLANCO: {
    nombre: "Blanco",
    swatchClass: "bg-[#f8fafc] border-slate-400",
    badgeClass: "bg-[#f8fafc] text-ocean border-slate-400",
  },
  NEGRO: {
    nombre: "Negro",
    swatchClass: "bg-[#0f172a] border-slate-950",
    badgeClass: "bg-[#0f172a] text-white border-slate-950",
  },
};

/**
 * Obtiene los estilos visuales correspondientes a un color de lycra.
 */
export function obtenerEstiloLycra(color: string | null | undefined): EstiloLycra {
  const clave = (color ?? "").trim().toUpperCase();
  return (
    ESTILOS_LYCRA[clave] ?? {
      nombre: color || "Sin lycra",
      swatchClass: "bg-slate-400 border-slate-600",
      badgeClass: "bg-slate-200 text-ocean border-slate-400",
    }
  );
}

/**
 * Indicador cromático de lycra para identificar surfistas dentro del heat.
 */
export function LycraChip({
  color,
  mostrarTexto = false,
  className,
}: {
  color: string | null | undefined;
  mostrarTexto?: boolean;
  className?: string;
}) {
  const estilo = obtenerEstiloLycra(color);

  if (mostrarTexto) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase",
          estilo.badgeClass,
          className
        )}
      >
        <span
          className={cn(
            "size-2.5 shrink-0 rounded-full border border-black/20",
            estilo.swatchClass
          )}
          aria-hidden="true"
        />
        <span>{estilo.nombre}</span>
      </span>
    );
  }

  return (
    <span
      title={`Lycra ${estilo.nombre}`}
      aria-label={`Lycra ${estilo.nombre}`}
      className={cn(
        "inline-block size-3.5 shrink-0 rounded-sm border shadow-xs",
        estilo.swatchClass,
        className
      )}
    />
  );
}

const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

/**
 * Formatea una fecha `YYYY-MM-DD` sin desplazamientos por zona horaria.
 */
export function formatearFechaSinDesfase(fechaIso: string | null | undefined): string {
  if (!fechaIso) return "Por definir";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(fechaIso.trim());
  if (!match) return fechaIso;
  const anio = match[1];
  const mesIdx = Number(match[2]) - 1;
  const dia = Number(match[3]);
  const mesNombre = MESES_CORTOS[mesIdx] ?? match[2];
  return `${dia} ${mesNombre} ${anio}`;
}

/**
 * Valida y normaliza una URL de transmisión en vivo para incrustación segura en iframe.
 * Retorna `{ embedUrl, externalUrl }` garantizando protocolo `https:` válido.
 */
export function normalizarUrlTransmision(urlCruda: string | null | undefined): {
  embedUrl: string | null;
  externalUrl: string | null;
} {
  if (!urlCruda || !urlCruda.trim()) {
    return { embedUrl: null, externalUrl: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(urlCruda.trim());
  } catch {
    return { embedUrl: null, externalUrl: null };
  }

  if (parsed.protocol !== "https:") {
    return { embedUrl: null, externalUrl: null };
  }

  const host = parsed.hostname.toLowerCase();

  if (host === "youtu.be") {
    const videoId = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    if (videoId) {
      return {
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
        externalUrl: parsed.toString(),
      };
    }
  }

  if (host === "www.youtube.com" || host === "youtube.com") {
    if (parsed.pathname.startsWith("/embed/")) {
      return { embedUrl: parsed.toString(), externalUrl: parsed.toString() };
    }
    const videoId =
      parsed.searchParams.get("v") ||
      (parsed.pathname.startsWith("/live/")
        ? parsed.pathname.replace("/live/", "").split("/")[0]
        : null);
    if (videoId) {
      return {
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
        externalUrl: parsed.toString(),
      };
    }
  }

  if (host === "player.vimeo.com" && parsed.pathname.startsWith("/video/")) {
    return { embedUrl: parsed.toString(), externalUrl: parsed.toString() };
  }

  if (host === "vimeo.com") {
    const videoId = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    if (videoId && /^\d+$/.test(videoId)) {
      return {
        embedUrl: `https://player.vimeo.com/video/${videoId}`,
        externalUrl: parsed.toString(),
      };
    }
  }

  return { embedUrl: null, externalUrl: parsed.toString() };
}
