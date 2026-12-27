"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import {
  catalogoCampeonatos,
  surfistaParticipaciones,
  surfistas,
} from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { upsertParticipacionSurfista } from "@/lib/queries/surfistas";
import { ServicioEliminacionAdmin } from "@/lib/services/ServicioEliminacionAdmin";
import { ServicioR2 } from "@/lib/services/ServicioR2";
import {
  aMayusculas,
  aMayusculasNullable,
  normalizarDocumentoLibre,
} from "@/lib/surf/documentos";
import {
  ZodParticipacionCampeonatoSchema,
  ZodSurfistaSchema,
  formatearErroresZod,
  type ParticipacionCampeonatoInput,
  type SurfistaInput,
} from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

function revalidarTodoSurfistas(surfistaId?: string) {
  revalidatePath("/surfistas");
  if (surfistaId) revalidatePath(`/surfistas/${surfistaId}`);
  revalidatePath("/panel/surfista");
  revalidatePath("/panel/cliente/surfistas");
  revalidatePath("/panel/super-admin/surfistas");
}

/**
 * Crea o actualiza cualquier surfista del sistema desde SUPER_ADMIN
 * (independiente o vinculado a una federación), normalizado en MAYÚSCULAS.
 */
export async function guardarSurfistaSuperAdminAction(entrada: {
  surfistaId?: string;
  clienteId?: string | null;
  motivo?: string;
  datos: SurfistaInput;
}): Promise<ResultadoAccion<{ id: string }>> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodSurfistaSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }

    const d = val.data;
    const ahora = new Date().toISOString();
    const docNorm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);

    if (entrada.surfistaId) {
      const antes = await db.query.surfistas.findFirst({
        where: eq(surfistas.id, entrada.surfistaId),
      });
      if (!antes) return { ok: false, error: "Surfista no encontrado." };

      if (antes.fotoKey && d.fotoKey !== undefined && antes.fotoKey !== d.fotoKey) {
        await ServicioR2.eliminarObjetoSeguro(antes.fotoKey);
      }

      const [despues] = await db
        .update(surfistas)
        .set({
          clienteId:
            entrada.clienteId !== undefined
              ? entrada.clienteId || null
              : antes.clienteId,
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
          fotoKey: d.fotoKey ?? antes.fotoKey,
          biografia: d.biografia ?? null,
          ranking: d.ranking ?? null,
          email: d.email || null,
          telefono: d.telefono || null,
          publico: d.publico,
          activo: d.activo,
          deletedAt: null,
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
        motivo: entrada.motivo || "Edición de ficha de surfista por Super Admin",
      });

      revalidarTodoSurfistas(despues.id);
      return {
        ok: true,
        mensaje: `Surfista "${despues.nombre} ${despues.apellido}" actualizado.`,
        datos: { id: despues.id },
      };
    }

    const [creado] = await db
      .insert(surfistas)
      .values({
        clienteId: entrada.clienteId || null,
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
        fotoKey: d.fotoKey ?? null,
        biografia: d.biografia ?? null,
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
      motivo: entrada.motivo || "Alta de surfista por Super Admin",
    });

    revalidarTodoSurfistas(creado.id);
    return {
      ok: true,
      mensaje: `Surfista "${creado.nombre} ${creado.apellido}" creado.`,
      datos: { id: creado.id },
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar la ficha del surfista.");
  }
}

/**
 * Archiva o restaura un perfil de surfista desde SUPER_ADMIN.
 */
export async function archivarORestaurarSurfistaSuperAdminAction(
  surfistaId: string,
  operacion: "ARCHIVAR" | "RESTAURAR",
  motivo?: string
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
      .set({
        activo: operacion === "RESTAURAR",
        deletedAt: operacion === "ARCHIVAR" ? ahora : null,
        updatedAt: ahora,
      })
      .where(eq(surfistas.id, surfistaId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion:
        operacion === "ARCHIVAR"
          ? "ARCHIVAR_SURFISTA_GLOBAL"
          : "RESTAURAR_SURFISTA_GLOBAL",
      entidad: "surfistas",
      entidadId: surfistaId,
      datosAntes: antes,
      datosDespues: despues,
      motivo:
        motivo ||
        `${operacion === "ARCHIVAR" ? "Archivado" : "Restauración"} de surfista por Super Admin`,
    });

    revalidarTodoSurfistas(surfistaId);
    return {
      ok: true,
      mensaje:
        operacion === "ARCHIVAR"
          ? "Surfista archivado correctamente."
          : "Surfista restaurado.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo actualizar el estado del surfista.");
  }
}

/**
 * Añade o actualiza un campeonato participado para un surfista desde SUPER_ADMIN.
 */
export async function agregarParticipacionSuperAdminAction(entrada: {
  surfistaId: string;
  datos: ParticipacionCampeonatoInput;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodParticipacionCampeonatoSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }

    const res = await upsertParticipacionSurfista({
      surfistaId: entrada.surfistaId,
      creadoPorUsuarioId: admin.id,
      ...val.data,
    });

    await auditarAccionPanel({
      usuario: admin,
      clienteId: null,
      accion: "AGREGAR_PARTICIPACION_SUPER_ADMIN",
      entidad: "surfista_participaciones",
      entidadId: res.participacion.id,
      datosDespues: res,
      motivo: `Campeonato añadido por Super Admin: ${res.catalogo.nombre}`,
    });

    revalidarTodoSurfistas(entrada.surfistaId);
    return {
      ok: true,
      mensaje: `Campeonato "${res.catalogo.nombre}" vinculado al surfista.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo vincular el campeonato.");
  }
}

/**
 * Elimina una participación histórica de un surfista desde SUPER_ADMIN.
 */
export async function eliminarParticipacionSuperAdminAction(
  participacionId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.surfistaParticipaciones.findFirst({
      where: eq(surfistaParticipaciones.id, participacionId),
    });
    if (!antes) return { ok: false, error: "Participación no encontrada." };

    await db
      .delete(surfistaParticipaciones)
      .where(eq(surfistaParticipaciones.id, participacionId));

    await auditarAccionPanel({
      usuario: admin,
      clienteId: null,
      accion: "ELIMINAR_PARTICIPACION_SUPER_ADMIN",
      entidad: "surfista_participaciones",
      entidadId: participacionId,
      datosAntes: antes,
      motivo: "Eliminación de participación histórica desde Super Admin",
    });

    revalidarTodoSurfistas(antes.surfistaId);
    return { ok: true, mensaje: "Participación eliminada." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la participación.");
  }
}

/**
 * Edita o elimina una entrada del catálogo compartido de campeonatos desde SUPER_ADMIN.
 */
export async function gestionarCatalogoCampeonatoAction(entrada: {
  catalogoId?: string;
  operacion: "GUARDAR" | "ELIMINAR";
  nombre?: string;
  anio?: number | null;
  lugar?: string | null;
  pais?: string | null;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const ahora = new Date().toISOString();

    if (entrada.operacion === "ELIMINAR" && entrada.catalogoId) {
      const antes = await db.query.catalogoCampeonatos.findFirst({
        where: eq(catalogoCampeonatos.id, entrada.catalogoId),
      });
      if (!antes) return { ok: false, error: "Campeonato no encontrado en el catálogo." };
      await db
        .delete(catalogoCampeonatos)
        .where(eq(catalogoCampeonatos.id, entrada.catalogoId));
      await auditarAccionPanel({
        usuario: admin,
        clienteId: null,
        accion: "ELIMINAR_CATALOGO_CAMPEONATO",
        entidad: "catalogo_campeonatos",
        entidadId: entrada.catalogoId,
        datosAntes: antes,
        motivo: `Eliminación de campeonato del catálogo: ${antes.nombre}`,
      });
      revalidarTodoSurfistas();
      return { ok: true, mensaje: `Campeonato "${antes.nombre}" eliminado del catálogo.` };
    }

    const nombreUp = aMayusculas(entrada.nombre ?? "");
    if (nombreUp.length < 3) {
      return { ok: false, error: "Indica un nombre válido de al menos 3 caracteres." };
    }
    const lugarUp = aMayusculasNullable(entrada.lugar);
    const paisUp = aMayusculasNullable(entrada.pais) ?? "VENEZUELA";

    if (entrada.catalogoId) {
      const antes = await db.query.catalogoCampeonatos.findFirst({
        where: eq(catalogoCampeonatos.id, entrada.catalogoId),
      });
      if (!antes) return { ok: false, error: "Campeonato no encontrado." };
      const [despues] = await db
        .update(catalogoCampeonatos)
        .set({
          nombre: nombreUp,
          anio: entrada.anio ?? null,
          lugar: lugarUp,
          pais: paisUp,
          updatedAt: ahora,
        })
        .where(eq(catalogoCampeonatos.id, entrada.catalogoId))
        .returning();

      await db
        .update(surfistaParticipaciones)
        .set({ nombreCampeonato: nombreUp, updatedAt: ahora })
        .where(eq(surfistaParticipaciones.catalogoCampeonatoId, entrada.catalogoId));

      await auditarAccionPanel({
        usuario: admin,
        clienteId: null,
        accion: "EDITAR_CATALOGO_CAMPEONATO",
        entidad: "catalogo_campeonatos",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: "Edición de campeonato en catálogo compartido",
      });
      revalidarTodoSurfistas();
      return { ok: true, mensaje: `Campeonato "${despues.nombre}" actualizado.` };
    }

    const [creado] = await db
      .insert(catalogoCampeonatos)
      .values({
        nombre: nombreUp,
        anio: entrada.anio ?? null,
        lugar: lugarUp,
        pais: paisUp,
        creadoPorUsuarioId: admin.id,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: null,
      accion: "CREAR_CATALOGO_CAMPEONATO",
      entidad: "catalogo_campeonatos",
      entidadId: creado.id,
      datosDespues: creado,
      motivo: "Alta de campeonato en catálogo compartido por Super Admin",
    });

    revalidarTodoSurfistas();
    return { ok: true, mensaje: `Campeonato "${creado.nombre}" agregado al catálogo.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo actualizar el catálogo de campeonatos.");
  }
}

/**
 * Elimina de forma permanente la ficha pública del surfista, sus participaciones,
 * inscripciones asociadas y su fotografía en R2, manteniendo auditoría completa.
 */
export async function eliminarDefinitivamenteSurfistaSuperAdminAction(
  surfistaId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.surfistas.findFirst({
      where: eq(surfistas.id, surfistaId),
    });
    if (!antes) {
      return { ok: false, error: "Surfista no encontrado." };
    }

    await ServicioEliminacionAdmin.eliminarSurfistaDefinitivamente(surfistaId);

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_DEFINITIVO_SURFISTA_SUPERADMIN",
      entidad: "surfistas",
      entidadId: surfistaId,
      datosAntes: antes,
      datosDespues: null,
      motivo: `Eliminación definitiva de surfista: ${antes.nombre} ${antes.apellido}`,
    });

    revalidarTodoSurfistas(surfistaId);
    revalidatePath("/panel/super-admin/eventos");
    revalidatePath("/panel/cliente/surfistas");

    return {
      ok: true,
      mensaje: `Surfista "${antes.nombre} ${antes.apellido}" eliminado definitivamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo eliminar definitivamente al surfista."
    );
  }
}
