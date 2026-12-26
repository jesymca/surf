"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

/** Propiedades del botón accesible para copiar datos bancarios o direcciones USDT. */
export interface CopiarDatoBtnProps {
  valor: string;
  etiqueta: string;
  className?: string;
}

/**
 * Botón táctil accesible para copiar valores al portapapeles con confirmación por Toast.
 */
export function CopiarDatoBtn({
  valor,
  etiqueta,
  className,
}: CopiarDatoBtnProps) {
  const toast = useToast();
  const [copiado, setCopiado] = React.useState(false);

  const manejarCopia = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      toast.exito(`${etiqueta} copiado al portapapeles.`);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch {
      toast.error(
        `No fue posible copiar automáticamente. Selecciona manualmente: ${etiqueta}.`
      );
    }
  };

  return (
    <button
      type="button"
      onClick={manejarCopia}
      aria-label={`Copiar ${etiqueta}`}
      className={cn(
        "boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-foam-dark bg-white px-2.5 py-1.5 text-xs font-semibold text-ocean hover:bg-foam",
        className
      )}
    >
      {copiado ? (
        <Check className="size-3.5 text-[#15803d]" aria-hidden="true" />
      ) : (
        <Copy className="size-3.5" aria-hidden="true" />
      )}
      <span>{copiado ? "Copiado" : "Copiar"}</span>
    </button>
  );
}
