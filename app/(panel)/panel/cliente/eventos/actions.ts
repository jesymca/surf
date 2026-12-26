"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import {
  categorias,
  eventos,
  eventosCategorias,
  fechasEvento,
  inscripciones,
  playas,
} from "@/db/schema";
import {
  assertTenantMatch,
  requireNotDemo,
  requirePuedeGestionarEventos,
} from "@/lib/permissions";
import { invalidarPdfs } from "@/lib/pdf/render";
import { generarSlug } from "@/lib/utils";
import {
  ZodEventoSchema,
  formatearErroresZod,
  type EventoInput,
} from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

const ZodPlayaClienteSchema = z.object({
  nombre: z.string().trim().min(2, "Nombre de playa obligatorio.").max(120),
  pais: z.string().trim().min(2).max(60).default("Venezuela"),
  region: z.string().trim().max(80).optional().nullable(),
});

const ZodCategoriaClienteSchema = z.object({
  codigo: z.string().trim().min(2, "Código obligatorio.").max(60),
  nombre: z.string().trim().min(2, "Nombre obligatorio.").max(100),
  genero: z.enum(["VARONES", "DAMAS", "MIXTO"]),
  disciplinaId: z.string().trim().min(1, "Disciplina obligatoria."),
  edadMin: z.coerce.number().int().min(4).max(99).optional().nullable(),
  edadMax: z.coerce.number().int().min(4).max(99).optional().nullable(),
});

const ZodFechaEventoSchema = z.object({
  fecha: z.string().trim().min(8, "Fecha válida requerida (YYYY-MM-DD)."),
  nombre: z.string().trim().max(100).optional().nullable(),
  notas: z.string().trim().max(300).optional().nullable(),
});

function revalidarRutasEventoCliente(eventoId?: string) {
  revalidatePath("/eventos");
  revalidatePath("/panel/cliente");
  revalidatePath("/panel/cliente/eventos");
  if (eventoId) {
    revalidatePath(`/panel/cliente/eventos/${eventoId}`);
    revalidatePath(`/panel/organizador/eventos/${eventoId}`);
  }
  revalidatePath("/panel/organizador");
}

/**
 * Crea un nuevo campeonato para el cliente validando licencia ACTIVA y auditoría.
 */
export async function crearEventoClienteAction(entrada: {
  clienteId: string;
  datos: EventoInput;
}): Promise<ResultadoAccion<{ id: string }>> {
  try {
    const user = await requirePuedeGestionarEventos(entrada.clienteId);
    await requireNotDemo(user);

    const validacion = ZodEventoSchema.safeParse(entrada.datos);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }

    const d = validacion.data;
    const baseSlug = generarSlug(d.slug || d.nombre) || "campeonato";
    const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 5)}`;
    const ahora = new Date().toISOString();

    const [creado] = await db
      .insert(eventos)
      .values({
        clienteId: entrada.clienteId,
        nombre: d.nombre,
        slug,
        descripcion: d.descripcion ?? null,
        estado: d.estado,
        fechaInicio: d.fechaInicio,
        fechaFin: d.fechaFin,
        playaId: d.playaId || null,
        zonaHoraria: d.zonaHoraria,
        publico: d.publico,
        soloDemo: false,
        formato: d.formato,
        surfistasPorHeat: d.surfistasPorHeat,
        avanzanPorHeat: d.avanzanPorHeat,
        mejoresOlas: d.mejoresOlas,
        escalaMaxima: d.escalaMaxima,
        duracionHeatMin: d.duracionHeatMin,
        iframeLiveUrl: d.iframeLiveUrl || null,
        publicadoAt: d.publico ? ahora : null,
        createdBy: user.id,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: entrada.clienteId,
      accion: "CREAR_EVENTO",
      entidad: "eventos",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: "Creación de campeonato desde panel de federación",
    });

    revalidarRutasEventoCliente(creado.id);
    return {
      ok: true,
      mensaje: `Campeonato "${creado.nombre}" creado correctamente.`,
      datos: { id: creado.id },
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo crear el campeonato.");
  }
}

/**
 * Edita los parámetros de un campeonato del cliente y purga PDFs cacheados.
 */
export async function editarEventoClienteAction(entrada: {
  eventoId: string;
  datos: EventoInput;
}): Promise<ResultadoAccion> {
  try {
    const antes = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!antes || antes.deletedAt) {
      return { ok: false, error: "Campeonato no encontrado." };
    }

    const user = await requirePuedeGestionarEventos(antes.clienteId);
    await requireNotDemo(user);

    const validacion = ZodEventoSchema.safeParse(entrada.datos);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }
    const d = validacion.data;
    const ahora = new Date().toISOString();

    const [despues] = await db
      .update(eventos)
      .set({
        nombre: d.nombre,
        descripcion: d.descripcion ?? null,
        estado: d.estado,
        fechaInicio: d.fechaInicio,
        fechaFin: d.fechaFin,
        playaId: d.playaId || null,
        zonaHoraria: d.zonaHoraria,
        publico: d.publico,
        formato: d.formato,
        surfistasPorHeat: d.surfistasPorHeat,
        avanzanPorHeat: d.avanzanPorHeat,
        mejoresOlas: d.mejoresOlas,
        escalaMaxima: d.escalaMaxima,
        duracionHeatMin: d.duracionHeatMin,
        iframeLiveUrl: d.iframeLiveUrl || null,
        publicadoAt: d.publico ? antes.publicadoAt ?? ahora : null,
        finalizadoAt: d.estado === "FINALIZADO" ? antes.finalizadoAt ?? ahora : null,
        updatedAt: ahora,
      })
      .where(eq(eventos.id, entrada.eventoId))
      .returning();

    await invalidarPdfs(despues.id);
    await auditarAccionPanel({
      usuario: user,
      clienteId: despues.clienteId,
      accion: "EDITAR_EVENTO",
      entidad: "eventos",
      entidadId: despues.id,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Actualización de campeonato desde panel de federación",
    });

    revalidarRutasEventoCliente(despues.id);
    return {
      ok: true,
      mensaje: "Campeonato actualizado correctamente.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo actualizar el campeonato.");
  }
}

/**
 * Archiva (soft delete) un campeonato del cliente dejando bitácora.
 */
export async function eliminarEventoClienteAction(
  eventoId: string
): Promise<ResultadoAccion> {
  try {
    const antes = await db.query.eventos.findFirst({
      where: eq(eventos.id, eventoId),
    });
    if (!antes || antes.deletedAt) {
      return { ok: false, error: "Campeonato no encontrado." };
    }

    const user = await requirePuedeGestionarEventos(antes.clienteId);
    await requireNotDemo(user);

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(eventos)
      .set({ deletedAt: ahora, publico: false, updatedAt: ahora })
      .where(eq(eventos.id, eventoId))
      .returning();

    await invalidarPdfs(eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_EVENTO",
      entidad: "eventos",
      entidadId: eventoId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Baja lógica de campeonato por administrador del cliente",
    });

    revalidarRutasEventoCliente(eventoId);
    return { ok: true, mensaje: "Campeonato archivado correctamente." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo archivar el campeonato.");
  }
}

/**
 * Crea una nueva playa/sede para el cliente activo.
 */
export async function crearPlayaClienteAction(entrada: {
  clienteId: string;
  nombre: string;
  pais?: string;
  region?: string | null;
}): Promise<ResultadoAccion<{ id: string; nombre: string }>> {
  try {
    const user = await requirePuedeGestionarEventos(entrada.clienteId);
    await requireNotDemo(user);

    const val = ZodPlayaClienteSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }

    const ahora = new Date().toISOString();
    const [creada] = await db
      .insert(playas)
      .values({
        clienteId: entrada.clienteId,
        nombre: val.data.nombre,
        pais: val.data.pais,
        region: val.data.region || null,
        zonaHoraria: "America/Caracas",
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: entrada.clienteId,
      accion: "CREAR_PLAYA",
      entidad: "playas",
      entidadId: creada.id,
      datosAntes: null,
      datosDespues: creada,
      motivo: "Registro de nueva playa/sede",
    });

    revalidarRutasEventoCliente();
    return {
      ok: true,
      mensaje: `Playa "${creada.nombre}" registrada.`,
      datos: { id: creada.id, nombre: creada.nombre },
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo registrar la playa.");
  }
}

/**
 * Crea una categoría nueva para el cliente y la habilita opcionalmente en el evento.
 */
export async function crearYAsociarCategoriaAction(entrada: {
  clienteId: string;
  eventoId: string;
  codigo: string;
  nombre: string;
  genero: "VARONES" | "DAMAS" | "MIXTO";
  disciplinaId: string;
  edadMin?: number | null;
  edadMax?: number | null;
}): Promise<ResultadoAccion> {
  try {
    const user = await requirePuedeGestionarEventos(entrada.clienteId);
    await requireNotDemo(user);

    const val = ZodCategoriaClienteSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const ahora = new Date().toISOString();

    const [cat] = await db
      .insert(categorias)
      .values({
        clienteId: entrada.clienteId,
        codigo: d.codigo.toUpperCase(),
        nombre: d.nombre,
        genero: d.genero,
        disciplinaId: d.disciplinaId,
        edadMin: d.edadMin ?? null,
        edadMax: d.edadMax ?? null,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    const [ec] = await db
      .insert(eventosCategorias)
      .values({
        eventoId: entrada.eventoId,
        categoriaId: cat.id,
        estado: "PENDIENTE",
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: entrada.clienteId,
      accion: "CREAR_Y_HABILITAR_CATEGORIA",
      entidad: "categorias",
      entidadId: cat.id,
      datosAntes: null,
      datosDespues: { categoria: cat, eventoCategoria: ec },
      motivo: "Alta de categoría y habilitación en campeonato",
    });

    revalidarRutasEventoCliente(entrada.eventoId);
    return {
      ok: true,
      mensaje: `Categoría "${cat.nombre}" creada y habilitada en el evento.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo crear la categoría.");
  }
}

export async function habilitarCategoriaEventoClienteAction(entrada: {
  eventoId: string;
  categoriaId: string;
}): Promise<ResultadoAccion> {
  try {
    const ev = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!ev) return { ok: false, error: "Evento no encontrado." };
    const user = await requirePuedeGestionarEventos(ev.clienteId);
    await requireNotDemo(user);

    const cat = await db.query.categorias.findFirst({
      where: eq(categorias.id, entrada.categoriaId),
    });
    if (!cat) return { ok: false, error: "Categoría no encontrada." };
    assertTenantMatch(user.rol === "SUPER_ADMIN" ? null : ev.clienteId, cat.clienteId);

    const existe = await db.query.eventosCategorias.findFirst({
      where: and(
        eq(eventosCategorias.eventoId, entrada.eventoId),
        eq(eventosCategorias.categoriaId, entrada.categoriaId)
      ),
    });
    if (existe) {
      return { ok: false, error: "La categoría ya está habilitada." };
    }

    const [ec] = await db
      .insert(eventosCategorias)
      .values({
        eventoId: entrada.eventoId,
        categoriaId: entrada.categoriaId,
        estado: "PENDIENTE",
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: ev.clienteId,
      accion: "HABILITAR_CATEGORIA_EVENTO",
      entidad: "eventos_categorias",
      entidadId: ec.id,
      datosAntes: null,
      datosDespues: ec,
      motivo: "Habilitación de categoría existente en evento",
    });

    revalidarRutasEventoCliente(entrada.eventoId);
    return { ok: true, mensaje: "Categoría habilitada en el evento." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo habilitar la categoría.");
  }
}

export async function quitarCategoriaEventoClienteAction(
  eventoCategoriaId: string
): Promise<ResultadoAccion> {
  try {
    const ec = await db.query.eventosCategorias.findFirst({
      where: eq(eventosCategorias.id, eventoCategoriaId),
      with: { evento: true },
    });
    if (!ec) return { ok: false, error: "Categoría del evento no encontrada." };
    const user = await requirePuedeGestionarEventos(ec.evento.clienteId);
    await requireNotDemo(user);

    await db
      .delete(eventosCategorias)
      .where(eq(eventosCategorias.id, eventoCategoriaId));

    await invalidarPdfs(ec.eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: ec.evento.clienteId,
      accion: "QUITAR_CATEGORIA_EVENTO",
      entidad: "eventos_categorias",
      entidadId: eventoCategoriaId,
      datosAntes: ec,
      datosDespues: null,
      motivo: "Retiro de categoría del campeonato",
    });

    revalidarRutasEventoCliente(ec.eventoId);
    return { ok: true, mensaje: "Categoría retirada del campeonato." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo retirar la categoría.");
  }
}

export async function agregarFechaEventoClienteAction(entrada: {
  eventoId: string;
  fecha: string;
  nombre?: string | null;
  notas?: string | null;
}): Promise<ResultadoAccion> {
  try {
    const ev = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!ev) return { ok: false, error: "Campeonato no encontrado." };
    const user = await requirePuedeGestionarEventos(ev.clienteId);
    await requireNotDemo(user);

    const val = ZodFechaEventoSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }

    const [creada] = await db
      .insert(fechasEvento)
      .values({
        eventoId: entrada.eventoId,
        fecha: val.data.fecha,
        nombre: val.data.nombre?.trim() || null,
        notas: val.data.notas?.trim() || null,
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: ev.clienteId,
      accion: "AGREGAR_FECHA_EVENTO",
      entidad: "fechas_evento",
      entidadId: creada.id,
      datosAntes: null,
      datosDespues: creada,
      motivo: "Alta de jornada oficial en cronograma",
    });

    revalidarRutasEventoCliente(entrada.eventoId);
    return { ok: true, mensaje: "Jornada agregada al cronograma." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo agregar la fecha.");
  }
}

export async function eliminarFechaEventoClienteAction(
  fechaId: string
): Promise<ResultadoAccion> {
  try {
    const f = await db.query.fechasEvento.findFirst({
      where: eq(fechasEvento.id, fechaId),
    });
    if (!f) return { ok: false, error: "Jornada no encontrada." };
    const ev = await db.query.eventos.findFirst({
      where: eq(eventos.id, f.eventoId),
    });
    if (!ev) return { ok: false, error: "Campeonato no encontrado." };
    const user = await requirePuedeGestionarEventos(ev.clienteId);
    await requireNotDemo(user);

    await db.delete(fechasEvento).where(eq(fechasEvento.id, fechaId));
    await invalidarPdfs(f.eventoId);

    await auditarAccionPanel({
      usuario: user,
      clienteId: ev.clienteId,
      accion: "ELIMINAR_FECHA_EVENTO",
      entidad: "fechas_evento",
      entidadId: fechaId,
      datosAntes: f,
      datosDespues: null,
      motivo: "Eliminación de jornada del cronograma",
    });

    revalidarRutasEventoCliente(f.eventoId);
    return { ok: true, mensaje: "Jornada eliminada." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la fecha.");
  }
}

export async function inscribirSurfistaClienteAction(entrada: {
  eventoId: string;
  categoriaId: string;
  surfistaId: string;
  seed?: number | null;
  dorsal?: string | null;
}): Promise<ResultadoAccion> {
  try {
    const ev = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!ev) return { ok: false, error: "Campeonato no encontrado." };
    const user = await requirePuedeGestionarEventos(ev.clienteId);
    await requireNotDemo(user);

    const [creada] = await db
      .insert(inscripciones)
      .values({
        eventoId: entrada.eventoId,
        categoriaId: entrada.categoriaId,
        surfistaId: entrada.surfistaId,
        seed: entrada.seed ?? null,
        dorsal: entrada.dorsal?.trim() || null,
        estado: "INSCRITO",
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: ev.clienteId,
      accion: "INSCRIBIR_SURFISTA",
      entidad: "inscripciones",
      entidadId: creada.id,
      datosAntes: null,
      datosDespues: creada,
      motivo: "Inscripción de surfista en campeonato",
    });

    revalidarRutasEventoCliente(entrada.eventoId);
    return { ok: true, mensaje: "Surfista inscrito en el evento." };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo inscribir al surfista (verifica que no esté duplicado en esa categoría)."
    );
  }
}

export async function eliminarInscripcionClienteAction(
  inscripcionId: string
): Promise<ResultadoAccion> {
  try {
    const insc = await db.query.inscripciones.findFirst({
      where: eq(inscripciones.id, inscripcionId),
      with: { evento: true },
    });
    if (!insc) return { ok: false, error: "Inscripción no encontrada." };
    const user = await requirePuedeGestionarEventos(insc.evento.clienteId);
    await requireNotDemo(user);

    await db.delete(inscripciones).where(eq(inscripciones.id, inscripcionId));
    await invalidarPdfs(insc.eventoId);

    await auditarAccionPanel({
      usuario: user,
      clienteId: insc.evento.clienteId,
      accion: "ELIMINAR_INSCRIPCION",
      entidad: "inscripciones",
      entidadId: inscripcionId,
      datosAntes: insc,
      datosDespues: null,
      motivo: "Retiro de inscripción en evento",
    });

    revalidarRutasEventoCliente(insc.eventoId);
    return { ok: true, mensaje: "Inscripción eliminada." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la inscripción.");
  }
}
