"use server";

import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import {
  eventoJurados,
  eventos,
  perfilesJurado,
  solicitudesRolJuez,
  surfistas,
  usuarios,
} from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import {
  notificarCambioEventoVivo,
  notificarCambioJurados,
} from "@/lib/realtime/bus";
import { ServicioEliminacionAdmin } from "@/lib/services/ServicioEliminacionAdmin";
import { ServicioR2 } from "@/lib/services/ServicioR2";
import {
  aMayusculas,
  normalizarDocumentoLibre,
} from "@/lib/surf/documentos";
import {
  ZodJuradoAdminSchema,
  formatearErroresZod,
  type JuradoAdminInput,
} from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

function revalidarTodoJurados() {
  revalidatePath("/jurado");
  revalidatePath("/panel/juez");
  revalidatePath("/panel/super-admin/jurados");
  revalidatePath("/panel/super-admin/perfiles");
  revalidatePath("/panel/super-admin/auditoria");
  revalidatePath("/panel/cliente/eventos");
}

/**
 * Crea un nuevo jurado completo (cuenta JUEZ + ficha profesional R2) desde SUPER_ADMIN.
 */
export async function crearJuradoAdminAction(
  entrada: JuradoAdminInput & { usuarioIdReservado?: string }
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodJuradoAdminSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;

    if (!d.password || d.password.length < 8) {
      return {
        ok: false,
        error:
          "Debes asignar una contraseña inicial de al menos 8 caracteres al crear el jurado.",
      };
    }

    const emailExistente = await db.query.usuarios.findFirst({
      where: eq(usuarios.email, d.email),
      columns: { id: true },
    });
    if (emailExistente) {
      return {
        ok: false,
        error: "Ya existe un usuario registrado con ese correo electrónico.",
      };
    }

    const ahora = new Date().toISOString();
    const passwordHash = await bcrypt.hash(d.password, 12);
    const docNorm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);

    const [nuevoUsuario] = await db
      .insert(usuarios)
      .values({
        id: entrada.usuarioIdReservado?.trim() || undefined,
        email: d.email,
        passwordHash,
        nombre: d.nombreCompleto,
        rol: "JUEZ",
        clienteId: null,
        telefono: d.telefono ?? null,
        avatarUrl: d.fotoUrl?.trim() || null,
        authProvider: "credentials",
        activo: d.activo,
        passwordDebeCambiar: false,
        tokenVersion: 1,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    const [ficha] = await db
      .insert(perfilesJurado)
      .values({
        usuarioId: nuevoUsuario.id,
        nombreCompleto: d.nombreCompleto,
        tipoDocumento: docNorm.tipoDocumento,
        documento: docNorm.documento,
        cargo: d.cargo,
        especialidad: d.especialidad ?? null,
        certificacion: d.certificacion ?? null,
        experienciaAnos: d.experienciaAnos ?? null,
        pais: d.pais || "VE",
        ciudad: d.ciudad ?? null,
        biografia: d.biografia ?? null,
        telefono: d.telefono ?? null,
        fotoUrl: d.fotoUrl?.trim() || null,
        fotoKey: d.fotoKey?.trim() || null,
        publico: d.publico,
        disponible: d.disponible,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: null,
      accion: "CREAR_JURADO_ADMIN",
      entidad: "perfiles_jurado",
      entidadId: ficha.id,
      datosAntes: null,
      datosDespues: { usuario: nuevoUsuario, perfilJurado: ficha },
      motivo: d.motivo || "Alta de jurado desde Super Admin",
    });

    notificarCambioJurados("NUEVO_JUEZ_REGISTRADO", {
      usuarioId: nuevoUsuario.id,
    });
    revalidarTodoJurados();

    return {
      ok: true,
      mensaje: `Jurado "${ficha.nombreCompleto}" creado correctamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo crear el jurado.");
  }
}

/**
 * Edita cuenta y ficha profesional completa de un jurado desde SUPER_ADMIN.
 */
export async function editarJuradoAdminAction(
  usuarioId: string,
  entrada: JuradoAdminInput
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodJuradoAdminSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;

    const usuarioAntes = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });
    if (!usuarioAntes) {
      return { ok: false, error: "Jurado no encontrado." };
    }

    const fichaAntes = await db.query.perfilesJurado.findFirst({
      where: eq(perfilesJurado.usuarioId, usuarioId),
    });

    const ahora = new Date().toISOString();
    const nuevaFotoUrl =
      d.fotoUrl !== undefined
        ? d.fotoUrl?.trim() || null
        : fichaAntes?.fotoUrl ?? usuarioAntes.avatarUrl;
    const nuevaFotoKey =
      d.fotoKey !== undefined
        ? d.fotoKey?.trim() || null
        : fichaAntes?.fotoKey ?? null;

    if (fichaAntes?.fotoKey && fichaAntes.fotoKey !== nuevaFotoKey) {
      await ServicioR2.eliminarObjetoSeguro(fichaAntes.fotoKey);
    }

    const datosUsuarioUpdate: Record<string, unknown> = {
      nombre: d.nombreCompleto,
      email: d.email,
      telefono: d.telefono ?? null,
      avatarUrl: nuevaFotoUrl,
      activo: d.activo,
      updatedAt: ahora,
    };

    if (d.password && d.password.trim().length >= 8) {
      datosUsuarioUpdate.passwordHash = await bcrypt.hash(d.password, 12);
      datosUsuarioUpdate.tokenVersion = usuarioAntes.tokenVersion + 1;
    }

    const [usuarioDespues] = await db
      .update(usuarios)
      .set(datosUsuarioUpdate)
      .where(eq(usuarios.id, usuarioId))
      .returning();

    const docNorm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);
    let fichaDespues;
    if (fichaAntes) {
      const [actualizada] = await db
        .update(perfilesJurado)
        .set({
          nombreCompleto: d.nombreCompleto,
          tipoDocumento: docNorm.tipoDocumento,
          documento: docNorm.documento,
          cargo: d.cargo,
          especialidad: d.especialidad ?? null,
          certificacion: d.certificacion ?? null,
          experienciaAnos: d.experienciaAnos ?? null,
          pais: d.pais || "VE",
          ciudad: d.ciudad ?? null,
          biografia: d.biografia ?? null,
          telefono: d.telefono ?? null,
          fotoUrl: nuevaFotoUrl,
          fotoKey: nuevaFotoKey,
          publico: d.publico,
          disponible: d.disponible,
          deletedAt: null,
          updatedAt: ahora,
        })
        .where(eq(perfilesJurado.id, fichaAntes.id))
        .returning();
      fichaDespues = actualizada;
    } else {
      const [creada] = await db
        .insert(perfilesJurado)
        .values({
          usuarioId,
          nombreCompleto: d.nombreCompleto,
          tipoDocumento: docNorm.tipoDocumento,
          documento: docNorm.documento,
          cargo: d.cargo,
          especialidad: d.especialidad ?? null,
          certificacion: d.certificacion ?? null,
          experienciaAnos: d.experienciaAnos ?? null,
          pais: d.pais || "VE",
          ciudad: d.ciudad ?? null,
          biografia: d.biografia ?? null,
          telefono: d.telefono ?? null,
          fotoUrl: nuevaFotoUrl,
          fotoKey: nuevaFotoKey,
          publico: d.publico,
          disponible: d.disponible,
          createdAt: ahora,
          updatedAt: ahora,
        })
        .returning();
      fichaDespues = creada;
    }

    await auditarAccionPanel({
      usuario: admin,
      clienteId: null,
      accion: "EDITAR_JURADO_ADMIN",
      entidad: "perfiles_jurado",
      entidadId: fichaDespues.id,
      datosAntes: { usuario: usuarioAntes, perfilJurado: fichaAntes ?? null },
      datosDespues: { usuario: usuarioDespues, perfilJurado: fichaDespues },
      motivo: d.motivo || "Edición de ficha de jurado desde Super Admin",
    });

    notificarCambioJurados("JURADO_ACTUALIZADO", { usuarioId });
    revalidarTodoJurados();

    return {
      ok: true,
      mensaje: `Ficha de "${fichaDespues.nombreCompleto}" actualizada.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo actualizar el jurado.");
  }
}

/**
 * Archiva o restaura un jurado y su ficha pública dejando registro auditable.
 */
export async function eliminarORestaurarJuradoAdminAction(
  usuarioId: string,
  operacion: "ELIMINAR" | "RESTAURAR",
  motivo?: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antesUsuario = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });
    if (!antesUsuario) {
      return { ok: false, error: "Jurado no encontrado." };
    }
    const antesFicha = await db.query.perfilesJurado.findFirst({
      where: eq(perfilesJurado.usuarioId, usuarioId),
    });

    const ahora = new Date().toISOString();
    const eliminado = operacion === "ELIMINAR";

    const [despuesUsuario] = await db
      .update(usuarios)
      .set({
        deletedAt: eliminado ? ahora : null,
        activo: !eliminado,
        tokenVersion: antesUsuario.tokenVersion + 1,
        updatedAt: ahora,
      })
      .where(eq(usuarios.id, usuarioId))
      .returning();

    let despuesFicha = null;
    if (antesFicha) {
      const [fUpd] = await db
        .update(perfilesJurado)
        .set({
          deletedAt: eliminado ? ahora : null,
          disponible: !eliminado,
          updatedAt: ahora,
        })
        .where(eq(perfilesJurado.id, antesFicha.id))
        .returning();
      despuesFicha = fUpd;
    }

    await auditarAccionPanel({
      usuario: admin,
      clienteId: null,
      accion: eliminado ? "ELIMINAR_JURADO_ADMIN" : "RESTAURAR_JURADO_ADMIN",
      entidad: "perfiles_jurado",
      entidadId: antesFicha?.id ?? usuarioId,
      datosAntes: { usuario: antesUsuario, perfilJurado: antesFicha ?? null },
      datosDespues: { usuario: despuesUsuario, perfilJurado: despuesFicha },
      motivo:
        motivo ||
        (eliminado
          ? "Baja lógica de jurado por Super Admin"
          : "Restauración de jurado por Super Admin"),
    });

    notificarCambioJurados(
      eliminado ? "JURADO_ELIMINADO" : "JURADO_ACTUALIZADO",
      { usuarioId }
    );
    revalidarTodoJurados();

    return {
      ok: true,
      mensaje: eliminado ? "Jurado archivado." : "Jurado restaurado.",
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo cambiar el estado del jurado."
    );
  }
}

/**
 * Elimina de forma permanente un jurado, su fotografía en R2, su ficha pública y su cuenta de usuario,
 * conservando respaldo íntegro en auditoría.
 */
export async function eliminarDefinitivamenteJuradoAdminAction(
  usuarioId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antesUsuario = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });
    const fichaAntes = await db.query.perfilesJurado.findFirst({
      where: eq(perfilesJurado.usuarioId, usuarioId),
    });

    if (!antesUsuario) {
      return { ok: false, error: "Jurado no encontrado." };
    }

    await ServicioEliminacionAdmin.eliminarUsuarioDefinitivamente(
      usuarioId,
      admin.id
    );

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antesUsuario.clienteId,
      accion: "ELIMINAR_DEFINITIVO_JURADO_ADMIN",
      entidad: "perfiles_jurado",
      entidadId: usuarioId,
      datosAntes: {
        usuario: {
          id: antesUsuario.id,
          nombre: antesUsuario.nombre,
          email: antesUsuario.email,
          rol: antesUsuario.rol,
        },
        perfil: fichaAntes ?? null,
      },
      datosDespues: null,
      motivo: `Eliminación definitiva de jurado: ${fichaAntes?.nombreCompleto ?? antesUsuario.nombre}`,
    });

    notificarCambioJurados("JURADO_ELIMINADO", { usuarioId });
    revalidarTodoJurados();

    return {
      ok: true,
      mensaje: `Jurado "${fichaAntes?.nombreCompleto ?? antesUsuario.nombre}" eliminado definitivamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo eliminar definitivamente al jurado."
    );
  }
}

/**
 * Incluye o retira un jurado en un campeonato específico desde SUPER_ADMIN.
 */
export async function asignarEventoAJuradoAdminAction(entrada: {
  usuarioId: string;
  eventoId: string;
  incluir: boolean;
  rolEnEvento?: "HEAD_JUDGE" | "JUEZ_PANEL" | "JUEZ_PRIORIDAD" | "JUEZ";
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const ev = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!ev) return { ok: false, error: "Evento no encontrado." };

    const existente = await db.query.eventoJurados.findFirst({
      where: and(
        eq(eventoJurados.eventoId, ev.id),
        eq(eventoJurados.usuarioId, entrada.usuarioId)
      ),
    });

    const ahora = new Date().toISOString();
    if (entrada.incluir) {
      if (existente) {
        await db
          .update(eventoJurados)
          .set({
            activo: true,
            rolEnEvento: entrada.rolEnEvento ?? existente.rolEnEvento,
            updatedAt: ahora,
          })
          .where(eq(eventoJurados.id, existente.id));
      } else {
        await db.insert(eventoJurados).values({
          eventoId: ev.id,
          usuarioId: entrada.usuarioId,
          rolEnEvento: entrada.rolEnEvento ?? "JUEZ_PANEL",
          asignadoPor: admin.id,
          activo: true,
          createdAt: ahora,
          updatedAt: ahora,
        });
      }
    } else if (existente) {
      await db
        .delete(eventoJurados)
        .where(eq(eventoJurados.id, existente.id));
    }

    await auditarAccionPanel({
      usuario: admin,
      clienteId: ev.clienteId,
      accion: entrada.incluir
        ? "INCLUIR_JURADO_EVENTO_ADMIN"
        : "EXCLUIR_JURADO_EVENTO_ADMIN",
      entidad: "evento_jurados",
      entidadId: ev.id,
      datosAntes: existente ?? null,
      datosDespues: {
        eventoId: ev.id,
        usuarioId: entrada.usuarioId,
        incluir: entrada.incluir,
      },
      motivo: "Gestión de asignación de jurado a campeonato por Super Admin",
    });

    notificarCambioJurados("ASIGNACION_EVENTO", {
      usuarioId: entrada.usuarioId,
      eventoId: ev.id,
    });
    await notificarCambioEventoVivo(ev.id, "JURADO_EVENTO_ACTUALIZADO", {
      usuarioId: entrada.usuarioId,
    });

    revalidatePath(`/${ev.slug}`);
    revalidatePath(`/jurado/${ev.slug}`);
    revalidarTodoJurados();

    return {
      ok: true,
      mensaje: entrada.incluir
        ? `Jurado incluido en "${ev.nombre}".`
        : `Jurado retirado de "${ev.nombre}".`,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo actualizar la asignación del evento."
    );
  }
}

/**
 * Permite ÚNICAMENTE a SUPER_ADMIN aprobar o rechazar una solicitud enviada por
 * un Surfista para escalar y quedar habilitado también como Juez Oficial.
 */
export async function responderSolicitudJuezSuperAdminAction(entrada: {
  solicitudId: string;
  decision: "APROBAR" | "RECHAZAR";
  respuestaAdmin?: string;
  cargoAsignado?: string;
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const solicitud = await db.query.solicitudesRolJuez.findFirst({
      where: eq(solicitudesRolJuez.id, entrada.solicitudId),
    });
    if (!solicitud) {
      return { ok: false, error: "Solicitud no encontrada." };
    }
    if (solicitud.estado !== "PENDIENTE") {
      return {
        ok: false,
        error: `Esta solicitud ya fue atendida (${solicitud.estado}).`,
      };
    }

    const ahora = new Date().toISOString();
    const respuesta = entrada.respuestaAdmin?.trim() || null;

    if (entrada.decision === "RECHAZAR") {
      if (!respuesta || respuesta.length < 4) {
        return {
          ok: false,
          error: "Indica un motivo de al menos 4 caracteres para rechazar la solicitud.",
        };
      }

      const [despues] = await db
        .update(solicitudesRolJuez)
        .set({
          estado: "RECHAZADA",
          respuestaAdmin: respuesta,
          revisadoPorId: admin.id,
          revisadoAt: ahora,
          updatedAt: ahora,
        })
        .where(eq(solicitudesRolJuez.id, solicitud.id))
        .returning();

      await auditarAccionPanel({
        usuario: admin,
        accion: "RECHAZAR_ASCENSO_JUEZ",
        entidad: "solicitudes_rol_juez",
        entidadId: solicitud.id,
        datosAntes: solicitud,
        datosDespues: despues,
        motivo: respuesta,
      });

      revalidatePath("/panel/super-admin");
      revalidatePath("/panel/super-admin/jurados");
      revalidatePath("/panel/surfista");
      revalidatePath("/panel/super-admin/auditoria");
      return {
        ok: true,
        mensaje: "Solicitud rechazada correctamente.",
      };
    }

    const usuario = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, solicitud.usuarioId),
    });
    if (!usuario || usuario.deletedAt) {
      return { ok: false, error: "Usuario solicitante no encontrado o archivado." };
    }

    const surfista = await db.query.surfistas.findFirst({
      where: eq(surfistas.usuarioId, usuario.id),
    });

    await db
      .update(usuarios)
      .set({
        rol: "JUEZ",
        activo: true,
        tokenVersion: usuario.tokenVersion + 1,
        updatedAt: ahora,
      })
      .where(eq(usuarios.id, usuario.id));

    const cargoFinal = aMayusculas(
      entrada.cargoAsignado?.trim() || solicitud.cargoSolicitado || "JUEZ DE PANEL"
    );
    const nombreCompleto = surfista
      ? aMayusculas(`${surfista.nombre} ${surfista.apellido}`)
      : aMayusculas(usuario.nombre);
    const tipoDoc = surfista?.tipoDocumento ?? "V";
    const docFinal =
      surfista?.documento ?? `V-${usuario.id.replace(/\D/g, "").slice(0, 8) || "999999"}`;

    const fichaExistente = await db.query.perfilesJurado.findFirst({
      where: eq(perfilesJurado.usuarioId, usuario.id),
    });

    if (fichaExistente) {
      await db
        .update(perfilesJurado)
        .set({
          cargo: cargoFinal,
          especialidad: solicitud.especialidad ?? fichaExistente.especialidad,
          certificacion: solicitud.certificacion ?? fichaExistente.certificacion,
          experienciaAnos: solicitud.experienciaAnos ?? fichaExistente.experienciaAnos,
          publico: true,
          disponible: true,
          deletedAt: null,
          updatedAt: ahora,
        })
        .where(eq(perfilesJurado.id, fichaExistente.id));
    } else {
      await db.insert(perfilesJurado).values({
        usuarioId: usuario.id,
        nombreCompleto,
        tipoDocumento: tipoDoc,
        documento: docFinal,
        cargo: cargoFinal,
        especialidad: solicitud.especialidad,
        certificacion: solicitud.certificacion,
        experienciaAnos: solicitud.experienciaAnos,
        pais: surfista?.procedenciaPais ?? "VE",
        ciudad: surfista?.procedenciaCiudad ?? null,
        biografia: surfista?.biografia ?? null,
        telefono: surfista?.telefono ?? usuario.telefono ?? null,
        fotoUrl: surfista?.fotoUrl ?? usuario.avatarUrl ?? null,
        fotoKey: surfista?.fotoKey ?? null,
        publico: true,
        disponible: true,
        createdAt: ahora,
        updatedAt: ahora,
      });
    }

    const [solAprobada] = await db
      .update(solicitudesRolJuez)
      .set({
        estado: "APROBADA",
        respuestaAdmin: respuesta || "Habilitado como Juez Oficial por el Super Administrador.",
        revisadoPorId: admin.id,
        revisadoAt: ahora,
        updatedAt: ahora,
      })
      .where(eq(solicitudesRolJuez.id, solicitud.id))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      accion: "APROBAR_ASCENSO_JUEZ",
      entidad: "solicitudes_rol_juez",
      entidadId: solicitud.id,
      datosAntes: { rolAnterior: usuario.rol, solicitud },
      datosDespues: { rolNuevo: "JUEZ", solicitud: solAprobada },
      motivo: `Aprobación de ascenso a Juez Oficial para ${nombreCompleto}`,
    });

    notificarCambioJurados("NUEVO_JUEZ_REGISTRADO", {
      usuarioId: usuario.id,
    });

    revalidatePath("/panel");
    revalidatePath("/panel/surfista");
    revalidatePath("/panel/juez");
    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/jurados");
    revalidatePath("/panel/super-admin/surfistas");
    revalidatePath("/panel/super-admin/perfiles");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/jurado");

    return {
      ok: true,
      mensaje: `${nombreCompleto} ha sido habilitado como Juez Oficial (conservando su ficha de Surfista sin juzgar heats propios).`,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo procesar la solicitud de ascenso a juez."
    );
  }
}
