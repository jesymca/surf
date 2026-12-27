import { asc, desc, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  catalogoCampeonatos,
  clientes,
  surfistaParticipaciones,
  surfistas,
} from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { aMayusculas, aMayusculasNullable } from "@/lib/surf/documentos";
import { SuperAdminSurfistasClient } from "@/components/panel/SuperAdminSurfistasClient";

export const dynamic = "force-dynamic";

/**
 * Consola integral de administración de Surfistas y Catálogo Compartido de Campeonatos
 * para `SUPER_ADMIN` (100% auditable, sin exponer terminología técnica interna en UI).
 */
export default async function SuperAdminSurfistasPage() {
  await requireRol("SUPER_ADMIN");

  const [surfistasDb, clientesDb, catalogoDb, participacionesDb] =
    await Promise.all([
      db.query.surfistas.findMany({
        orderBy: [asc(surfistas.apellido), asc(surfistas.nombre)],
        with: {
          cliente: { columns: { id: true, nombre: true, esDemo: true } },
          participaciones: {
            orderBy: [
              desc(surfistaParticipaciones.anio),
              asc(surfistaParticipaciones.nombreCampeonato),
            ],
          },
        },
      }),
      db
        .select({ id: clientes.id, nombre: clientes.nombre })
        .from(clientes)
        .where(isNull(clientes.deletedAt))
        .orderBy(asc(clientes.nombre)),
      db
        .select()
        .from(catalogoCampeonatos)
        .orderBy(desc(catalogoCampeonatos.anio), asc(catalogoCampeonatos.nombre)),
      db.select().from(surfistaParticipaciones),
    ]);

  const conteos = new Map<string, number>();
  for (const p of participacionesDb) {
    conteos.set(
      p.catalogoCampeonatoId,
      (conteos.get(p.catalogoCampeonatoId) ?? 0) + 1
    );
  }

  return (
    <SuperAdminSurfistasClient
      surfistas={surfistasDb.map((s) => ({
        id: s.id,
        clienteId: s.clienteId,
        organizacionNombre: s.cliente
          ? aMayusculas(s.cliente.nombre)
          : "PERFIL INDEPENDIENTE",
        nombre: aMayusculas(s.nombre),
        apellido: aMayusculas(s.apellido),
        fechaNacimiento: s.fechaNacimiento,
        genero: s.genero,
        tipoDocumento: s.tipoDocumento ?? "V",
        documento: aMayusculasNullable(s.documento),
        nacionalidad: aMayusculasNullable(s.nacionalidad),
        procedenciaPais: aMayusculasNullable(s.procedenciaPais),
        procedenciaEstado: aMayusculasNullable(s.procedenciaEstado),
        procedenciaCiudad: aMayusculasNullable(s.procedenciaCiudad),
        postura: s.postura ?? "REGULAR",
        disciplinaPrincipal: aMayusculasNullable(s.disciplinaPrincipal),
        categoriaHabitual: aMayusculasNullable(s.categoriaHabitual),
        fotoUrl: s.fotoUrl,
        fotoKey: s.fotoKey,
        biografia: s.biografia,
        ranking: s.ranking,
        email: s.email,
        telefono: s.telefono,
        publico: s.publico,
        activo: s.activo,
        deletedAt: s.deletedAt,
        participaciones: s.participaciones.map((p) => ({
          id: p.id,
          catalogoCampeonatoId: p.catalogoCampeonatoId,
          nombreCampeonato: aMayusculas(p.nombreCampeonato),
          anio: p.anio,
          lugar: aMayusculasNullable(p.lugar),
          categoria: aMayusculasNullable(p.categoria),
          disciplina: aMayusculasNullable(p.disciplina),
          resultado: aMayusculasNullable(p.resultado),
          eventoOficialId: p.eventoOficialId,
        })),
      }))}
      clientes={clientesDb}
      catalogo={catalogoDb.map((c) => ({
        id: c.id,
        nombre: aMayusculas(c.nombre),
        anio: c.anio,
        lugar: aMayusculasNullable(c.lugar),
        pais: aMayusculasNullable(c.pais),
        totalAtletas: conteos.get(c.id) ?? 0,
      }))}
    />
  );
}
