"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Tamaños disponibles para el contenedor del diálogo modal. */
export type TamanoDialogo = "md" | "lg" | "xl";

/** Propiedades del modal base accesible reutilizable. */
export interface DialogoModalProps {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  descripcion?: string;
  tamano?: TamanoDialogo;
  children: React.ReactNode;
  pie?: React.ReactNode;
  cerrarConBackdrop?: boolean;
  className?: string;
}

const CLASES_TAMANO: Record<TamanoDialogo, string> = {
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

/**
 * Diálogo modal base reutilizable con tamaños `md`, `lg` y `xl`,
 * focus-trap, cierre con `Escape` y clic en backdrop, y retorno de foco.
 */
export function DialogoModal({
  abierto,
  alCerrar,
  titulo,
  descripcion,
  tamano = "md",
  children,
  pie,
  cerrarConBackdrop = true,
  className,
}: DialogoModalProps) {
  const tituloId = React.useId();
  const descripcionId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const cerrarBtnRef = React.useRef<HTMLButtonElement>(null);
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
      if (!panelRef.current) return;
      const primerEnfocable = panelRef.current.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      (primerEnfocable ?? cerrarBtnRef.current)?.focus();
    });

    const manejarTeclado = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        alCerrar();
        return;
      }

      if (evento.key !== "Tab" || !panelRef.current) return;
      const enfocables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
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
  }, [abierto, alCerrar]);

  if (!abierto) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(evento) => {
        if (cerrarConBackdrop && evento.target === evento.currentTarget) {
          alCerrar();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descripcion ? descripcionId : undefined}
        className={cn(
          "modal-dialogo flex max-h-[90vh] w-full flex-col p-0 overflow-hidden",
          CLASES_TAMANO[tamano],
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-foam-dark bg-ocean px-6 py-4 text-white">
          <div className="min-w-0 space-y-1">
            <h2
              id={tituloId}
              className="font-display text-lg font-bold tracking-tight text-white"
            >
              {titulo}
            </h2>
            {descripcion ? (
              <p id={descripcionId} className="text-sm text-foam-dark">
                {descripcion}
              </p>
            ) : null}
          </div>

          <button
            ref={cerrarBtnRef}
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar ventana"
            className="boton-tactil inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-white/15 bg-ocean-light/60 text-white hover:bg-ocean-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {pie ? (
          <div className="border-t border-foam-dark bg-foam/60 px-6 py-4">
            {pie}
          </div>
        ) : null}
      </div>
    </div>
  );
}
