"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Propiedades del contenedor de revelado progresivo al hacer scroll. */
export interface ScrollRevealProps {
  children: React.ReactNode;
  /** Retraso directo en milisegundos para cascada controlada. */
  retrasoMs?: number;
  /** Índice del elemento hermano para calcular retraso escalonado automático (75ms por paso). */
  indice?: number;
  /** Umbral de visibilidad del IntersectionObserver (0 a 1). */
  umbral?: number;
  /** Etiqueta HTML semántica a renderizar. */
  as?: "div" | "section" | "article" | "li";
  className?: string;
}

/**
 * Envuelve secciones o tarjetas para revelarlas una sola vez al entrar en el viewport
 * mediante `IntersectionObserver`, respetando `prefers-reduced-motion` y sin secuestrar el scroll.
 */
export function ScrollReveal({
  children,
  retrasoMs,
  indice = 0,
  umbral = 0.1,
  as = "div",
  className,
}: ScrollRevealProps) {
  const ref = React.useRef<HTMLElement>(null);
  const [visible, setVisible] = React.useState(false);

  const delayCalculado =
    typeof retrasoMs === "number" ? retrasoMs : Math.min(indice * 75, 360);

  React.useEffect(() => {
    const nodo = ref.current;
    if (!nodo) return;

    const prefiereMenosMovimiento =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefiereMenosMovimiento || typeof IntersectionObserver === "undefined") {
      const frame = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(frame);
    }

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) {
            setVisible(true);
            observador.unobserve(entrada.target);
          }
        }
      },
      { threshold: umbral, rootMargin: "0px 0px -24px 0px" }
    );

    observador.observe(nodo);
    return () => observador.disconnect();
  }, [umbral]);

  const Etiqueta = as;

  return (
    <Etiqueta
      ref={ref as React.Ref<never>}
      style={
        delayCalculado > 0 && visible
          ? { transitionDelay: `${delayCalculado}ms` }
          : undefined
      }
      className={cn("revelar-scroll", visible && "es-visible", className)}
    >
      {children}
    </Etiqueta>
  );
}
