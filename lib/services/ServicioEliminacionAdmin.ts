import { eq, inArray, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  catalogoCampeonatos,
  clientes,
  clubes,
  eventos,
  eventosCategorias,
  heats,
  inscripciones,
  olas,
  perfilesJurado,
  progresionNodos,
  series,
  solicitudesRolJuez,
  surfistaParticipaciones,
  surfistas,
  tokens,
  usuarios,
} from "@/db/schema";
import { invalidarPdfs } from "@/lib/pdf/render";
import { ServicioR2 } from "./ServicioR2";

/**
 * Servicio centralizado para eliminación definitiva en cascada segura
 * desde los módulos de administración global (`SUPER_ADMIN`), limpiando
 * objetos de Cloudflare R2 y resolviendo llaves foráneas sin acción automática.
 */
export class ServicioEliminacionAdmin {
  /**
   * Elimina de forma permanente un campeonato, su flyer en R2 y toda su estructura competitiva.
   */
  public static async eliminarEventoDefinitivamente(
    eventoId: string
  ): Promise<void> {
    const evento = await db.query.eventos.findFirst({
      where: eq(eventos.id, eventoId),
    });
    if (!evento) return;

    const cats = await db
      .select({ id: eventosCategorias.id })
      .from(eventosCategorias)
      .where(eq(eventosCategorias.eventoId, eventoId));
    const ecIds = cats.map((c) => c.id);

    if (ecIds.length > 0) {
      await db
        .delete(progresionNodos)
        .where(inArray(progresionNodos.eventoCategoriaId, ecIds));

      await db
        .update(heats)
        .set({ serieId: null, fechaEventoId: null })
        .where(inArray(heats.eventoCategoriaId, ecIds));

      await db
        .delete(heats)
        .where(inArray(heats.eventoCategoriaId, ecIds));

      await db
        .delete(series)
        .where(inArray(series.eventoCategoriaId, ecIds));
    }

    await db
      .update(surfistaParticipaciones)
      .set({ eventoOficialId: null })
      .where(eq(surfistaParticipaciones.eventoOficialId, eventoId));

    await db.delete(inscripciones).where(eq(inscripciones.eventoId, eventoId));

    if (evento.flyerKey) {
      await ServicioR2.eliminarObjetoSeguro(evento.flyerKey);
    }

    await invalidarPdfs(eventoId);
    await db.delete(eventos).where(eq(eventos.id, eventoId));
  }

  /**
   * Elimina de forma permanente un surfista, su foto R2, participaciones e inscripciones.
   */
  public static async eliminarSurfistaDefinitivamente(
    surfistaId: string
  ): Promise<void> {
    const surfista = await db.query.surfistas.findFirst({
      where: eq(surfistas.id, surfistaId),
    });
    if (!surfista) return;

    const inscs = await db
      .select({ id: inscripciones.id })
      .from(inscripciones)
      .where(eq(inscripciones.surfistaId, surfistaId));
    const inscIds = inscs.map((i) => i.id);

    if (inscIds.length > 0) {
      await db
        .update(progresionNodos)
        .set({ inscripcionIdA: null })
        .where(inArray(progresionNodos.inscripcionIdA, inscIds));
      await db
        .update(progresionNodos)
        .set({ inscripcionIdB: null })
        .where(inArray(progresionNodos.inscripcionIdB, inscIds));
      await db
        .update(progresionNodos)
        .set({ inscripcionIdC: null })
        .where(inArray(progresionNodos.inscripcionIdC, inscIds));
      await db
        .update(progresionNodos)
        .set({ inscripcionIdD: null })
        .where(inArray(progresionNodos.inscripcionIdD, inscIds));

      await db.delete(inscripciones).where(inArray(inscripciones.id, inscIds));
    }

    await db
      .delete(surfistaParticipaciones)
      .where(eq(surfistaParticipaciones.surfistaId, surfistaId));
    await db
      .delete(solicitudesRolJuez)
      .where(eq(solicitudesRolJuez.surfistaId, surfistaId));

    if (surfista.fotoKey) {
      await ServicioR2.eliminarObjetoSeguro(surfista.fotoKey);
    }

    await db.delete(surfistas).where(eq(surfistas.id, surfistaId));
  }

  /**
   * Elimina de forma permanente un usuario, su ficha de jurado/foto R2 y desvincula dependencias históricas.
   */
  public static async eliminarUsuarioDefinitivamente(
    usuarioId: string,
    adminEjecutorId: string
  ): Promise<void> {
    if (usuarioId === adminEjecutorId) {
      throw new Error("No puedes eliminar tu propia cuenta en sesión.");
    }

    const fichaJurado = await db.query.perfilesJurado.findFirst({
      where: eq(perfilesJurado.usuarioId, usuarioId),
    });
    if (fichaJurado?.fotoKey) {
      await ServicioR2.eliminarObjetoSeguro(fichaJurado.fotoKey);
    }

    await db
      .update(heats)
      .set({ juezId: null })
      .where(eq(heats.juezId, usuarioId));

    // Conserva las olas históricas puntuadas reasignando el identificador técnico al administrador ejecutor
    await db
      .update(olas)
      .set({ juezId: adminEjecutorId })
      .where(eq(olas.juezId, usuarioId));

    await db
      .update(catalogoCampeonatos)
      .set({ creadoPorUsuarioId: null })
      .where(eq(catalogoCampeonatos.creadoPorUsuarioId, usuarioId));

    await db
      .update(solicitudesRolJuez)
      .set({ revisadoPorId: null })
      .where(eq(solicitudesRolJuez.revisadoPorId, usuarioId));

    // Si tiene ficha de surfista sin organización (independiente), también se elimina limpiamente con su foto R2;
    // si pertenece a una organización, se conserva el atleta histórico desvinculando `usuarioId`.
    const surfistaVinculado = await db.query.surfistas.findFirst({
      where: eq(surfistas.usuarioId, usuarioId),
    });
    if (surfistaVinculado) {
      if (!surfistaVinculado.clienteId) {
        await ServicioEliminacionAdmin.eliminarSurfistaDefinitivamente(
          surfistaVinculado.id
        );
      } else {
        await db
          .update(surfistas)
          .set({ usuarioId: null })
          .where(eq(surfistas.id, surfistaVinculado.id));
      }
    }

    await db.delete(tokens).where(eq(tokens.usuarioId, usuarioId));
    await db
      .delete(solicitudesRolJuez)
      .where(eq(solicitudesRolJuez.usuarioId, usuarioId));
    await db.delete(perfilesJurado).where(eq(perfilesJurado.usuarioId, usuarioId));
    await db.delete(usuarios).where(eq(usuarios.id, usuarioId));
  }

  /**
   * Elimina de forma permanente una organización cliente (federación, club u organizador),
   * sus campeonatos, flyers en R2, clubes, categorías, pagos y cuentas asociadas.
   */
  public static async eliminarClienteDefinitivamente(
    clienteId: string,
    adminEjecutorId: string
  ): Promise<void> {
    const eventosCliente = await db
      .select({ id: eventos.id })
      .from(eventos)
      .where(eq(eventos.clienteId, clienteId));

    for (const ev of eventosCliente) {
      await ServicioEliminacionAdmin.eliminarEventoDefinitivamente(ev.id);
    }

    const clubesCliente = await db
      .select({ id: clubes.id })
      .from(clubes)
      .where(eq(clubes.clienteId, clienteId));
    const clubIds = clubesCliente.map((c) => c.id);
    if (clubIds.length > 0) {
      await db
        .update(surfistas)
        .set({ clubId: null })
        .where(
          or(
            eq(surfistas.clienteId, clienteId),
            inArray(surfistas.clubId, clubIds)
          )
        );
    }

    const surfistasCliente = await db
      .select({ id: surfistas.id, usuarioId: surfistas.usuarioId })
      .from(surfistas)
      .where(eq(surfistas.clienteId, clienteId));

    for (const s of surfistasCliente) {
      await ServicioEliminacionAdmin.eliminarSurfistaDefinitivamente(s.id);
    }

    const usuariosCliente = await db
      .select({ id: usuarios.id, rol: usuarios.rol })
      .from(usuarios)
      .where(eq(usuarios.clienteId, clienteId));

    for (const u of usuariosCliente) {
      if (u.id === adminEjecutorId || u.rol === "SUPER_ADMIN") {
        await db
          .update(usuarios)
          .set({ clienteId: null })
          .where(eq(usuarios.id, u.id));
      } else {
        await ServicioEliminacionAdmin.eliminarUsuarioDefinitivamente(
          u.id,
          adminEjecutorId
        );
      }
    }

    await db.delete(clientes).where(eq(clientes.id, clienteId));
  }
}
