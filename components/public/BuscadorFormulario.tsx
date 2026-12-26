"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

/** Propiedades del formulario cliente de búsqueda global pública. */
export interface BuscadorFormularioProps {
  consultaInicial?: string;
}

const SUGERENCIAS_RAPIDAS = ["Copa Nacional", "La Guaira", "Blanco", "Club"];

/**
 * Formulario cliente accesible para el buscador público (`/buscar`).
 * Valida la longitud mínima mediante notificaciones toast sin diálogos nativos.
 */
export function BuscadorFormulario({
  consultaInicial = "",
}: BuscadorFormularioProps) {
  const router = useRouter();
  const toast = useToast();
  const [termino, setTermino] = React.useState(consultaInicial);
  const inputId = React.useId();

  const ejecutarBusqueda = (valor: string) => {
    const limpio = valor.trim();
    if (limpio.length === 0) {
      router.push("/buscar");
      return;
    }
    if (limpio.length < 2) {
      toast.aviso(
        "Ingresa al menos 2 caracteres para buscar campeonatos, surfistas o clubes.",
        "Búsqueda muy corta"
      );
      return;
    }
    router.push(`/buscar?q=${encodeURIComponent(limpio)}`);
  };

  const manejarSubmit = (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    ejecutarBusqueda(termino);
  };

  return (
    <div className="space-y-3">
      <form
        onSubmit={manejarSubmit}
        role="search"
        aria-label="Buscar campeonatos, surfistas y clubes"
        className="flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative flex-1">
          <label htmlFor={inputId} className="sr-only">
            Buscar campeonato, playa, surfista o club
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="search"
            name="q"
            value={termino}
            onChange={(e) => setTermino(e.target.value)}
            placeholder="Ej. Copa Nacional, Playa Los Caracas, Alejandro, Club La Guaira..."
            className="min-h-[48px] w-full rounded-xl border border-foam-dark bg-white py-3 pr-11 pl-11 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
          {termino.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setTermino("");
                router.push("/buscar");
              }}
              aria-label="Limpiar búsqueda"
              className="boton-tactil absolute top-1/2 right-2 inline-flex min-h-[36px] min-w-[36px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-foam hover:text-ocean"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <button
          type="submit"
          className="boton-tactil inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sun px-6 py-3 font-display text-sm font-bold text-ocean-deep shadow-sm hover:bg-sun-dark"
        >
          <Search className="size-4" aria-hidden="true" />
          <span>Buscar ahora</span>
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <span className="font-semibold text-ocean">Sugerencias:</span>
        {SUGERENCIAS_RAPIDAS.map((sugerencia) => (
          <button
            key={sugerencia}
            type="button"
            onClick={() => {
              setTermino(sugerencia);
              ejecutarBusqueda(sugerencia);
            }}
            className="boton-tactil rounded-full border border-foam-dark bg-white px-3 py-1 font-medium text-ocean hover:border-ocean hover:bg-foam"
          >
            {sugerencia}
          </button>
        ))}
      </div>
    </div>
  );
}
