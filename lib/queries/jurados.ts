import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  eventoJurados,
  eventos,
  heatSurfistas,
  heats,
  olas,
  perfilesJurado,
  usuarios,
} from "@/db/schema";
import { obtenerHeatsEnConflictoUsuario } from "@/lib/services/ServicioPuntuacionVivo";

export interface JuradoPublicoDTO {
  id: string;
  usuarioId: string;
  nombreCompleto: string;
  cargo: string;
  especialidad: string | null;
  certificacion: string | null;
  experienciaAnos: number | null;
  pais: string;
  ciudad: string | null;
  biografia: string | null;
  fotoUrl: string | null;
  disponible: boolean;
  eventosPublicos: Array<{
    eventoId: string;
    slug: string;
    nombre: string;
    rolEnEvento: string;
    estado: string;
  }>;
}

export interface JuradoSelectorDTO {
  id: string;
  usuarioId: string;
  nombreCompleto: string;
  tipoDocumento: "V" | "E" | "PASAPORTE";
  documento: string | null;
  cargo: string;
  especialidad: string | null;
  certificacion: string | null;
  experienciaAnos: number | null;
  pais: string;
  ciudad: string | null;
  fotoUrl: string | null;
  disponible: boolean;
  publico: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JuradoAsignadoEventoDTO {
  asignacionId: string;
  usuarioId: string;
  rolEnEvento: "HEAD_JUDGE" | "JUEZ_PANEL" | "JUEZ_PRIORIDAD" | "JUEZ";
  activo: boolean;
  nombreCompleto: string;
  cargo: string;
  especialidad: string | null;
  certificacion: string | null;
  pais: string;
  fotoUrl: string | null;
}

/**
 * Consulta pública de todos los jurados acreditados con ficha pública visible en `/jurado`.
 * Excluye datos privados como correo o teléfono.
 */
export async function listarJuradosPublicos(): Promise<JuradoPublicoDTO[]> {
  const filas = await db.query.perfilesJurado.findMany({
    where: and(
      eq(perfilesJurado.publico, true),
      isNull(perfilesJurado.deletedAt)
    ),
    orderBy: [desc(perfilesJurado.updatedAt), asc(perfilesJurado.nombreCompleto)],
    with: {
      usuario: {
        columns: {
          id: true,
          activo: true,
          deletedAt: true,
          avatarUrl: true,
        },
        with: {
          eventosComoJurado: {
            where: eq(eventoJurados.activo, true),
            with: {
              evento: {
                columns: {
                  id: true,
                  slug: true,
                  nombre: true,
                  publico: true,
                  soloDemo: true,
                  estado: true,
                  deletedAt: true,
                },
              },
            },
          },
        },
      },
    },
  });

  return filas
    .filter(
      (f) => f.usuario && f.usuario.activo && !f.usuario.deletedAt
    )
    .map((f) => ({
      id: f.id,
      usuarioId: f.usuarioId,
      nombreCompleto: f.nombreCompleto,
      cargo: f.cargo,
      especialidad: f.especialidad,
      certificacion: f.certificacion,
      experienciaAnos: f.experienciaAnos,
      pais: f.pais,
      ciudad: f.ciudad,
      biografia: f.biografia,
      fotoUrl: f.fotoUrl || f.usuario.avatarUrl || null,
      disponible: f.disponible,
      eventosPublicos: f.usuario.eventosComoJurado
        .filter(
          (ej) =>
            ej.evento &&
            ej.evento.publico &&
            !ej.evento.soloDemo &&
            !ej.evento.deletedAt
        )
        .map((ej) => ({
          eventoId: ej.evento.id,
          slug: ej.evento.slug,
          nombre: ej.evento.nombre,
          rolEnEvento: ej.rolEnEvento,
          estado: ej.evento.estado,
        })),
    }));
}

/**
 * Lista todos los jurados disponibles en la plataforma para el selector en tiempo real
 * de creadores de campeonatos y organizadores.
 */
export async function listarJuradosParaSelector(): Promise<JuradoSelectorDTO[]> {
  const usuariosJueces = await db.query.usuarios.findMany({
    where: and(
      eq(usuarios.rol, "JUEZ"),
      eq(usuarios.activo, true),
      isNull(usuarios.deletedAt)
    ),
    orderBy: [desc(usuarios.createdAt), asc(usuarios.nombre)],
    with: {
      perfilJurado: true,
    },
  });

  return usuariosJueces
    .filter((u) => !u.perfilJurado?.deletedAt)
    .map((u) => ({
      id: u.perfilJurado?.id ?? u.id,
      usuarioId: u.id,
      nombreCompleto: u.perfilJurado?.nombreCompleto ?? u.nombre.toUpperCase(),
      tipoDocumento: u.perfilJurado?.tipoDocumento ?? "V",
      documento: u.perfilJurado?.documento ?? null,
      cargo: u.perfilJurado?.cargo ?? "JUEZ DE COMPETICIÓN",
      especialidad: u.perfilJurado?.especialidad ?? null,
      certificacion: u.perfilJurado?.certificacion ?? null,
      experienciaAnos: u.perfilJurado?.experienciaAnos ?? null,
      pais: u.perfilJurado?.pais ?? "VE",
      ciudad: u.perfilJurado?.ciudad ?? null,
      fotoUrl: u.perfilJurado?.fotoUrl ?? u.avatarUrl ?? null,
      disponible: u.perfilJurado?.disponible ?? true,
      publico: u.perfilJurado?.publico ?? true,
      createdAt: u.createdAt,
      updatedAt: u.perfilJurado?.updatedAt ?? u.updatedAt,
    }));
}

/**
 * Consulta liviana de marca de cambio para streams SSE multi-instancia de jurados.
 */
export async function obtenerHuellaCambioJurados(): Promise<string> {
  const [resUsuarios, resPerfiles, resAsignaciones] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)`,
        maxUpd: sql<string>`coalesce(max(${usuarios.updatedAt}), '')`,
      })
      .from(usuarios)
      .where(and(eq(usuarios.rol, "JUEZ"), isNull(usuarios.deletedAt))),
    db
      .select({
        total: sql<number>`count(*)`,
        maxUpd: sql<string>`coalesce(max(${perfilesJurado.updatedAt}), '')`,
      })
      .from(perfilesJurado)
      .where(isNull(perfilesJurado.deletedAt)),
    db
      .select({
        total: sql<number>`count(*)`,
        maxUpd: sql<string>`coalesce(max(${eventoJurados.updatedAt}), '')`,
      })
      .from(eventoJurados),
  ]);

  const u = resUsuarios[0];
  const p = resPerfiles[0];
  const a = resAsignaciones[0];
  return `${u?.total ?? 0}:${u?.maxUpd ?? ""}|${p?.total ?? 0}:${p?.maxUpd ?? ""}|${a?.total ?? 0}:${a?.maxUpd ?? ""}`;
}

/**
 * Lista los jurados asignados activamente a un campeonato con sus datos de ficha pública.
 */
export async function listarJuradosEvento(
  eventoId: string
): Promise<JuradoAsignadoEventoDTO[]> {
  const filas = await db.query.eventoJurados.findMany({
    where: and(
      eq(eventoJurados.eventoId, eventoId),
      eq(eventoJurados.activo, true)
    ),
    orderBy: [asc(eventoJurados.createdAt)],
    with: {
      usuario: {
        columns: {
          id: true,
          nombre: true,
          avatarUrl: true,
          activo: true,
          deletedAt: true,
        },
        with: {
          perfilJurado: true,
        },
      },
    },
  });

  return filas
    .filter((f) => f.usuario && f.usuario.activo && !f.usuario.deletedAt)
    .map((f) => ({
      asignacionId: f.id,
      usuarioId: f.usuarioId,
      rolEnEvento: f.rolEnEvento,
      activo: f.activo,
      nombreCompleto: f.usuario.perfilJurado?.nombreCompleto ?? f.usuario.nombre,
      cargo: f.usuario.perfilJurado?.cargo ?? "Juez de Competición",
      especialidad: f.usuario.perfilJurado?.especialidad ?? null,
      certificacion: f.usuario.perfilJurado?.certificacion ?? null,
      pais: f.usuario.perfilJurado?.pais ?? "VE",
      fotoUrl:
        f.usuario.perfilJurado?.fotoUrl ?? f.usuario.avatarUrl ?? null,
    }));
}

/**
 * Obtiene el estado completo del portal/API de jurado para un campeonato específico (`eventoSlug` o ID).
 */
export async function obtenerContextoJuradoEvento(
  eventoSlugOId: string,
  usuario?: { id: string; rol: string; clienteId: string | null } | null
) {
  const eventoExacto = await db.query.eventos.findFirst({
    where: and(
      isNull(eventos.deletedAt),
      sql`(${eventos.id} = ${eventoSlugOId} OR ${eventos.slug} = ${eventoSlugOId})`
    ),
    with: {
      playa: true,
      cliente: {
        columns: { id: true, nombre: true, esDemo: true, estadoSuscripcion: true },
      },
      eventosCategorias: {
        with: {
          categoria: { with: { disciplina: true } },
          heats: {
            orderBy: [asc(heats.ronda), asc(heats.numero)],
            with: {
              surfistas: {
                orderBy: [asc(heatSurfistas.posicionSalida)],
                with: {
                  olas: { orderBy: [asc(olas.numero)] },
                  inscripcion: {
                    with: {
                      surfista: {
                        columns: { id: true, nombre: true, apellido: true },
                        with: { club: { columns: { abreviatura: true, nombre: true } } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!eventoExacto || eventoExacto.soloDemo) {
    return null;
  }

  let perfilJurado = null;
  let asignacion = null;
  let autorizadoParaPuntuar = false;
  let heatsConflicto = new Set<string>();

  if (usuario) {
    [perfilJurado, asignacion, heatsConflicto] = await Promise.all([
      db.query.perfilesJurado.findFirst({
        where: and(
          eq(perfilesJurado.usuarioId, usuario.id),
          isNull(perfilesJurado.deletedAt)
        ),
      }),
      db.query.eventoJurados.findFirst({
        where: and(
          eq(eventoJurados.eventoId, eventoExacto.id),
          eq(eventoJurados.usuarioId, usuario.id),
          eq(eventoJurados.activo, true)
        ),
      }),
      obtenerHeatsEnConflictoUsuario(usuario.id),
    ]);

    const esAdminOOrganizador =
      usuario.rol === "SUPER_ADMIN" ||
      (Boolean(usuario.clienteId) &&
        usuario.clienteId === eventoExacto.clienteId &&
        ["ADMIN_CLIENTE", "ORGANIZADOR", "JUEZ"].includes(usuario.rol));

    autorizadoParaPuntuar = Boolean(asignacion) || esAdminOOrganizador;
  }

  const heatsPlano = autorizadoParaPuntuar
    ? eventoExacto.eventosCategorias.flatMap((ec) =>
        ec.heats.map((h) => ({
          id: h.id,
          nombre: h.nombre,
          ronda: h.ronda,
          numero: h.numero,
          estado: h.estado,
          duracionMin: h.duracionMin ?? eventoExacto.duracionHeatMin,
          horaInicio: h.horaInicio,
          horaFin: h.horaFin,
          categoriaNombre: ec.categoria.nombre,
          disciplinaCodigo: ec.categoria.disciplina.codigo,
          enConflictoPropiaParticipacion: heatsConflicto.has(h.id),
          surfistas: h.surfistas.map((hs) => ({
            heatSurfistaId: hs.id,
            inscripcionId: hs.inscripcionId,
            nombreCompleto: `${hs.inscripcion.surfista.nombre} ${hs.inscripcion.surfista.apellido}`,
            dorsal: hs.inscripcion.dorsal,
            clubAbreviatura:
              hs.inscripcion.surfista.club?.abreviatura ??
              hs.inscripcion.surfista.club?.nombre ??
              null,
            color: hs.color,
            posicionSalida: hs.posicionSalida,
            lugarFinal: hs.lugarFinal,
            totalPuntaje: hs.totalPuntaje,
            avanzo: hs.avanzo,
            olas: hs.olas.map((o) => ({
              id: o.id,
              numero: o.numero,
              puntaje: o.puntaje,
              prioridad: Boolean(o.prioridad),
              interferencia: Boolean(o.interferencia),
              contabiliza: o.contabiliza,
              comentario: o.comentario,
            })),
          })),
        }))
      )
    : [];

  return {
    evento: {
      id: eventoExacto.id,
      slug: eventoExacto.slug,
      nombre: eventoExacto.nombre,
      estado: eventoExacto.estado,
      fechaInicio: eventoExacto.fechaInicio,
      fechaFin: eventoExacto.fechaFin,
      flyerUrl: eventoExacto.flyerUrl,
      escalaMaxima: eventoExacto.escalaMaxima,
      mejoresOlas: eventoExacto.mejoresOlas,
      avanzanPorHeat: eventoExacto.avanzanPorHeat,
      liveVersion: eventoExacto.liveVersion,
      playaNombre: eventoExacto.playa?.nombre ?? null,
      organizacionNombre: eventoExacto.cliente.nombre,
    },
    perfilJurado: perfilJurado
      ? {
          id: perfilJurado.id,
          nombreCompleto: perfilJurado.nombreCompleto,
          tipoDocumento: perfilJurado.tipoDocumento,
          documento: perfilJurado.documento,
          cargo: perfilJurado.cargo,
          especialidad: perfilJurado.especialidad,
          certificacion: perfilJurado.certificacion,
          experienciaAnos: perfilJurado.experienciaAnos,
          pais: perfilJurado.pais,
          ciudad: perfilJurado.ciudad,
          biografia: perfilJurado.biografia,
          telefono: perfilJurado.telefono,
          fotoUrl: perfilJurado.fotoUrl,
          publico: perfilJurado.publico,
          disponible: perfilJurado.disponible,
        }
      : null,
    asignacion: asignacion
      ? {
          id: asignacion.id,
          rolEnEvento: asignacion.rolEnEvento,
          createdAt: asignacion.createdAt,
        }
      : null,
    autorizadoParaPuntuar,
    heats: heatsPlano,
  };
}
