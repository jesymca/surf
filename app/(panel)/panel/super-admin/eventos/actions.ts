"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import {
  categorias,
  clubes,
  eventos,
  eventosCategorias,
  heatSurfistas,
  heats,
  inscripciones,
  olas,
  playas,
  progresionNodos,
  surfistas,
} from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { invalidarPdfs } from "@/lib/pdf/render";
import { notificarCambioEventoVivo } from "@/lib/realtime/bus";
import {
  generarSlugEventoUnico,
  sincronizarTransmisionesEvento,
} from "@/lib/services/ServicioEventosCompletos";
import { ServicioEliminacionAdmin } from "@/lib/services/ServicioEliminacionAdmin";
import { usuarioParticipaEnHeat } from "@/lib/services/ServicioPuntuacionVivo";
import { consolidarPodioCategoria } from "@/lib/surf/podio";
import { normalizarDocumentoLibre } from "@/lib/surf/documentos";
import { COLORES_LYCRA, recalcularPuntajesHeat } from "@/lib/surf/puntajes";
import {
  ZodEventoSchema,
  ZodOlaSchema,
  ZodSurfistaSchema,
  formatearErroresZod,
  type EventoInput,
  type SurfistaInput,
} from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

const ZodPlayaSchema = z.object({
  clienteId: z.string().trim().min(1, "El cliente es obligatorio."),
  nombre: z.string().trim().min(2, "El nombre de la playa es obligatorio.").max(120),
  pais: z.string().trim().min(2).max(60).default("Venezuela"),
  region: z.string().trim().max(80).optional().nullable(),
  zonaHoraria: z.string().trim().min(3).max(60).default("America/Caracas"),
  motivo: z.string().trim().max(300).optional(),
});

const ZodCategoriaSchema = z.object({
  clienteId: z.string().trim().min(1, "El cliente es obligatorio."),
  codigo: z.string().trim().min(2, "El código es obligatorio.").max(60),
  nombre: z.string().trim().min(2, "El nombre es obligatorio.").max(100),
  edadMin: z.coerce.number().int().min(4).max(99).optional().nullable(),
  edadMax: z.coerce.number().int().min(4).max(99).optional().nullable(),
  genero: z.enum(["VARONES", "DAMAS", "MIXTO"]),
  disciplinaId: z.string().trim().min(1, "La disciplina es obligatoria."),
  motivo: z.string().trim().max(300).optional(),
});

const ZodClubSchema = z.object({
  clienteId: z.string().trim().min(1, "El cliente es obligatorio."),
  nombre: z.string().trim().min(2, "El nombre del club es obligatorio.").max(120),
  abreviatura: z.string().trim().max(12).optional().nullable(),
  pais: z.string().trim().max(40).default("VE"),
  activo: z.boolean().default(true),
  motivo: z.string().trim().max(300).optional(),
});

const ZodHeatAdminSchema = z.object({
  eventoCategoriaId: z.string().trim().min(1),
  ronda: z.coerce.number().int().min(1).max(20),
  numero: z.coerce.number().int().min(1).max(64),
  nombre: z.string().trim().min(2).max(120),
  estado: z.enum(["PROGRAMADO", "EN_CURSO", "FINALIZADO", "CANCELADO"]),
  juezId: z.string().trim().optional().nullable(),
  horaInicio: z.string().trim().max(10).optional().nullable(),
  horaFin: z.string().trim().max(10).optional().nullable(),
  duracionMin: z.coerce.number().int().min(5).max(90).optional().nullable(),
  publicado: z.boolean().default(true),
  motivo: z.string().trim().max(300).optional(),
});

function revalidarTodoEventos() {
  revalidatePath("/eventos");
  revalidatePath("/panel/super-admin");
  revalidatePath("/panel/super-admin/eventos");
  revalidatePath("/panel/super-admin/auditoria");
  revalidatePath("/panel/cliente");
  revalidatePath("/panel/cliente/eventos");
  revalidatePath("/panel/organizador");
  revalidatePath("/panel/juez");
}

/* ==================== EVENTOS ==================== */

export async function guardarEventoGlobalAction(entrada: {
  eventoId?: string;
  clienteId: string;
  soloDemo?: boolean;
  motivo?: string;
  datos: EventoInput;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const validacion = ZodEventoSchema.safeParse(entrada.datos);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }

    const d = validacion.data;
    const ahora = new Date().toISOString();

    if (entrada.eventoId) {
      const antes = await db.query.eventos.findFirst({
        where: eq(eventos.id, entrada.eventoId),
      });
      if (!antes) {
        return { ok: false, error: "Campeonato no encontrado." };
      }

      const slugEditado = d.slug?.trim()
        ? await generarSlugEventoUnico(d.slug, antes.id)
        : antes.slug;

      const [despues] = await db
        .update(eventos)
        .set({
          clienteId: entrada.clienteId,
          nombre: d.nombre,
          slug: slugEditado,
          descripcion: d.descripcion ?? null,
          estado: d.estado,
          fechaInicio: d.fechaInicio,
          fechaFin: d.fechaFin,
          playaId: d.playaId || null,
          zonaHoraria: d.zonaHoraria,
          publico: d.publico,
          soloDemo: Boolean(entrada.soloDemo),
          formato: d.formato,
          surfistasPorHeat: d.surfistasPorHeat,
          avanzanPorHeat: d.avanzanPorHeat,
          mejoresOlas: d.mejoresOlas,
          escalaMaxima: d.escalaMaxima,
          duracionHeatMin: d.duracionHeatMin,
          flyerUrl:
            d.flyerUrl !== undefined ? d.flyerUrl || null : antes.flyerUrl,
          flyerKey:
            d.flyerKey !== undefined ? d.flyerKey || null : antes.flyerKey,
          iframeLiveUrl: d.iframeLiveUrl || null,
          publicadoAt: d.publico ? antes.publicadoAt ?? ahora : null,
          finalizadoAt: d.estado === "FINALIZADO" ? antes.finalizadoAt ?? ahora : null,
          updatedAt: ahora,
        })
        .where(eq(eventos.id, entrada.eventoId))
        .returning();

      if (d.transmisiones) {
        await sincronizarTransmisionesEvento({
          eventoId: despues.id,
          clienteId: despues.clienteId,
          transmisiones: d.transmisiones,
          actor: admin,
          motivo: entrada.motivo || "Edición de transmisiones por Super Admin",
        });
      }

      await invalidarPdfs(despues.id);
      await auditarAccionPanel({
        usuario: admin,
        clienteId: despues.clienteId,
        accion: "EDITAR_EVENTO_GLOBAL",
        entidad: "eventos",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: entrada.motivo || "Edición de campeonato por Super Admin",
      });
      await notificarCambioEventoVivo(despues.id, "EVENTO_ACTUALIZADO", {
        slug: despues.slug,
      });

      revalidarTodoEventos();
      revalidatePath(`/${antes.slug}`);
      revalidatePath(`/${despues.slug}`);
      revalidatePath(`/jurado/${despues.slug}`);
      return { ok: true, mensaje: `Campeonato "${despues.nombre}" actualizado.` };
    }

    const slugUnico = await generarSlugEventoUnico(d.slug || d.nombre);

    const [creado] = await db
      .insert(eventos)
      .values({
        clienteId: entrada.clienteId,
        nombre: d.nombre,
        slug: slugUnico,
        descripcion: d.descripcion ?? null,
        estado: d.estado,
        fechaInicio: d.fechaInicio,
        fechaFin: d.fechaFin,
        playaId: d.playaId || null,
        zonaHoraria: d.zonaHoraria,
        publico: d.publico,
        soloDemo: Boolean(entrada.soloDemo),
        formato: d.formato,
        surfistasPorHeat: d.surfistasPorHeat,
        avanzanPorHeat: d.avanzanPorHeat,
        mejoresOlas: d.mejoresOlas,
        escalaMaxima: d.escalaMaxima,
        duracionHeatMin: d.duracionHeatMin,
        flyerUrl: d.flyerUrl || null,
        flyerKey: d.flyerKey || null,
        iframeLiveUrl: d.iframeLiveUrl || null,
        publicadoAt: d.publico ? ahora : null,
        createdBy: admin.id,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    if (d.transmisiones && d.transmisiones.length > 0) {
      await sincronizarTransmisionesEvento({
        eventoId: creado.id,
        clienteId: creado.clienteId,
        transmisiones: d.transmisiones,
        actor: admin,
        motivo: entrada.motivo || "Transmisiones iniciales por Super Admin",
      });
    }

    await auditarAccionPanel({
      usuario: admin,
      clienteId: creado.clienteId,
      accion: "CREAR_EVENTO_GLOBAL",
      entidad: "eventos",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: entrada.motivo || "Creación de campeonato por Super Admin",
    });

    revalidarTodoEventos();
    revalidatePath(`/${creado.slug}`);
    revalidatePath(`/jurado/${creado.slug}`);
    return { ok: true, mensaje: `Campeonato "${creado.nombre}" creado.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar el campeonato.");
  }
}

export async function eliminarORestaurarEventoGlobalAction(
  eventoId: string,
  operacion: "ELIMINAR" | "RESTAURAR",
  motivo?: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.eventos.findFirst({
      where: eq(eventos.id, eventoId),
    });
    if (!antes) return { ok: false, error: "Campeonato no encontrado." };

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(eventos)
      .set({
        deletedAt: operacion === "ELIMINAR" ? ahora : null,
        publico: operacion === "ELIMINAR" ? false : antes.publico,
        updatedAt: ahora,
      })
      .where(eq(eventos.id, eventoId))
      .returning();

    await invalidarPdfs(eventoId);
    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion:
        operacion === "ELIMINAR"
          ? "ELIMINAR_EVENTO_GLOBAL"
          : "RESTAURAR_EVENTO_GLOBAL",
      entidad: "eventos",
      entidadId: eventoId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: motivo || `Operación ${operacion} de campeonato`,
    });

    revalidarTodoEventos();
    return {
      ok: true,
      mensaje:
        operacion === "ELIMINAR"
          ? "Campeonato archivado."
          : "Campeonato restaurado.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo procesar el campeonato.");
  }
}

/* ==================== PLAYAS, CATEGORÍAS Y CLUBES ==================== */

export async function guardarPlayaGlobalAction(entrada: {
  playaId?: string;
  datos: z.infer<typeof ZodPlayaSchema>;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodPlayaSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const ahora = new Date().toISOString();

    if (entrada.playaId) {
      const antes = await db.query.playas.findFirst({
        where: eq(playas.id, entrada.playaId),
      });
      if (!antes) return { ok: false, error: "Playa no encontrada." };
      const [despues] = await db
        .update(playas)
        .set({
          clienteId: d.clienteId,
          nombre: d.nombre,
          pais: d.pais,
          region: d.region || null,
          zonaHoraria: d.zonaHoraria,
          updatedAt: ahora,
        })
        .where(eq(playas.id, entrada.playaId))
        .returning();

      await auditarAccionPanel({
        usuario: admin,
        clienteId: despues.clienteId,
        accion: "EDITAR_PLAYA_GLOBAL",
        entidad: "playas",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: d.motivo || "Edición de playa desde Super Admin",
      });
      revalidarTodoEventos();
      return { ok: true, mensaje: `Playa "${despues.nombre}" actualizada.` };
    }

    const [creada] = await db
      .insert(playas)
      .values({
        clienteId: d.clienteId,
        nombre: d.nombre,
        pais: d.pais,
        region: d.region || null,
        zonaHoraria: d.zonaHoraria,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: creada.clienteId,
      accion: "CREAR_PLAYA_GLOBAL",
      entidad: "playas",
      entidadId: creada.id,
      datosAntes: null,
      datosDespues: creada,
      motivo: d.motivo || "Creación de playa desde Super Admin",
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: `Playa "${creada.nombre}" creada.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar la playa.");
  }
}

export async function eliminarEventoDefinitivoGlobalAction(
  eventoId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.eventos.findFirst({
      where: eq(eventos.id, eventoId),
    });
    if (!antes) return { ok: false, error: "Campeonato no encontrado." };

    await ServicioEliminacionAdmin.eliminarEventoDefinitivamente(eventoId);
    await invalidarPdfs(eventoId);

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_DEFINITIVO_EVENTO_GLOBAL",
      entidad: "eventos",
      entidadId: eventoId,
      datosAntes: antes,
      datosDespues: null,
      motivo: `Eliminación definitiva de campeonato "${antes.nombre}" desde Super Admin`,
    });

    revalidarTodoEventos();
    return {
      ok: true,
      mensaje: `Campeonato "${antes.nombre}" eliminado definitivamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo eliminar definitivamente el campeonato."
    );
  }
}

export async function eliminarPlayaGlobalAction(
  playaId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.playas.findFirst({
      where: eq(playas.id, playaId),
    });
    if (!antes) return { ok: false, error: "Playa no encontrada." };

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(playas)
      .set({ deletedAt: ahora, updatedAt: ahora })
      .where(eq(playas.id, playaId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_PLAYA_GLOBAL",
      entidad: "playas",
      entidadId: playaId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Baja lógica de playa desde Super Admin",
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: "Playa archivada." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la playa.");
  }
}

export async function eliminarPlayaDefinitivoGlobalAction(
  playaId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.playas.findFirst({
      where: eq(playas.id, playaId),
    });
    if (!antes) return { ok: false, error: "Playa no encontrada." };

    await db
      .update(eventos)
      .set({ playaId: null })
      .where(eq(eventos.playaId, playaId));
    await db.delete(playas).where(eq(playas.id, playaId));

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_DEFINITIVO_PLAYA_GLOBAL",
      entidad: "playas",
      entidadId: playaId,
      datosAntes: antes,
      datosDespues: null,
      motivo: `Eliminación definitiva de playa "${antes.nombre}" desde Super Admin`,
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: `Playa "${antes.nombre}" eliminada definitivamente.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la playa definitivamente.");
  }
}

export async function guardarCategoriaGlobalAction(entrada: {
  categoriaId?: string;
  datos: z.infer<typeof ZodCategoriaSchema>;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodCategoriaSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const ahora = new Date().toISOString();

    if (entrada.categoriaId) {
      const antes = await db.query.categorias.findFirst({
        where: eq(categorias.id, entrada.categoriaId),
      });
      if (!antes) return { ok: false, error: "Categoría no encontrada." };
      const [despues] = await db
        .update(categorias)
        .set({
          clienteId: d.clienteId,
          codigo: d.codigo.toUpperCase(),
          nombre: d.nombre,
          edadMin: d.edadMin ?? null,
          edadMax: d.edadMax ?? null,
          genero: d.genero,
          disciplinaId: d.disciplinaId,
          updatedAt: ahora,
        })
        .where(eq(categorias.id, entrada.categoriaId))
        .returning();

      await auditarAccionPanel({
        usuario: admin,
        clienteId: despues.clienteId,
        accion: "EDITAR_CATEGORIA_GLOBAL",
        entidad: "categorias",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: d.motivo || "Edición de categoría desde Super Admin",
      });
      revalidarTodoEventos();
      return { ok: true, mensaje: `Categoría "${despues.nombre}" actualizada.` };
    }

    const [creada] = await db
      .insert(categorias)
      .values({
        clienteId: d.clienteId,
        codigo: d.codigo.toUpperCase(),
        nombre: d.nombre,
        edadMin: d.edadMin ?? null,
        edadMax: d.edadMax ?? null,
        genero: d.genero,
        disciplinaId: d.disciplinaId,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: creada.clienteId,
      accion: "CREAR_CATEGORIA_GLOBAL",
      entidad: "categorias",
      entidadId: creada.id,
      datosAntes: null,
      datosDespues: creada,
      motivo: d.motivo || "Creación de categoría desde Super Admin",
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: `Categoría "${creada.nombre}" creada.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar la categoría.");
  }
}

export async function eliminarCategoriaGlobalAction(
  categoriaId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.categorias.findFirst({
      where: eq(categorias.id, categoriaId),
    });
    if (!antes) return { ok: false, error: "Categoría no encontrada." };

    await db.delete(categorias).where(eq(categorias.id, categoriaId));

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_CATEGORIA_GLOBAL",
      entidad: "categorias",
      entidadId: categoriaId,
      datosAntes: antes,
      datosDespues: null,
      motivo: "Eliminación de categoría desde Super Admin",
    });
    revalidarTodoEventos();
    return { ok: true, mensaje: "Categoría eliminada." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la categoría.");
  }
}

export async function asociarCategoriaEventoGlobalAction(entrada: {
  eventoId: string;
  categoriaId: string;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const evento = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!evento) return { ok: false, error: "Campeonato no encontrado." };

    const existente = await db.query.eventosCategorias.findFirst({
      where: and(
        eq(eventosCategorias.eventoId, entrada.eventoId),
        eq(eventosCategorias.categoriaId, entrada.categoriaId)
      ),
    });
    if (existente) {
      return { ok: false, error: "Esta categoría ya está habilitada en el evento." };
    }

    const [creada] = await db
      .insert(eventosCategorias)
      .values({
        eventoId: entrada.eventoId,
        categoriaId: entrada.categoriaId,
        estado: "PENDIENTE",
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: evento.clienteId,
      accion: "HABILITAR_CATEGORIA_EVENTO",
      entidad: "eventos_categorias",
      entidadId: creada.id,
      datosAntes: null,
      datosDespues: creada,
      motivo: "Asignación de categoría a campeonato desde Super Admin",
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: "Categoría habilitada en el campeonato." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo habilitar la categoría.");
  }
}

export async function guardarClubGlobalAction(entrada: {
  clubId?: string;
  datos: z.infer<typeof ZodClubSchema>;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodClubSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const ahora = new Date().toISOString();

    if (entrada.clubId) {
      const antes = await db.query.clubes.findFirst({
        where: eq(clubes.id, entrada.clubId),
      });
      if (!antes) return { ok: false, error: "Club no encontrado." };
      const [despues] = await db
        .update(clubes)
        .set({
          clienteId: d.clienteId,
          nombre: d.nombre,
          abreviatura: d.abreviatura?.trim() || null,
          pais: d.pais,
          activo: d.activo,
          updatedAt: ahora,
        })
        .where(eq(clubes.id, entrada.clubId))
        .returning();

      await auditarAccionPanel({
        usuario: admin,
        clienteId: despues.clienteId,
        accion: "EDITAR_CLUB_GLOBAL",
        entidad: "clubes",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: d.motivo || "Edición de club desde Super Admin",
      });
      revalidarTodoEventos();
      return { ok: true, mensaje: `Club "${despues.nombre}" actualizado.` };
    }

    const [creado] = await db
      .insert(clubes)
      .values({
        clienteId: d.clienteId,
        nombre: d.nombre,
        abreviatura: d.abreviatura?.trim() || null,
        pais: d.pais,
        activo: d.activo,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: creado.clienteId,
      accion: "CREAR_CLUB_GLOBAL",
      entidad: "clubes",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: d.motivo || "Alta de club desde Super Admin",
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: `Club "${creado.nombre}" creado.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar el club.");
  }
}

export async function eliminarClubGlobalAction(
  clubId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.clubes.findFirst({
      where: eq(clubes.id, clubId),
    });
    if (!antes) return { ok: false, error: "Club no encontrado." };
    const ahora = new Date().toISOString();

    const [despues] = await db
      .update(clubes)
      .set({ deletedAt: ahora, activo: false, updatedAt: ahora })
      .where(eq(clubes.id, clubId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_CLUB_GLOBAL",
      entidad: "clubes",
      entidadId: clubId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Baja lógica de club desde Super Admin",
    });
    revalidarTodoEventos();
    return { ok: true, mensaje: "Club archivado." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar el club.");
  }
}

export async function eliminarClubDefinitivoGlobalAction(
  clubId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.clubes.findFirst({
      where: eq(clubes.id, clubId),
    });
    if (!antes) return { ok: false, error: "Club no encontrado." };

    await db
      .update(surfistas)
      .set({ clubId: null })
      .where(eq(surfistas.clubId, clubId));
    await db.delete(clubes).where(eq(clubes.id, clubId));

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_DEFINITIVO_CLUB_GLOBAL",
      entidad: "clubes",
      entidadId: clubId,
      datosAntes: antes,
      datosDespues: null,
      motivo: `Eliminación definitiva de club "${antes.nombre}" desde Super Admin`,
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: `Club "${antes.nombre}" eliminado definitivamente.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar el club definitivamente.");
  }
}

/* ==================== SURFISTAS E INSCRIPCIONES ==================== */

export async function guardarSurfistaGlobalAction(entrada: {
  surfistaId?: string;
  clienteId?: string | null;
  motivo?: string;
  datos: SurfistaInput;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodSurfistaSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const ahora = new Date().toISOString();
    const clienteLimpio = entrada.clienteId?.trim() || null;

    if (entrada.surfistaId) {
      const antes = await db.query.surfistas.findFirst({
        where: eq(surfistas.id, entrada.surfistaId),
      });
      if (!antes) return { ok: false, error: "Surfista no encontrado." };
      const docNorm =
        entrada.datos.documento !== undefined ||
        entrada.datos.tipoDocumento !== undefined
          ? normalizarDocumentoLibre(
              d.documento,
              entrada.datos.tipoDocumento ?? antes.tipoDocumento
            )
          : {
              tipoDocumento: antes.tipoDocumento,
              documento: antes.documento,
            };

      const [despues] = await db
        .update(surfistas)
        .set({
          clienteId: clienteLimpio,
          nombre: d.nombre,
          apellido: d.apellido,
          fechaNacimiento:
            entrada.datos.fechaNacimiento !== undefined
              ? d.fechaNacimiento || null
              : antes.fechaNacimiento,
          genero: d.genero,
          tipoDocumento: docNorm.tipoDocumento,
          documento: docNorm.documento,
          nacionalidad: d.nacionalidad,
          procedenciaPais:
            entrada.datos.procedenciaPais !== undefined
              ? d.procedenciaPais
              : antes.procedenciaPais,
          procedenciaEstado:
            entrada.datos.procedenciaEstado !== undefined
              ? d.procedenciaEstado ?? null
              : antes.procedenciaEstado,
          procedenciaCiudad:
            entrada.datos.procedenciaCiudad !== undefined
              ? d.procedenciaCiudad ?? null
              : antes.procedenciaCiudad,
          postura:
            entrada.datos.postura !== undefined ? d.postura : antes.postura,
          disciplinaPrincipal:
            entrada.datos.disciplinaPrincipal !== undefined
              ? d.disciplinaPrincipal
              : antes.disciplinaPrincipal,
          categoriaHabitual:
            entrada.datos.categoriaHabitual !== undefined
              ? d.categoriaHabitual ?? null
              : antes.categoriaHabitual,
          clubId: d.clubId || null,
          fotoUrl:
            entrada.datos.fotoUrl !== undefined
              ? d.fotoUrl || null
              : antes.fotoUrl,
          ranking: d.ranking ?? null,
          email:
            entrada.datos.email !== undefined ? d.email || null : antes.email,
          telefono:
            entrada.datos.telefono !== undefined
              ? d.telefono || null
              : antes.telefono,
          publico:
            entrada.datos.publico !== undefined ? d.publico : antes.publico,
          activo: d.activo,
          updatedAt: ahora,
        })
        .where(eq(surfistas.id, entrada.surfistaId))
        .returning();

      await auditarAccionPanel({
        usuario: admin,
        clienteId: despues.clienteId,
        accion: "EDITAR_SURFISTA_GLOBAL",
        entidad: "surfistas",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: entrada.motivo || "Edición de surfista desde Super Admin",
      });
      revalidarTodoEventos();
      revalidatePath("/surfistas");
      revalidatePath(`/surfistas/${despues.id}`);
      return {
        ok: true,
        mensaje: `Surfista "${despues.nombre} ${despues.apellido}" actualizado.`,
      };
    }

    const docNorm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);
    const [creado] = await db
      .insert(surfistas)
      .values({
        clienteId: clienteLimpio,
        nombre: d.nombre,
        apellido: d.apellido,
        fechaNacimiento: d.fechaNacimiento || null,
        genero: d.genero,
        tipoDocumento: docNorm.tipoDocumento,
        documento: docNorm.documento,
        nacionalidad: d.nacionalidad,
        procedenciaPais: d.procedenciaPais,
        procedenciaEstado: d.procedenciaEstado ?? null,
        procedenciaCiudad: d.procedenciaCiudad ?? null,
        postura: d.postura,
        disciplinaPrincipal: d.disciplinaPrincipal,
        categoriaHabitual: d.categoriaHabitual ?? null,
        clubId: d.clubId || null,
        fotoUrl: d.fotoUrl || null,
        ranking: d.ranking ?? null,
        email: d.email || null,
        telefono: d.telefono || null,
        publico: d.publico,
        activo: d.activo,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: creado.clienteId,
      accion: "CREAR_SURFISTA_GLOBAL",
      entidad: "surfistas",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: entrada.motivo || "Alta de surfista desde Super Admin",
    });

    revalidarTodoEventos();
    revalidatePath("/surfistas");
    return {
      ok: true,
      mensaje: `Surfista "${creado.nombre} ${creado.apellido}" registrado.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar el surfista.");
  }
}

export async function eliminarSurfistaGlobalAction(
  surfistaId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.surfistas.findFirst({
      where: eq(surfistas.id, surfistaId),
    });
    if (!antes) return { ok: false, error: "Surfista no encontrado." };
    const ahora = new Date().toISOString();

    const [despues] = await db
      .update(surfistas)
      .set({ deletedAt: ahora, activo: false, updatedAt: ahora })
      .where(eq(surfistas.id, surfistaId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_SURFISTA_GLOBAL",
      entidad: "surfistas",
      entidadId: surfistaId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Baja lógica de surfista desde Super Admin",
    });
    revalidarTodoEventos();
    return { ok: true, mensaje: "Surfista archivado." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo archivar el surfista.");
  }
}

export async function eliminarSurfistaDefinitivoGlobalAction(
  surfistaId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.surfistas.findFirst({
      where: eq(surfistas.id, surfistaId),
    });
    if (!antes) return { ok: false, error: "Surfista no encontrado." };

    await ServicioEliminacionAdmin.eliminarSurfistaDefinitivamente(surfistaId);

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_DEFINITIVO_SURFISTA_GLOBAL",
      entidad: "surfistas",
      entidadId: surfistaId,
      datosAntes: antes,
      datosDespues: null,
      motivo: `Eliminación definitiva de surfista "${antes.nombre} ${antes.apellido}"`,
    });

    revalidarTodoEventos();
    revalidatePath("/surfistas");
    revalidatePath("/panel/super-admin/surfistas");
    return {
      ok: true,
      mensaje: `Surfista "${antes.nombre} ${antes.apellido}" eliminado definitivamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo eliminar definitivamente el surfista."
    );
  }
}

export async function inscribirSurfistaGlobalAction(entrada: {
  eventoId: string;
  categoriaId: string;
  surfistaId: string;
  seed?: number | null;
  dorsal?: string | null;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const evento = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!evento) return { ok: false, error: "Evento no encontrado." };

    const [creada] = await db
      .insert(inscripciones)
      .values({
        eventoId: entrada.eventoId,
        categoriaId: entrada.categoriaId,
        surfistaId: entrada.surfistaId,
        seed: entrada.seed ?? null,
        dorsal: entrada.dorsal?.trim() || null,
        estado: "ACTIVO",
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: evento.clienteId,
      accion: "CREAR_INSCRIPCION_GLOBAL",
      entidad: "inscripciones",
      entidadId: creada.id,
      datosAntes: null,
      datosDespues: creada,
      motivo: "Inscripción de surfista por Super Admin",
    });
    revalidarTodoEventos();
    return { ok: true, mensaje: "Surfista inscrito en la categoría." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo inscribir al surfista.");
  }
}

/* ==================== HEATS Y OLAS / PUNTAJES (INCLUSO CERRADOS) ==================== */

export async function guardarHeatGlobalAction(entrada: {
  heatId?: string;
  datos: z.infer<typeof ZodHeatAdminSchema>;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodHeatAdminSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const ahora = new Date().toISOString();

    const ec = await db.query.eventosCategorias.findFirst({
      where: eq(eventosCategorias.id, d.eventoCategoriaId),
      with: { evento: true },
    });
    if (!ec) return { ok: false, error: "Categoría de evento no encontrada." };

    if (entrada.heatId) {
      const antes = await db.query.heats.findFirst({
        where: eq(heats.id, entrada.heatId),
      });
      if (!antes) return { ok: false, error: "Heat no encontrado." };
      if (d.juezId && (await usuarioParticipaEnHeat(d.juezId, entrada.heatId))) {
        return {
          ok: false,
          error:
            "Conflicto deportivo: el usuario elegido compite como surfista en este heat y no puede ser asignado como juez.",
        };
      }

      const [despues] = await db
        .update(heats)
        .set({
          ronda: d.ronda,
          numero: d.numero,
          nombre: d.nombre,
          estado: d.estado,
          juezId: d.juezId || null,
          horaInicio: d.horaInicio || null,
          horaFin: d.horaFin || null,
          duracionMin: d.duracionMin ?? null,
          publicado: d.publicado,
          publicadoAt: d.publicado ? antes.publicadoAt ?? ahora : null,
          updatedAt: ahora,
        })
        .where(eq(heats.id, entrada.heatId))
        .returning();

      await invalidarPdfs(ec.eventoId);
      await auditarAccionPanel({
        usuario: admin,
        clienteId: ec.evento.clienteId,
        accion: "EDITAR_HEAT_GLOBAL",
        entidad: "heats",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: d.motivo || "Edición de heat por Super Admin",
      });

      await notificarCambioEventoVivo(ec.eventoId, "HEAT_ESTADO", {
        heatId: despues.id,
        estado: despues.estado,
      });
      revalidarTodoEventos();
      return { ok: true, mensaje: `Heat "${despues.nombre}" actualizado.` };
    }

    const [creado] = await db
      .insert(heats)
      .values({
        eventoCategoriaId: d.eventoCategoriaId,
        ronda: d.ronda,
        numero: d.numero,
        nombre: d.nombre,
        estado: d.estado,
        juezId: d.juezId || null,
        horaInicio: d.horaInicio || null,
        horaFin: d.horaFin || null,
        duracionMin: d.duracionMin ?? ec.evento.duracionHeatMin,
        publicado: d.publicado,
        publicadoAt: d.publicado ? ahora : null,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await invalidarPdfs(ec.eventoId);
    await auditarAccionPanel({
      usuario: admin,
      clienteId: ec.evento.clienteId,
      accion: "CREAR_HEAT_GLOBAL",
      entidad: "heats",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: d.motivo || "Creación manual de heat por Super Admin",
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: `Heat "${creado.nombre}" creado.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar el heat.");
  }
}

export async function eliminarHeatGlobalAction(
  heatId: string,
  motivo = "Eliminación de heat por Super Admin"
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.heats.findFirst({
      where: eq(heats.id, heatId),
      with: { eventoCategoria: { with: { evento: true } } },
    });
    if (!antes) return { ok: false, error: "Heat no encontrado." };

    await db
      .update(progresionNodos)
      .set({ heatId: null })
      .where(eq(progresionNodos.heatId, heatId));
    await db
      .update(progresionNodos)
      .set({ origenHeatIdA: null })
      .where(eq(progresionNodos.origenHeatIdA, heatId));
    await db
      .update(progresionNodos)
      .set({ origenHeatIdB: null })
      .where(eq(progresionNodos.origenHeatIdB, heatId));

    await db.delete(heats).where(eq(heats.id, heatId));
    await invalidarPdfs(antes.eventoCategoria.eventoId);

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.eventoCategoria.evento.clienteId,
      accion: "ELIMINAR_HEAT_GLOBAL",
      entidad: "heats",
      entidadId: heatId,
      datosAntes: antes,
      datosDespues: null,
      motivo,
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: "Heat eliminado del campeonato." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar el heat.");
  }
}

export async function asignarSurfistaAHeatGlobalAction(entrada: {
  heatId: string;
  inscripcionId: string;
  color: (typeof COLORES_LYCRA)[number];
  posicionSalida: number;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const heat = await db.query.heats.findFirst({
      where: eq(heats.id, entrada.heatId),
      with: { eventoCategoria: { with: { evento: true } } },
    });
    if (!heat) return { ok: false, error: "Heat no encontrado." };

    if (heat.juezId) {
      const inscCheck = await db.query.inscripciones.findFirst({
        where: eq(inscripciones.id, entrada.inscripcionId),
        with: { surfista: { columns: { usuarioId: true } } },
      });
      if (inscCheck?.surfista?.usuarioId === heat.juezId) {
        return {
          ok: false,
          error:
            "Conflicto deportivo: el surfista inscrito es actualmente el juez asignado a este heat. Cambia el juez del heat antes de incluirlo.",
        };
      }
    }

    const [creado] = await db
      .insert(heatSurfistas)
      .values({
        heatId: entrada.heatId,
        inscripcionId: entrada.inscripcionId,
        color: entrada.color,
        posicionSalida: entrada.posicionSalida,
        avanzo: false,
      })
      .returning();

    await recalcularPuntajesHeat(entrada.heatId);
    await invalidarPdfs(heat.eventoCategoria.eventoId);

    await auditarAccionPanel({
      usuario: admin,
      clienteId: heat.eventoCategoria.evento.clienteId,
      accion: "ASIGNAR_SURFISTA_HEAT_GLOBAL",
      entidad: "heat_surfistas",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: "Asignación de lycra/surfista a heat por Super Admin",
    });

    revalidarTodoEventos();
    return { ok: true, mensaje: "Surfista agregado al heat." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo agregar el surfista al heat.");
  }
}

/**
 * Crea o modifica una ola (puntaje, prioridad, interferencia) incluso en heats FINALIZADOS.
 * Recalcula top-N, actualiza podio si es final, invalida PDFs y audita Antes/Después.
 */
export async function guardarOlaSuperAdminAction(entrada: {
  olaId?: string;
  heatId: string;
  heatSurfistaId: string;
  numero: number;
  puntaje: number;
  prioridad: boolean;
  interferencia: boolean;
  comentario?: string | null;
  motivo?: string;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodOlaSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;

    const heat = await db.query.heats.findFirst({
      where: eq(heats.id, entrada.heatId),
      with: { eventoCategoria: { with: { evento: true } } },
    });
    if (!heat) return { ok: false, error: "Heat no encontrado." };
    const escalaMax = heat.eventoCategoria.evento.escalaMaxima ?? 10;
    if (d.puntaje > escalaMax) {
      return {
        ok: false,
        error: `El puntaje máximo por ola para este campeonato es ${escalaMax.toFixed(2)}.`,
      };
    }

    let olaResultado;
    let antes = null;

    if (entrada.olaId) {
      antes = await db.query.olas.findFirst({
        where: eq(olas.id, entrada.olaId),
      });
      if (!antes) return { ok: false, error: "Ola no encontrada." };

      const [actualizada] = await db
        .update(olas)
        .set({
          numero: d.numero,
          puntaje: d.puntaje,
          prioridad: d.prioridad,
          interferencia: d.interferencia,
          comentario: d.comentario ?? null,
        })
        .where(eq(olas.id, entrada.olaId))
        .returning();
      olaResultado = actualizada;
    } else {
      const [creada] = await db
        .insert(olas)
        .values({
          heatSurfistaId: d.heatSurfistaId,
          numero: d.numero,
          puntaje: d.puntaje,
          juezId: admin.id,
          prioridad: d.prioridad,
          interferencia: d.interferencia,
          comentario: d.comentario ?? null,
        })
        .returning();
      olaResultado = creada;
    }

    await recalcularPuntajesHeat(heat.id);
    const nodoFinal = await db.query.progresionNodos.findFirst({
      where: and(
        eq(progresionNodos.eventoCategoriaId, heat.eventoCategoriaId),
        eq(progresionNodos.heatId, heat.id),
        eq(progresionNodos.esFinal, true)
      ),
    });
    if (nodoFinal) {
      await consolidarPodioCategoria(heat.eventoCategoriaId, heat.id);
    }

    await invalidarPdfs(heat.eventoCategoria.eventoId);
    await auditarAccionPanel({
      usuario: admin,
      clienteId: heat.eventoCategoria.evento.clienteId,
      accion: entrada.olaId
        ? "EDITAR_OLA_SUPER_ADMIN"
        : "CREAR_OLA_SUPER_ADMIN",
      entidad: "olas",
      entidadId: olaResultado.id,
      datosAntes: antes,
      datosDespues: olaResultado,
        motivo:
          entrada.motivo ||
          `Corrección de puntaje por Super Admin (estado heat: ${heat.estado})`,
    });

    await notificarCambioEventoVivo(
      heat.eventoCategoria.eventoId,
      "PUNTAJE_ACTUALIZADO",
      { heatId: heat.id, olaId: olaResultado.id }
    );
    revalidarTodoEventos();
    return {
      ok: true,
      mensaje: `Ola #${d.numero} (${d.puntaje.toFixed(2)}) guardada y puntajes recalculados.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar el puntaje de la ola.");
  }
}

export async function eliminarOlaSuperAdminAction(
  olaId: string,
  heatId: string,
  motivo = "Eliminación de ola por Super Admin"
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.olas.findFirst({
      where: eq(olas.id, olaId),
    });
    if (!antes) return { ok: false, error: "Ola no encontrada." };

    const heat = await db.query.heats.findFirst({
      where: eq(heats.id, heatId),
      with: { eventoCategoria: { with: { evento: true } } },
    });
    if (!heat) return { ok: false, error: "Heat no encontrado." };

    await db.delete(olas).where(eq(olas.id, olaId));
    await recalcularPuntajesHeat(heatId);

    const nodoFinal = await db.query.progresionNodos.findFirst({
      where: and(
        eq(progresionNodos.eventoCategoriaId, heat.eventoCategoriaId),
        eq(progresionNodos.heatId, heat.id),
        eq(progresionNodos.esFinal, true)
      ),
    });
    if (nodoFinal) {
      await consolidarPodioCategoria(heat.eventoCategoriaId, heat.id);
    }

    await invalidarPdfs(heat.eventoCategoria.eventoId);
    await auditarAccionPanel({
      usuario: admin,
      clienteId: heat.eventoCategoria.evento.clienteId,
      accion: "ELIMINAR_OLA_SUPER_ADMIN",
      entidad: "olas",
      entidadId: olaId,
      datosAntes: antes,
      datosDespues: null,
      motivo,
    });

    await notificarCambioEventoVivo(
      heat.eventoCategoria.eventoId,
      "PUNTAJE_ACTUALIZADO",
      { heatId, olaId, eliminada: true }
    );
    revalidarTodoEventos();
    return {
      ok: true,
      mensaje: "Ola eliminada y total del heat recalculado.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la ola.");
  }
}
