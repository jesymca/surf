"use client";

import * as React from "react";
import { Check, Copy, Radio, Search, ShieldCheck, UserPlus, Users } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import type { JuradoSelectorDTO } from "@/lib/queries/jurados";
import { cn } from "@/lib/utils";

export interface SeleccionJuradoItem {
  usuarioId: string;
  rolEnEvento: "HEAD_JUDGE" | "JUEZ_PANEL" | "JUEZ_PRIORIDAD" | "JUEZ";
}

export interface SelectorJuradosEventoProps {
  juradosIniciales: JuradoSelectorDTO[];
  seleccionados: SeleccionJuradoItem[];
  slugEvento?: string;
  deshabilitado?: boolean;
  alCambiar: (nuevos: SeleccionJuradoItem[]) => void;
}

/**
 * Selector en tiempo real de jurados para creadores de campeonatos:
 * conectado vía SSE (`/api/jurados/stream`) para mostrar al instante
 * a los nuevos jueces que se registren desde `/jurado/[evento]`.
 */
export function SelectorJuradosEvento({
  juradosIniciales,
  seleccionados,
  slugEvento,
  deshabilitado = false,
  alCambiar,
}: SelectorJuradosEventoProps) {
  const toast = useToast();
  const [jurados, setJurados] = React.useState<JuradoSelectorDTO[]>(juradosIniciales);
  const [busqueda, setBusqueda] = React.useState("");
  const [canalConectado, setCanalConectado] = React.useState(false);
  const [copiadoUrl, setCopiadoUrl] = React.useState(false);
  const idsPreviosRef = React.useRef<Set<string>>(
    new Set(juradosIniciales.map((j) => j.usuarioId))
  );

  React.useEffect(() => {
    const es = new EventSource("/api/jurados/stream");
    es.onopen = () => setCanalConectado(true);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as {
          type?: "init" | "update";
          jurados?: JuradoSelectorDTO[];
        };
        if (Array.isArray(data.jurados)) {
          const lista = data.jurados;
          if (data.type === "update") {
            const nuevos = lista.filter(
              (j) => !idsPreviosRef.current.has(j.usuarioId)
            );
            if (nuevos.length > 0) {
              toast.exito(
                `Nuevo jurado registrado en tiempo real: ${nuevos[0].nombreCompleto}`
              );
            }
          }
          idsPreviosRef.current = new Set(lista.map((j) => j.usuarioId));
          setJurados(lista);
        }
      } catch {
        // Ignorar mensaje malformado
      }
    };
    es.onerror = () => setCanalConectado(false);
    return () => es.close();
  }, [toast]);

  const mapaSeleccion = React.useMemo(
    () => new Map(seleccionados.map((s) => [s.usuarioId, s.rolEnEvento])),
    [seleccionados]
  );

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return jurados;
    return jurados.filter(
      (j) =>
        j.nombreCompleto.toLowerCase().includes(q) ||
        (j.documento ?? "").toLowerCase().includes(q) ||
        j.cargo.toLowerCase().includes(q) ||
        (j.certificacion ?? "").toLowerCase().includes(q) ||
        (j.especialidad ?? "").toLowerCase().includes(q) ||
        j.pais.toLowerCase().includes(q) ||
        (j.ciudad ?? "").toLowerCase().includes(q)
    );
  }, [jurados, busqueda]);

  const toggleJurado = (usuarioId: string) => {
    if (deshabilitado) return;
    if (mapaSeleccion.has(usuarioId)) {
      alCambiar(seleccionados.filter((s) => s.usuarioId !== usuarioId));
    } else {
      alCambiar([
        ...seleccionados,
        { usuarioId, rolEnEvento: "JUEZ_PANEL" },
      ]);
    }
  };

  const cambiarRol = (
    usuarioId: string,
    rolEnEvento: SeleccionJuradoItem["rolEnEvento"]
  ) => {
    if (deshabilitado) return;
    alCambiar(
      seleccionados.map((s) =>
        s.usuarioId === usuarioId ? { ...s, rolEnEvento } : s
      )
    );
  };

  const copiarEnlaceJurado = async () => {
    const path = slugEvento ? `/jurado/${slugEvento}` : "/jurado";
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiadoUrl(true);
      toast.exito("Enlace del portal de jurados copiado.");
      setTimeout(() => setCopiadoUrl(false), 2000);
    } catch {
      toast.error("No se pudo copiar el enlace.");
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-foam-dark bg-foam/25 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-1.5 font-display text-base font-bold text-ocean">
              <ShieldCheck className="size-4 text-ocean-light" aria-hidden="true" />
              <span>Sección de Jurados del Campeonato</span>
            </h3>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                canalConectado
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-sand-light text-ocean"
              )}
            >
              <Radio className="size-3" aria-hidden="true" />
              {canalConectado
                ? "Altas en vivo conectadas"
                : "Sincronizando jurados..."}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            Selecciona qué jurados registrados integrarán el panel oficial. Si un
            juez se registra ahora mismo con su cuenta o Google, aparecerá aquí al
            instante ({seleccionados.length} incluidos).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void copiarEnlaceJurado()}
          className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-foam-dark bg-white px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
        >
          {copiadoUrl ? (
            <Check className="size-3.5 text-emerald-700" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5" aria-hidden="true" />
          )}
          <span>
            {copiadoUrl
              ? "Enlace copiado"
              : slugEvento
                ? `Copiar /jurado/${slugEvento}`
                : "Copiar enlace de registro"}
          </span>
        </button>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          placeholder="Buscar jurado por nombre, apellido, cédula V-/E-/pasaporte o certificación..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="w-full rounded-xl border border-foam-dark bg-white py-2 pr-3 pl-9 text-xs text-ocean"
        />
      </div>

      {filtrados.length === 0 ? (
        <div className="rounded-xl border border-dashed border-foam-dark bg-white/80 p-5 text-center text-xs text-slate-600">
          <UserPlus
            className="mx-auto mb-2 size-6 text-ocean-light"
            aria-hidden="true"
          />
          <p className="font-semibold text-ocean">
            Aún no hay jurados que coincidan con tu búsqueda.
          </p>
          <p className="mt-1">
            Comparte el enlace del portal{" "}
            <span className="font-mono font-semibold text-ocean">
              {slugEvento ? `/jurado/${slugEvento}` : "/jurado"}
            </span>{" "}
            para que los jueces se registren y aparezcan aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="grid max-h-80 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
          {filtrados.map((j) => {
            const rolActual = mapaSeleccion.get(j.usuarioId);
            const marcado = Boolean(rolActual);
            return (
              <div
                key={j.usuarioId}
                className={cn(
                  "flex flex-col justify-between gap-2 rounded-xl border p-3 transition-all",
                  marcado
                    ? "border-ocean bg-white shadow-xs ring-1 ring-ocean/15"
                    : "border-foam-dark bg-white/85"
                )}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    disabled={deshabilitado}
                    onClick={() => toggleJurado(j.usuarioId)}
                    aria-pressed={marcado}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                  >
                    {j.fotoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={j.fotoUrl}
                        alt={j.nombreCompleto}
                        className="size-10 shrink-0 rounded-full border border-foam-dark object-cover"
                      />
                    ) : (
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ocean text-xs font-bold text-sun">
                        {j.nombreCompleto.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-xs font-bold uppercase text-ocean">
                          {j.nombreCompleto}
                        </p>
                        {j.documento ? (
                          <span className="rounded bg-sand-light px-1.5 py-0.5 font-mono text-[10px] font-bold text-ocean">
                            {j.documento}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-[11px] font-medium uppercase text-ocean-light">
                        {j.cargo}
                      </p>
                      <p className="truncate text-[11px] uppercase text-slate-500">
                        {[j.certificacion, j.pais].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </button>

                  <input
                    type="checkbox"
                    aria-label={`Incluir a ${j.nombreCompleto} como jurado`}
                    disabled={deshabilitado}
                    checked={marcado}
                    onChange={() => toggleJurado(j.usuarioId)}
                    className="mt-1 size-4 shrink-0 accent-ocean"
                  />
                </div>

                {marcado ? (
                  <div className="flex items-center justify-between gap-2 border-t border-foam-dark/60 pt-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <Users className="size-3" aria-hidden="true" />
                      Incluido en el evento
                    </span>
                    <select
                      aria-label={`Rol de ${j.nombreCompleto}`}
                      disabled={deshabilitado}
                      value={rolActual}
                      onChange={(e) =>
                        cambiarRol(
                          j.usuarioId,
                          e.target.value as SeleccionJuradoItem["rolEnEvento"]
                        )
                      }
                      className="rounded-md border border-foam-dark bg-foam/40 px-2 py-1 text-[11px] font-semibold text-ocean"
                    >
                      <option value="JUEZ_PANEL">Juez de Panel</option>
                      <option value="HEAD_JUDGE">Head Judge</option>
                      <option value="JUEZ_PRIORIDAD">Juez Prioridad</option>
                    </select>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
