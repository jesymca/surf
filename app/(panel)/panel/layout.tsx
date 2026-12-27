import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { clientes, surfistas } from "@/db/schema";
import { requireAuth } from "@/lib/permissions";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { ServicioTasaBcv } from "@/lib/services/ServicioTasaBcv";
import { PanelShell } from "@/components/panel/PanelShell";
import type {
  ClientePanelDTO,
  ConfiguracionPanelDTO,
  TasaBcvDTO,
  UsuarioPanelDTO,
} from "@/components/panel/tipos";

export const dynamic = "force-dynamic";

/**
 * Layout servidor del grupo privado `/panel/*`.
 * Carga sesión verificada, organización del tenant, configuración global SaaS
 * y tasa BCV inicial para inyectar en el shell del panel.
 */
export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();

  const [configRaw, clienteRaw, tasaBcvInicial, surfistaVinculado] =
    await Promise.all([
      ServicioConfiguracion.obtenerConfiguracion(),
      user.clienteId
        ? db.query.clientes.findFirst({
            where: eq(clientes.id, user.clienteId),
          })
        : Promise.resolve(null),
      ServicioTasaBcv.obtenerTasaActual().catch((): TasaBcvDTO | null => null),
      user.rol === "JUEZ"
        ? db.query.surfistas.findFirst({
            where: and(eq(surfistas.usuarioId, user.id), isNull(surfistas.deletedAt)),
            columns: { id: true },
          })
        : Promise.resolve(null),
    ]);

  const usuarioDto: UsuarioPanelDTO = {
    id: user.id,
    nombre: user.name ?? user.email ?? "Usuario",
    email: user.email ?? "",
    rol: user.rol,
    clienteId: user.clienteId,
    esDemo: Boolean(user.esDemo || user.rol === "DEMO"),
    avatarUrl: user.image ?? null,
  };

  const clienteDto: ClientePanelDTO | null = clienteRaw
    ? {
        id: clienteRaw.id,
        nombre: clienteRaw.nombre,
        slug: clienteRaw.slug,
        tipo: clienteRaw.tipo,
        pais: clienteRaw.pais,
        emailContacto: clienteRaw.emailContacto,
        telefonoContacto: clienteRaw.telefonoContacto,
        temporadaPlan: clienteRaw.temporadaPlan,
        estadoSuscripcion: clienteRaw.estadoSuscripcion,
        esDemo: clienteRaw.esDemo,
        suscripcionInicioAt: clienteRaw.suscripcionInicioAt,
        suscripcionFinAt: clienteRaw.suscripcionFinAt,
        activo: clienteRaw.activo,
      }
    : null;

  const configuracionDto: ConfiguracionPanelDTO = {
    id: configRaw.id,
    nombrePlataforma: configRaw.nombrePlataforma,
    subtituloMarca: configRaw.subtituloMarca,
    precioAnualUsd: Number(configRaw.precioAnualUsd),
    mesesAnual: Number(configRaw.mesesAnual),
    precio3AnosUsd: Number(configRaw.precio3AnosUsd),
    meses3Anos: Number(configRaw.meses3Anos),
    pagoMovilBanco: configRaw.pagoMovilBanco,
    pagoMovilCedulaRif: configRaw.pagoMovilCedulaRif,
    pagoMovilTelefono: configRaw.pagoMovilTelefono,
    pagoMovilTitular: configRaw.pagoMovilTitular,
    usdtRed: configRaw.usdtRed,
    usdtDireccion: configRaw.usdtDireccion,
    bcvModo: configRaw.bcvModo,
    bcvTasaManual: configRaw.bcvTasaManual,
    bcvUltimaTasa: configRaw.bcvUltimaTasa,
    bcvUltimaActualizacion: configRaw.bcvUltimaActualizacion,
    consultaGratuitaActiva: configRaw.consultaGratuitaActiva,
    updatedAt: configRaw.updatedAt,
  };

  return (
    <PanelShell
      usuario={usuarioDto}
      cliente={clienteDto}
      configuracion={configuracionDto}
      tasaBcvInicial={tasaBcvInicial}
      tienePerfilSurfista={Boolean(surfistaVinculado)}
    >
      {children}
    </PanelShell>
  );
}
