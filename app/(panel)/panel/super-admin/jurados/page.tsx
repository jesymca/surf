import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { eventos, solicitudesRolJuez, usuarios } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { SuperAdminJuradosClient } from "@/components/panel/SuperAdminJuradosClient";

export const dynamic = "force-dynamic";

/**
 * Consola CRUD global de Jurados y fotografías R2 para SUPER_ADMIN.
 */
export default async function SuperAdminJuradosPage() {
  await requireRol("SUPER_ADMIN");

  const [juecesDb, eventosDb, solicitudesDb] = await Promise.all([
    db.query.usuarios.findMany({
      where: eq(usuarios.rol, "JUEZ"),
      orderBy: [desc(usuarios.createdAt)],
      with: {
        perfilJurado: true,
        eventosComoJurado: {
          where: (ej, ops) => ops.eq(ej.activo, true),
          with: {
            evento: {
              columns: { id: true, nombre: true, slug: true, estado: true },
            },
          },
        },
      },
    }),
    db
      .select({
        id: eventos.id,
        nombre: eventos.nombre,
        slug: eventos.slug,
        estado: eventos.estado,
      })
      .from(eventos)
      .where(and(eq(eventos.soloDemo, false), isNull(eventos.deletedAt)))
      .orderBy(desc(eventos.fechaInicio)),
    db.query.solicitudesRolJuez.findMany({
      orderBy: [desc(solicitudesRolJuez.createdAt)],
      with: {
        usuario: {
          columns: { id: true, nombre: true, email: true, rol: true },
        },
        surfista: {
          columns: {
            id: true,
            nombre: true,
            apellido: true,
            documento: true,
            fotoUrl: true,
          },
        },
      },
    }),
  ]);

  return (
    <SuperAdminJuradosClient
      solicitudesAscenso={solicitudesDb.map((s) => ({
        id: s.id,
        usuarioId: s.usuarioId,
        nombreUsuario: s.surfista
          ? `${s.surfista.nombre} ${s.surfista.apellido}`
          : s.usuario.nombre,
        emailUsuario: s.usuario.email,
        documentoSurfista: s.surfista?.documento ?? null,
        estado: s.estado,
        cargoDeseado: s.cargoSolicitado,
        especialidad: s.especialidad,
        certificacion: s.certificacion,
        experienciaAnos: s.experienciaAnos,
        motivacion: s.motivo ?? "",
        respuestaAdmin: s.respuestaAdmin,
        createdAt: s.createdAt,
        revisadoAt: s.revisadoAt,
      }))}
      jurados={juecesDb.map((u) => ({
        usuarioId: u.id,
        fichaId: u.perfilJurado?.id ?? null,
        nombreCompleto: u.perfilJurado?.nombreCompleto ?? u.nombre.toUpperCase(),
        tipoDocumento: u.perfilJurado?.tipoDocumento ?? "V",
        documento: u.perfilJurado?.documento ?? null,
        email: u.email,
        authProvider: u.authProvider,
        cargo: u.perfilJurado?.cargo ?? "Juez de Competición",
        especialidad: u.perfilJurado?.especialidad ?? null,
        certificacion: u.perfilJurado?.certificacion ?? null,
        experienciaAnos: u.perfilJurado?.experienciaAnos ?? null,
        pais: u.perfilJurado?.pais ?? "VE",
        ciudad: u.perfilJurado?.ciudad ?? null,
        biografia: u.perfilJurado?.biografia ?? null,
        telefono: u.perfilJurado?.telefono ?? u.telefono ?? null,
        fotoUrl: u.perfilJurado?.fotoUrl ?? u.avatarUrl ?? null,
        fotoKey: u.perfilJurado?.fotoKey ?? null,
        publico: u.perfilJurado?.publico ?? true,
        disponible: u.perfilJurado?.disponible ?? true,
        activo: u.activo,
        deletedAt: u.deletedAt,
        createdAt: u.createdAt,
        eventosAsignados: u.eventosComoJurado
          .filter((ej) => Boolean(ej.evento))
          .map((ej) => ({
            eventoId: ej.eventoId,
            eventoNombre: ej.evento.nombre,
            eventoSlug: ej.evento.slug,
            rolEnEvento: ej.rolEnEvento,
          })),
      }))}
      eventosDisponibles={eventosDb}
    />
  );
}
