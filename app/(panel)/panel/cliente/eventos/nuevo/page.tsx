import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { categorias, disciplinas, playas } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { listarJuradosParaSelector } from "@/lib/queries/jurados";
import { buscarSurfistasGlobalesParaSeleccion } from "@/lib/queries/surfistas";
import { esSuscripcionVigente } from "@/lib/utils";
import { resolverClienteParaPanel } from "@/app/(panel)/panel/_lib/tenant-server";
import { ClienteEventoNuevoClient } from "@/components/panel/ClienteEventoNuevoClient";

export const dynamic = "force-dynamic";

/**
 * Página de creación integral de campeonato para ADMIN_CLIENTE y SUPER_ADMIN.
 */
export default async function ClienteEventoNuevoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const sp = await searchParams;
  const clienteIdParam =
    typeof sp.clienteId === "string" ? sp.clienteId : undefined;

  const cliente = await resolverClienteParaPanel(user, clienteIdParam);
  const [
    playasCliente,
    categoriasCliente,
    disciplinasLista,
    surfistasCliente,
    juradosIniciales,
  ] = await Promise.all([
    db
      .select({ id: playas.id, nombre: playas.nombre })
      .from(playas)
      .where(and(eq(playas.clienteId, cliente.id), isNull(playas.deletedAt)))
      .orderBy(asc(playas.nombre)),
    db.query.categorias.findMany({
      where: eq(categorias.clienteId, cliente.id),
      with: { disciplina: true },
      orderBy: [asc(categorias.nombre)],
    }),
    db.select().from(disciplinas).orderBy(asc(disciplinas.codigo)),
    buscarSurfistasGlobalesParaSeleccion("", 80),
    listarJuradosParaSelector(),
  ]);

  const suscripcionVigente = esSuscripcionVigente(
    cliente.estadoSuscripcion,
    cliente.suscripcionFinAt
  );
  const puedeGestionarEventos =
    user.rol === "SUPER_ADMIN" || (!cliente.esDemo && suscripcionVigente);

  return (
    <ClienteEventoNuevoClient
      clienteId={cliente.id}
      puedeGestionarEventos={puedeGestionarEventos}
      playasIniciales={playasCliente}
      categoriasIniciales={categoriasCliente.map((c) => ({
        id: c.id,
        codigo: c.codigo,
        nombre: c.nombre,
        disciplinaCodigo: c.disciplina.codigo,
      }))}
      disciplinas={disciplinasLista}
      surfistasIniciales={surfistasCliente.map((s) => ({
        id: s.id,
        nombreCompleto: s.documento
          ? `${s.nombreCompleto} (${s.documento})`
          : s.nombreCompleto,
      }))}
      juradosIniciales={juradosIniciales}
    />
  );
}
