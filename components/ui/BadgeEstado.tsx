import * as React from "react";
import { cn } from "@/lib/utils";

/** Estados semánticos deportivos y administrativos soportados. */
export type EstadoBadge =
  | "EN_CURSO"
  | "FINALIZADO"
  | "PROGRAMADO"
  | "BORRADOR"
  | "ACTIVO"
  | "CONSULTA_GRATUITA"
  | "PENDIENTE"
  | "DEMO"
  | (string & {});

interface ConfiguracionEstado {
  etiqueta: string;
  clases: string;
  pulsante?: boolean;
}

const ESTADOS_CONFIG: Record<string, ConfiguracionEstado> = {
  EN_CURSO: {
    etiqueta: "En vivo",
    clases: "bg-coral text-white border border-coral shadow-sm",
    pulsante: true,
  },
  FINALIZADO: {
    etiqueta: "Finalizado",
    clases: "bg-[#dcfce7] text-[#166534] border border-[#86efac]",
  },
  PROGRAMADO: {
    etiqueta: "Programado",
    clases: "bg-ocean-light text-white border border-ocean-light",
  },
  BORRADOR: {
    etiqueta: "Borrador",
    clases: "bg-foam text-ocean border border-foam-dark",
  },
  ACTIVO: {
    etiqueta: "Activo",
    clases: "bg-[#dcfce7] text-[#166534] border border-[#86efac]",
  },
  CONSULTA_GRATUITA: {
    etiqueta: "Consulta gratuita",
    clases: "bg-sand text-ocean border border-sun-dark/45",
  },
  PENDIENTE: {
    etiqueta: "Pendiente",
    clases: "bg-sun/25 text-ocean-deep border border-sun-dark/55",
  },
  PENDIENTE_PAGO: {
    etiqueta: "Pendiente de pago",
    clases: "bg-sun/25 text-ocean-deep border border-sun-dark/55",
  },
  DEMO: {
    etiqueta: "Demo",
    clases: "bg-ocean-deep text-sun border border-sun/45",
  },
  CANCELADO: {
    etiqueta: "Cancelado",
    clases: "bg-slate-200 text-slate-800 border border-slate-300",
  },
  VENCIDO: {
    etiqueta: "Vencido",
    clases: "bg-coral/15 text-[#9f1239] border border-coral/35",
  },
  SUSPENDIDO: {
    etiqueta: "Suspendido",
    clases: "bg-coral/15 text-[#9f1239] border border-coral/35",
  },
  APROBADO: {
    etiqueta: "Aprobado",
    clases: "bg-[#dcfce7] text-[#166534] border border-[#86efac]",
  },
  RECHAZADO: {
    etiqueta: "Rechazado",
    clases: "bg-coral/15 text-[#9f1239] border border-coral/35",
  },
  SERIES_ARMADAS: {
    etiqueta: "Series armadas",
    clases: "bg-sand-light text-ocean border border-sun-dark/40",
  },
};

/** Propiedades del componente `<BadgeEstado />`. */
export interface BadgeEstadoProps {
  estado: EstadoBadge;
  etiqueta?: string;
  tamano?: "sm" | "md";
  className?: string;
}

/**
 * Insignia semántica de estado deportivo/administrativo alineada a la paleta Océano Marino.
 * El estado `EN_CURSO` incluye un indicador coral pulsante respetando `prefers-reduced-motion`.
 */
export function BadgeEstado({
  estado,
  etiqueta,
  tamano = "md",
  className,
}: BadgeEstadoProps) {
  const clave = String(estado).toUpperCase();
  const config = ESTADOS_CONFIG[clave] ?? {
    etiqueta: clave.replace(/_/g, " "),
    clases: "bg-foam text-ocean border border-foam-dark",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-display font-semibold tracking-wide whitespace-nowrap",
        tamano === "sm" ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs",
        config.clases,
        className
      )}
    >
      {config.pulsante ? (
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-white" />
        </span>
      ) : null}
      <span>{etiqueta ?? config.etiqueta}</span>
    </span>
  );
}
