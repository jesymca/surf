import * as React from "react";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { renderPdf } from "@/lib/pdf/render";
import type { EventoPdfMeta } from "@/lib/pdf/layouts/BaseLayout";
import {
  CronogramaPDF,
  type FilaCronogramaPdf,
} from "@/lib/pdf/templates/CronogramaPDF";
import {
  ProgresionPDF,
  type PodioItemPdf,
} from "@/lib/pdf/templates/ProgresionPDF";
import { PuntajesHeatPDF } from "@/lib/pdf/templates/PuntajesHeatPDF";
import { SeriesPDF } from "@/lib/pdf/templates/SeriesPDF";
import { verificarAccesoEvento } from "@/lib/queries/eventos";
import { getPodioActual } from "@/lib/queries/podio";
import {
  getCronogramaEvento,
  getProgresionEvento,
  getPuntajesEvento,
  getSeriesEvento,
} from "@/lib/queries/progresion";
import { nombreRondaSurf } from "@/lib/surf/progresion";
import { COLORES_LYCRA } from "@/lib/surf/puntajes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ParamsSchema = z.object({
  id: z.string().trim().min(1, "El identificador del campeonato es obligatorio."),
  tipo: z.enum(["cronograma", "series", "progresion", "puntajes"], {
    errorMap: () => ({
      message:
        "Tipo de PDF no válido. Utiliza cronograma, series, progresion o puntajes.",
    }),
  }),
});

const QuerySchema = z.object({
  fecha: z.string().trim().max(40).optional(),
  categoria: z.string().trim().max(120).optional(),
  heat: z.string().trim().max(120).optional(),
  forzar: z.enum(["1", "true"]).optional(),
});

/**
 * Busca una categoría coincidente por código, ID de categoría o ID de relación evento-categoría.
 */
function buscarCategoria<
  T extends {
    categoriaCodigo: string;
    categoriaId: string;
    eventoCategoriaId: string;
  },
>(lista: T[], filtro?: string): T | undefined {
  if (lista.length === 0) return undefined;
  if (!filtro) return lista[0];
  const normalizado = filtro.trim().toLowerCase();
  return lista.find(
    (item) =>
      item.categoriaCodigo.toLowerCase() === normalizado ||
      item.categoriaId.toLowerCase() === normalizado ||
      item.eventoCategoriaId.toLowerCase() === normalizado
  );
}

/**
 * Genera y sirve en línea los documentos PDF oficiales de un campeonato
 * (`cronograma`, `series`, `progresion`, `puntajes`), respetando acceso público y Demo.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; tipo: string }> }
) {
  const rawParams = await context.params;
  const validacionParams = ParamsSchema.safeParse(rawParams);

  if (!validacionParams.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          validacionParams.error.issues[0]?.message ??
          "Parámetros de solicitud PDF inválidos.",
      },
      { status: 400 }
    );
  }

  const url = new URL(req.url);
  const validacionQuery = QuerySchema.safeParse(
    Object.fromEntries(url.searchParams.entries())
  );

  if (!validacionQuery.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          validacionQuery.error.issues[0]?.message ??
          "Parámetros de consulta PDF inválidos.",
      },
      { status: 400 }
    );
  }

  const { id, tipo } = validacionParams.data;
  const query = validacionQuery.data;
  const forzarRegenerar = Boolean(query.forzar);

  const evento = await verificarAccesoEvento(id);
  if (!evento) {
    return NextResponse.json(
      { ok: false, error: "Campeonato no encontrado o sin permisos de acceso." },
      { status: 404 }
    );
  }

  const eventoMeta: EventoPdfMeta = {
    nombre: evento.nombre,
    clienteNombre: evento.cliente?.nombre ?? null,
    playa: evento.playa?.nombre ?? null,
    mejoresOlas: evento.mejoresOlas,
  };

  let archivoPdf = `${tipo}.pdf`;
  let elementoPdf: React.ReactElement | null = null;

  if (tipo === "cronograma") {
    const cronograma = await getCronogramaEvento(evento.id);
    const fechaSolicitada = query.fecha;
    const fechaCoincidente = fechaSolicitada
      ? cronograma.fechas.find(
          (f) => f.fecha === fechaSolicitada || f.id === fechaSolicitada
        )
      : cronograma.fechas[0];

    const todosHeats = [
      ...cronograma.fechas.flatMap((f) => f.heats),
      ...cronograma.sinFecha,
    ];
    const maxRondaPorCat = new Map<string, number>();
    for (const h of todosHeats) {
      const actual = maxRondaPorCat.get(h.categoriaId) ?? 1;
      if (h.ronda > actual) maxRondaPorCat.set(h.categoriaId, h.ronda);
    }

    const heatsSeleccionados = fechaCoincidente
      ? fechaCoincidente.heats
      : fechaSolicitada === "sin-fecha"
        ? cronograma.sinFecha
        : fechaSolicitada
          ? []
          : cronograma.sinFecha;

    const fechaTitulo = fechaCoincidente
      ? fechaCoincidente.nombre
        ? `${fechaCoincidente.fecha} (${fechaCoincidente.nombre})`
        : fechaCoincidente.fecha
      : fechaSolicitada === "sin-fecha"
        ? "Heats por programar"
        : fechaSolicitada || evento.fechaInicio;

    const filas: FilaCronogramaPdf[] = heatsSeleccionados.map((h) => ({
      hora:
        h.horaInicio && h.horaFin
          ? `${h.horaInicio} - ${h.horaFin}`
          : h.horaInicio || "Por definir",
      heat: h.nombre || `Heat ${h.numero}`,
      categoria: h.categoriaNombre,
      ronda: nombreRondaSurf(
        h.ronda,
        maxRondaPorCat.get(h.categoriaId) ?? h.ronda
      ),
      surfistas:
        h.surfistas
          .map((s) =>
            s.dorsal ? `#${s.dorsal} ${s.nombreCompleto}` : s.nombreCompleto
          )
          .join(" · ") || "Por definir",
      playa: cronograma.playa?.nombre ?? null,
      estado: h.estado,
    }));

    const sufijoFecha =
      fechaCoincidente?.fecha || fechaSolicitada || evento.fechaInicio;
    archivoPdf = `Cronograma_${sufijoFecha}.pdf`;
    elementoPdf = React.createElement(CronogramaPDF, {
      evento: eventoMeta,
      fecha: fechaTitulo,
      filas,
    });
  } else if (tipo === "series") {
    const categorias = await getSeriesEvento(evento.id);
    const cat = buscarCategoria(categorias, query.categoria);
    if (!cat) {
      return NextResponse.json(
        { ok: false, error: "No se encontró la categoría solicitada para series." },
        { status: 404 }
      );
    }

    const seriesPdf = cat.series.map((s) => ({
      numero: s.numero,
      nombre: s.nombre,
      surfistas: s.participantes.map((p) => ({
        dorsal: p.dorsal ? `#${p.dorsal}` : "-",
        nombre: p.nombreCompleto,
        club: p.clubAbreviatura || p.clubNombre,
        color: COLORES_LYCRA[(p.posicion - 1) % COLORES_LYCRA.length],
        seed: p.seed,
      })),
    }));

    archivoPdf = `Series_${cat.categoriaCodigo}.pdf`;
    elementoPdf = React.createElement(SeriesPDF, {
      evento: eventoMeta,
      categoriaNombre: cat.categoriaNombre,
      series: seriesPdf,
    });
  } else if (tipo === "progresion") {
    const [categorias, podios] = await Promise.all([
      getProgresionEvento(evento.id),
      getPodioActual(evento.id),
    ]);
    const cat = buscarCategoria(categorias, query.categoria);
    if (!cat) {
      return NextResponse.json(
        {
          ok: false,
          error: "No se encontró la categoría solicitada para el cuadro de progresión.",
        },
        { status: 404 }
      );
    }

    const nodos = cat.rondas.flatMap((ronda) =>
      ronda.nodos.map((n) => ({
        ronda: n.ronda,
        numeroHeat: n.numeroHeat,
        nombre: n.heatNombre,
        estado: n.heatEstado,
        surfistas: n.participantes.map((p) => ({
          nombre: p.nombreCompleto,
          dorsal: p.dorsal,
          total: p.totalPuntaje,
          avanzo: p.avanzo,
        })),
      }))
    );

    const podioCat = podios.find(
      (p) => p.eventoCategoriaId === cat.eventoCategoriaId
    );
    const podioPdf: PodioItemPdf[] = (podioCat?.lugares ?? []).map((l) => ({
      lugar: l.lugar,
      nombre: l.nombreCompleto,
      club: l.clubAbreviatura || l.clubNombre,
      total: l.puntajeTotal,
    }));

    archivoPdf = `Progresion_${cat.categoriaCodigo}.pdf`;
    elementoPdf = React.createElement(ProgresionPDF, {
      evento: eventoMeta,
      categoriaNombre: cat.categoriaNombre,
      nodos,
      podio: podioPdf,
    });
  } else {
    const categorias = await getPuntajesEvento(evento.id);
    const cat = buscarCategoria(categorias, query.categoria);
    if (!cat) {
      return NextResponse.json(
        { ok: false, error: "No se encontró la categoría solicitada para puntajes." },
        { status: 404 }
      );
    }

    const filtroHeat = query.heat?.trim();
    const heatSeleccionado = filtroHeat
      ? cat.heats.find(
          (h) =>
            h.heatId === filtroHeat ||
            String(h.numero) === filtroHeat ||
            String(h.numero).padStart(2, "0") === filtroHeat.padStart(2, "0") ||
            `r${h.ronda}-h${h.numero}` === filtroHeat.toLowerCase()
        )
      : cat.heats[0];

    if (!heatSeleccionado) {
      return NextResponse.json(
        { ok: false, error: "No se encontró el heat solicitado para generar puntajes." },
        { status: 404 }
      );
    }

    const surfistasPdf = heatSeleccionado.surfistas.map((s) => ({
      dorsal: s.dorsal ? `#${s.dorsal}` : "-",
      nombre: s.nombreCompleto,
      club: s.clubAbreviatura || s.clubNombre,
      color: s.color,
      olas: s.olas.map((o) => ({
        numero: o.numero,
        puntaje: o.puntaje,
        contabiliza: o.contabiliza,
        interferencia: o.interferencia,
      })),
      total: s.totalPuntaje ?? 0,
      lugar: s.lugarFinal ?? s.posicionSalida,
      avanzo: s.avanzo,
    }));

    const numeroPadded = String(heatSeleccionado.numero).padStart(2, "0");
    archivoPdf = `Puntajes_${cat.categoriaCodigo}_R${heatSeleccionado.ronda}_H${numeroPadded}.pdf`;
    elementoPdf = React.createElement(PuntajesHeatPDF, {
      evento: eventoMeta,
      categoriaNombre: cat.categoriaNombre,
      heatNombre: heatSeleccionado.nombre || `Heat ${numeroPadded}`,
      surfistas: surfistasPdf,
    });
  }

  try {
    const buffer = await renderPdf(evento.id, archivoPdf, elementoPdf, {
      forzarRegenerar: forzarRegenerar || evento.estado === "EN_CURSO",
    });

    const cacheHeader =
      evento.soloDemo || !evento.publico
        ? "private, no-store"
        : "public, max-age=60, s-maxage=300";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${archivoPdf}"`,
        "Cache-Control": cacheHeader,
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "No fue posible generar el documento PDF solicitado." },
      { status: 500 }
    );
  }
}
