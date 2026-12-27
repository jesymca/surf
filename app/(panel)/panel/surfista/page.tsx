import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { solicitudesRolJuez } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import {
  buscarCatalogoCampeonatos,
  obtenerPerfilSurfistaPorUsuario,
} from "@/lib/queries/surfistas";
import { aMayusculas, aMayusculasNullable } from "@/lib/surf/documentos";
import { SurfistaPerfilPanelClient } from "@/components/panel/SurfistaPerfilPanelClient";

export const dynamic = "force-dynamic";

/**
 * Panel privado dedicado exclusivamente al perfil deportivo de Surfista y sus
 * campeonatos participados (en MAYÚSCULAS y compartidos globalmente).
 * También accesible por cuentas JUEZ que hayan habilitado su perfil de Surfista.
 */
export default async function SurfistaPanelPage() {
  const user = await requireRol("SURFISTA", "JUEZ", "SUPER_ADMIN");

  const [perfil, campeonatosIniciales, ultimaSolicitudJuez] = await Promise.all([
    obtenerPerfilSurfistaPorUsuario(user.id),
    buscarCatalogoCampeonatos("", 25),
    user.rol === "SURFISTA"
      ? db.query.solicitudesRolJuez.findFirst({
          where: eq(solicitudesRolJuez.usuarioId, user.id),
          orderBy: [desc(solicitudesRolJuez.createdAt)],
        })
      : Promise.resolve(null),
  ]);

  if (user.rol === "JUEZ" && !perfil) {
    redirect("/panel/perfil?activarSurfista=1");
  }

  return (
    <SurfistaPerfilPanelClient
      rolUsuario={user.rol}
      solicitudJuezInicial={
        ultimaSolicitudJuez
          ? {
              id: ultimaSolicitudJuez.id,
              estado: ultimaSolicitudJuez.estado,
              cargoDeseado: ultimaSolicitudJuez.cargoSolicitado,
              especialidad: ultimaSolicitudJuez.especialidad,
              certificacion: ultimaSolicitudJuez.certificacion,
              experienciaAnos: ultimaSolicitudJuez.experienciaAnos,
              motivacion: ultimaSolicitudJuez.motivo ?? "",
              respuestaAdmin: ultimaSolicitudJuez.respuestaAdmin,
              createdAt: ultimaSolicitudJuez.createdAt,
              revisadoAt: ultimaSolicitudJuez.revisadoAt,
            }
          : null
      }
      perfilInicial={
        perfil
          ? {
              id: perfil.id,
              nombre: aMayusculas(perfil.nombre),
              apellido: aMayusculas(perfil.apellido),
              fechaNacimiento: perfil.fechaNacimiento,
              genero: perfil.genero,
              tipoDocumento: perfil.tipoDocumento ?? "V",
              documento: aMayusculasNullable(perfil.documento),
              nacionalidad: aMayusculasNullable(perfil.nacionalidad),
              procedenciaPais: aMayusculasNullable(perfil.procedenciaPais),
              procedenciaEstado: aMayusculasNullable(perfil.procedenciaEstado),
              procedenciaCiudad: aMayusculasNullable(perfil.procedenciaCiudad),
              postura: perfil.postura ?? "REGULAR",
              disciplinaPrincipal: aMayusculasNullable(
                perfil.disciplinaPrincipal
              ),
              categoriaHabitual: aMayusculasNullable(perfil.categoriaHabitual),
              telefono: perfil.telefono,
              biografia: perfil.biografia,
              fotoUrl: perfil.fotoUrl,
              publico: perfil.publico,
              participaciones: perfil.participaciones.map((p) => ({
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
            }
          : null
      }
      usuarioNombreFallback={user.name || user.email || "SURFISTA"}
      campeonatosIniciales={campeonatosIniciales}
    />
  );
}
