import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import {
  eventoJurados,
  eventos,
  eventosTransmisiones,
  usuarios,
} from "@/db/schema";
import {
  notificarCambioEventoVivo,
  notificarCambioJurados,
} from "@/lib/realtime/bus";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { sanitizarSlugEventoBase } from "@/lib/surf/constantes";
import { detectarPlataformaUrl } from "@/lib/surf/transmisiones";
import { generarSlug } from "@/lib/utils";

export interface TransmisionInput {
  id?: string;
  plataforma?: "YOUTUBE" | "INSTAGRAM" | "TIKTOK" | "OTRA";
  titulo?: string | null;
  url: string;
  activa?: boolean;
}

export interface JuradoAsignacionInput {
  usuarioId: string;
  rolEnEvento?: "HEAD_JUDGE" | "JUEZ_PANEL" | "JUEZ_PRIORIDAD" | "JUEZ";
}

/**
 * Genera un slug legible y único para que el evento sea accesible directamente en `/${slug}`.
 */
export async function generarSlugEventoUnico(
  nombreOSlug: string,
  excluirEventoId?: string
): Promise<string> {
  const limpio = sanitizarSlugEventoBase(generarSlug(nombreOSlug) || "campeonato");
  const existente = await db.query.eventos.findFirst({
    where: eq(eventos.slug, limpio),
    columns: { id: true },
  });
  if (!existente || existente.id === excluirEventoId) {
    return limpio;
  }

  for (let intento = 2; intento <= 9; intento += 1) {
    const candidato = `${limpio}-${intento}`;
    const colision = await db.query.eventos.findFirst({
      where: eq(eventos.slug, candidato),
      columns: { id: true },
    });
    if (!colision || colision.id === excluirEventoId) {
      return candidato;
    }
  }

  return `${limpio}-${crypto.randomUUID().slice(0, 5)}`;
}

/**
 * Reemplaza ordenadamente los enlaces de transmisión en vivo de un campeonato
 * (YouTube, Instagram, TikTok) y sincroniza `iframeLiveUrl` por compatibilidad.
 */
export async function sincronizarTransmisionesEvento(params: {
  eventoId: string;
  clienteId: string;
  transmisiones: TransmisionInput[];
  actor: {
    id: string;
    name?: string | null;
    email?: string | null;
    rol: string;
  };
  motivo?: string;
}): Promise<void> {
  const limpias = params.transmisiones
    .filter((t) => Boolean(t.url && t.url.trim()))
    .map((t, index) => {
      const urlLimpia = t.url.trim();
      return {
        eventoId: params.eventoId,
        plataforma: t.plataforma ?? detectarPlataformaUrl(urlLimpia),
        titulo: t.titulo?.trim() || null,
        url: urlLimpia,
        orden: index + 1,
        activa: t.activa ?? true,
      };
    });

  const antes = await db.query.eventosTransmisiones.findMany({
    where: eq(eventosTransmisiones.eventoId, params.eventoId),
  });

  await db
    .delete(eventosTransmisiones)
    .where(eq(eventosTransmisiones.eventoId, params.eventoId));

  let despues: unknown[] = [];
  if (limpias.length > 0) {
    despues = await db
      .insert(eventosTransmisiones)
      .values(limpias)
      .returning();
  }

  const primeraActiva = limpias.find((t) => t.activa)?.url ?? limpias[0]?.url ?? null;
  await db
    .update(eventos)
    .set({
      iframeLiveUrl: primeraActiva,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(eventos.id, params.eventoId));

  await ServicioAuditoria.registrar({
    usuarioId: params.actor.id,
    usuarioNombre: params.actor.name ?? null,
    usuarioEmail: params.actor.email ?? null,
    usuarioRol: params.actor.rol,
    clienteId: params.clienteId,
    accion: "ACTUALIZAR_TRANSMISIONES_EVENTO",
    entidad: "eventos_transmisiones",
    entidadId: params.eventoId,
    datosAntes: antes,
    datosDespues: despues,
    motivo:
      params.motivo ??
      "Actualización de enlaces de transmisión en vivo (YouTube / Instagram / TikTok)",
  });

  await notificarCambioEventoVivo(
    params.eventoId,
    "TRANSMISION_ACTUALIZADA",
    { total: limpias.length }
  );
}

/**
 * Sincroniza los jurados seleccionados para un evento y notifica en tiempo real
 * tanto a los jueces incluidos/removidos como al portal en vivo del campeonato.
 */
export async function sincronizarJuradosEvento(params: {
  eventoId: string;
  clienteId: string;
  eventoSlug?: string;
  asignaciones: JuradoAsignacionInput[];
  actor: {
    id: string;
    name?: string | null;
    email?: string | null;
    rol: string;
  };
  motivo?: string;
}) {
  const antes = await db.query.eventoJurados.findMany({
    where: eq(eventoJurados.eventoId, params.eventoId),
  });

  const idsUnicos = new Map<string, JuradoAsignacionInput["rolEnEvento"]>();
  for (const a of params.asignaciones) {
    if (a.usuarioId.trim()) {
      idsUnicos.set(a.usuarioId.trim(), a.rolEnEvento ?? "JUEZ_PANEL");
    }
  }

  // Verificar que los usuarioId correspondan a cuentas válidas
  const validos: Array<{ usuarioId: string; rolEnEvento: NonNullable<JuradoAsignacionInput["rolEnEvento"]> }> = [];
  for (const [usuarioId, rolEnEvento] of idsUnicos.entries()) {
    const u = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
      columns: { id: true, activo: true, deletedAt: true },
    });
    if (u && u.activo && !u.deletedAt) {
      validos.push({ usuarioId, rolEnEvento: rolEnEvento ?? "JUEZ_PANEL" });
    }
  }

  await db
    .delete(eventoJurados)
    .where(eq(eventoJurados.eventoId, params.eventoId));

  const ahora = new Date().toISOString();
  let despues: typeof antes = [];
  if (validos.length > 0) {
    despues = await db
      .insert(eventoJurados)
      .values(
        validos.map((v) => ({
          eventoId: params.eventoId,
          usuarioId: v.usuarioId,
          rolEnEvento: v.rolEnEvento,
          asignadoPor: params.actor.id,
          activo: true,
          createdAt: ahora,
          updatedAt: ahora,
        }))
      )
      .returning();
  }

  await ServicioAuditoria.registrar({
    usuarioId: params.actor.id,
    usuarioNombre: params.actor.name ?? null,
    usuarioEmail: params.actor.email ?? null,
    usuarioRol: params.actor.rol,
    clienteId: params.clienteId,
    accion: "ASIGNAR_JURADOS_EVENTO",
    entidad: "evento_jurados",
    entidadId: params.eventoId,
    datosAntes: antes,
    datosDespues: despues,
    motivo:
      params.motivo ??
      `Selección de panel de jurados del evento (${validos.length} jueces)`,
  });

  // Notificar en tiempo real a cada juez afectado y al portal del evento
  const afectados = new Set([
    ...antes.map((a) => a.usuarioId),
    ...validos.map((v) => v.usuarioId),
  ]);
  for (const usuarioId of afectados) {
    notificarCambioJurados("ASIGNACION_EVENTO", {
      usuarioId,
      eventoId: params.eventoId,
    });
  }
  await notificarCambioEventoVivo(
    params.eventoId,
    "JURADO_EVENTO_ACTUALIZADO",
    { totalJurados: validos.length }
  );

  revalidatePath("/jurado");
  revalidatePath("/panel/juez");
  revalidatePath(`/panel/cliente/eventos/${params.eventoId}`);
  revalidatePath(`/panel/organizador/eventos/${params.eventoId}`);
  if (params.eventoSlug) {
    revalidatePath(`/${params.eventoSlug}`);
    revalidatePath(`/jurado/${params.eventoSlug}`);
  }

  return despues;
}
