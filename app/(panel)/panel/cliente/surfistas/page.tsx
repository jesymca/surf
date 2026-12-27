import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { clubes, surfistas } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { resolverClienteParaPanel } from "@/app/(panel)/panel/_lib/tenant-server";
import { ClienteSurfistasClient } from "@/components/panel/ClienteSurfistasClient";

export const dynamic = "force-dynamic";

/**
 * Página CRUD de surfistas + importación CSV de la organización cliente.
 */
export default async function ClienteSurfistasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const sp = await searchParams;
  const clienteIdParam =
    typeof sp.clienteId === "string" ? sp.clienteId : undefined;

  const cliente = await resolverClienteParaPanel(user, clienteIdParam);

  const [listaSurfistas, listaClubes] = await Promise.all([
    db.query.surfistas.findMany({
      where: and(
        eq(surfistas.clienteId, cliente.id),
        isNull(surfistas.deletedAt)
      ),
      with: { club: true },
      orderBy: [asc(surfistas.apellido), asc(surfistas.nombre)],
    }),
    db
      .select({ id: clubes.id, nombre: clubes.nombre })
      .from(clubes)
      .where(and(eq(clubes.clienteId, cliente.id), isNull(clubes.deletedAt)))
      .orderBy(asc(clubes.nombre)),
  ]);

  return (
    <ClienteSurfistasClient
      clienteId={cliente.id}
      clubes={listaClubes}
      surfistas={listaSurfistas.map((s) => ({
        id: s.id,
        nombre: s.nombre,
        apellido: s.apellido,
        fechaNacimiento: s.fechaNacimiento,
        genero: s.genero,
        tipoDocumento: s.tipoDocumento ?? "V",
        nacionalidad: s.nacionalidad,
        procedenciaPais: s.procedenciaPais,
        procedenciaEstado: s.procedenciaEstado,
        procedenciaCiudad: s.procedenciaCiudad,
        postura: s.postura ?? "REGULAR",
        disciplinaPrincipal: s.disciplinaPrincipal,
        clubId: s.clubId,
        clubNombre: s.club?.nombre ?? null,
        ranking: s.ranking,
        email: s.email,
        telefono: s.telefono,
        documento: s.documento,
        publico: s.publico,
        activo: s.activo,
      }))}
    />
  );
}
