"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Tipos soportados de notificación toast. */
export type TipoToast = "exito" | "error" | "aviso" | "info";

/** Parámetros para emitir una notificación toast. */
export interface OpcionesToast {
  tipo?: TipoToast;
  titulo?: string;
  mensaje: string;
  duracionMs?: number;
}

interface ToastItem extends Required<Omit<OpcionesToast, "titulo">> {
  id: string;
  titulo?: string;
}

interface ContextoToast {
  mostrar: (opciones: OpcionesToast) => string;
  exito: (mensaje: string, titulo?: string, duracionMs?: number) => string;
  error: (mensaje: string, titulo?: string, duracionMs?: number) => string;
  aviso: (mensaje: string, titulo?: string, duracionMs?: number) => string;
  info: (mensaje: string, titulo?: string, duracionMs?: number) => string;
  cerrar: (id: string) => void;
  limpiar: () => void;
}

const ToastContext = React.createContext<ContextoToast | null>(null);

const CONFIG_POR_TIPO: Record<
  TipoToast,
  {
    claseBorde: string;
    claseIcono: string;
    Icono: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  }
> = {
  exito: {
    claseBorde: "toast--exito",
    claseIcono: "text-[#15803d]",
    Icono: CheckCircle2,
  },
  error: {
    claseBorde: "toast--error",
    claseIcono: "text-coral",
    Icono: AlertCircle,
  },
  aviso: {
    claseBorde: "toast--aviso",
    claseIcono: "text-sun-dark",
    Icono: AlertTriangle,
  },
  info: {
    claseBorde: "toast--info",
    claseIcono: "text-ocean-light",
    Icono: Info,
  },
};

/**
 * Proveedor global de notificaciones Toast accesibles (`aria-live="polite"`).
 * Reemplaza los diálogos bloqueantes nativos del navegador en toda la aplicación.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const timersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const cerrar = React.useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const limpiar = React.useCallback(() => {
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current.clear();
    setToasts([]);
  }, []);

  React.useEffect(() => {
    const mapa = timersRef.current;
    return () => {
      mapa.forEach((timer) => clearTimeout(timer));
      mapa.clear();
    };
  }, []);

  const mostrar = React.useCallback(
    ({ tipo = "info", titulo, mensaje, duracionMs = 4500 }: OpcionesToast) => {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      setToasts((prev) => [...prev.slice(-4), { id, tipo, titulo, mensaje, duracionMs }]);

      if (duracionMs > 0) {
        const timer = setTimeout(() => {
          cerrar(id);
        }, duracionMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [cerrar]
  );

  const exito = React.useCallback(
    (mensaje: string, titulo?: string, duracionMs?: number) =>
      mostrar({ tipo: "exito", mensaje, titulo, duracionMs }),
    [mostrar]
  );

  const error = React.useCallback(
    (mensaje: string, titulo?: string, duracionMs?: number) =>
      mostrar({ tipo: "error", mensaje, titulo, duracionMs }),
    [mostrar]
  );

  const aviso = React.useCallback(
    (mensaje: string, titulo?: string, duracionMs?: number) =>
      mostrar({ tipo: "aviso", mensaje, titulo, duracionMs }),
    [mostrar]
  );

  const info = React.useCallback(
    (mensaje: string, titulo?: string, duracionMs?: number) =>
      mostrar({ tipo: "info", mensaje, titulo, duracionMs }),
    [mostrar]
  );

  const valor = React.useMemo<ContextoToast>(
    () => ({ mostrar, exito, error, aviso, info, cerrar, limpiar }),
    [mostrar, exito, error, aviso, info, cerrar, limpiar]
  );

  return (
    <ToastContext.Provider value={valor}>
      {children}

      <div
        className="toast-contenedor"
        aria-live="polite"
        aria-atomic="false"
        role="region"
        aria-label="Notificaciones"
      >
        {toasts.map((item) => {
          const { claseBorde, claseIcono, Icono } = CONFIG_POR_TIPO[item.tipo];
          return (
            <div
              key={item.id}
              role={item.tipo === "error" ? "alert" : "status"}
              className={cn("toast", claseBorde)}
            >
              <div className="flex items-start gap-3">
                <Icono
                  className={cn("mt-0.5 size-5 shrink-0", claseIcono)}
                  aria-hidden={true}
                />
                <div className="min-w-0 space-y-0.5 text-sm">
                  {item.titulo ? (
                    <p className="font-display font-semibold text-ocean">
                      {item.titulo}
                    </p>
                  ) : null}
                  <p className="break-words text-slate-700">{item.mensaje}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => cerrar(item.id)}
                aria-label="Cerrar notificación"
                className="boton-tactil inline-flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-foam hover:text-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Hook para emitir notificaciones Toast accesibles (`exito`, `error`, `aviso`, `info`).
 */
export function useToast(): ContextoToast {
  const contexto = React.useContext(ToastContext);
  if (!contexto) {
    throw new Error("useToast debe utilizarse dentro de <ToastProvider>.");
  }
  return contexto;
}
