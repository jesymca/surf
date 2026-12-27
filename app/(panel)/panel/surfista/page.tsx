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
 */
export default async function SurfistaPanelPage() {
  const user = await requireRol("SURFISTA", "SUPER_ADMIN");

  const [perfil, campeonatosIniciales] = await Promise.all([
    obtenerPerfilSurfistaPorUsuario(user.id),
    buscarCatalogoCampeonatos("", 25),
  ]);

  return (
    <SurfistaPerfilPanelClient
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
