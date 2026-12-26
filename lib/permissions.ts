import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { clientes } from "@/db/schema";
import { auth } from "@/lib/auth";
import type { RolUsuario } from "@/types/next-auth";
import type { Session } from "next-auth";

/** Usuario autenticado contenido en la sesión de Auth.js. */
export type UsuarioSesion = Session["user"];

/**
 * Error controlado de autorización y permisos multi-tenant en español.
 */
export class ErrorPermisos extends Error {
  public readonly status: number;
  public readonly codigo: string;

  /**
   * Inicializa un error de permisos con código HTTP y clave semántica.
   * @param mensaje - Mensaje explicativo en español.
   * @param status - Código HTTP sugerido (401 o 403).
   * @param codigo - Código interno identificador de la regla infringida.
   */
  constructor(mensaje: string, status = 403, codigo = "PERMISO_DENEGADO") {
    super(mensaje);
    this.name = "ErrorPermisos";
    this.status = status;
    this.codigo = codigo;
  }
}

/**
 * Obtiene el usuario actual de la sesión o `null` si no existe sesión activa.
 * @returns Usuario de sesión o `null`.
 */
export async function getCurrentUser(): Promise<UsuarioSesion | null> {
  const session = await auth();
  return session?.user ?? null;
}

/**
 * Garantiza que exista una sesión autenticada válida y sin cambio de clave pendiente.
 * Redirige a `/login` o `/cambiar-password` cuando corresponde.
 * @returns Usuario autenticado listo para operar.
 */
export async function requireAuth(): Promise<UsuarioSesion> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.passwordDebeCambiar) {
    redirect("/cambiar-password");
  }
  return user;
}

/**
 * Exige que el usuario autenticado posea uno de los roles permitidos.
 * @param roles - Lista de roles autorizados.
 * @returns Usuario autenticado autorizado.
 */
export async function requireRol(
  ...roles: RolUsuario[]
): Promise<UsuarioSesion> {
  const user = await requireAuth();
  if (!roles.includes(user.rol)) {
    throw new ErrorPermisos(
      "No cuentas con el rol necesario para realizar esta acción.",
      403,
      "ROL_INSUFICIENTE"
    );
  }
  return user;
}

/**
 * Bloquea cualquier mutación proveniente del perfil DEMO o de organizaciones demo.
 * @param usuarioOpcional - Usuario ya resuelto para evitar consultas redundantes.
 * @returns Usuario autenticado verificado como no-demo.
 */
export async function requireNotDemo(
  usuarioOpcional?: UsuarioSesion
): Promise<UsuarioSesion> {
  const user = usuarioOpcional ?? (await requireAuth());

  if (user.rol === "DEMO" || user.esDemo) {
    throw new ErrorPermisos(
      "El perfil DEMO es exclusivamente de solo lectura y no puede crear, editar ni eliminar registros.",
      403,
      "DEMO_SOLO_LECTURA"
    );
  }

  if (user.clienteId) {
    const cliente = await db.query.clientes.findFirst({
      where: eq(clientes.id, user.clienteId),
      columns: { esDemo: true },
    });
    if (cliente?.esDemo) {
      throw new ErrorPermisos(
        "La organización de demostración está protegida contra mutaciones.",
        403,
        "DEMO_SOLO_LECTURA"
      );
    }
  }

  return user;
}

/**
 * Verifica que el usuario pertenezca al tenant dueño del recurso,
 * permitiendo acceso global únicamente a `SUPER_ADMIN` (`userClienteId === null`).
 * @param userClienteId - Tenant del usuario (`null` para SUPER_ADMIN).
 * @param recursoClienteId - Tenant propietario del recurso consultado o editado.
 */
export function assertTenantMatch(
  userClienteId: string | null,
  recursoClienteId: string
): void {
  if (userClienteId === null) {
    return;
  }
  if (!userClienteId || userClienteId !== recursoClienteId) {
    throw new ErrorPermisos(
      "Acceso denegado: no tienes permisos sobre los recursos de otra organización.",
      403,
      "TENANT_NO_COINCIDE"
    );
  }
}

/**
 * Obtiene el identificador de tenant obligatorio para usuarios de organización
 * o `null` cuando se trata de `SUPER_ADMIN` con alcance global.
 * @returns `clienteId` o `null`.
 */
export async function requireTenant(): Promise<string | null> {
  const user = await requireAuth();
  if (user.rol === "SUPER_ADMIN") {
    return null;
  }
  if (!user.clienteId) {
    throw new ErrorPermisos(
      "Tu usuario no está vinculado a ninguna organización cliente.",
      403,
      "SIN_TENANT"
    );
  }
  return user.clienteId;
}

/**
 * Determina si un usuario autenticado tiene acceso de consulta dentro del panel.
 * Los clientes en `CONSULTA_GRATUITA`, `PENDIENTE_PAGO`, `VENCIDO` y `ACTIVO`,
 * así como `DEMO` y `SUPER_ADMIN`, conservan acceso de consulta.
 * @param user - Usuario de sesión actual o `null`.
 * @returns `true` si el usuario puede consultar vistas del panel.
 */
export function puedeConsultar(
  user: UsuarioSesion | null | undefined
): boolean {
  if (!user) {
    return false;
  }
  if (user.rol === "SUPER_ADMIN" || user.rol === "DEMO") {
    return true;
  }
  return Boolean(user.clienteId);
}

/**
 * Valida que el usuario pueda crear, editar o publicar campeonatos de un cliente.
 * Exige que no sea DEMO, que coincida el tenant (o sea SUPER_ADMIN) y que la
 * organización posea una suscripción en estado `ACTIVO` y vigente.
 * @param clienteId - ID de la organización propietaria del campeonato.
 * @returns Usuario autenticado autorizado para gestionar eventos.
 */
export async function requirePuedeGestionarEventos(
  clienteId: string
): Promise<UsuarioSesion> {
  const user = await requireNotDemo();

  if (user.rol === "SUPER_ADMIN") {
    return user;
  }

  if (user.rol !== "ADMIN_CLIENTE" && user.rol !== "ORGANIZADOR") {
    throw new ErrorPermisos(
      "Solo administradores de organización u organizadores autorizados pueden gestionar campeonatos.",
      403,
      "ROL_INSUFICIENTE"
    );
  }

  assertTenantMatch(user.clienteId, clienteId);

  const cliente = await db.query.clientes.findFirst({
    where: eq(clientes.id, clienteId),
  });

  if (!cliente || cliente.deletedAt || !cliente.activo) {
    throw new ErrorPermisos(
      "La organización cliente no está activa en la plataforma.",
      403,
      "CLIENTE_INACTIVO"
    );
  }

  if (cliente.esDemo) {
    throw new ErrorPermisos(
      "La organización de demostración no permite gestionar campeonatos.",
      403,
      "DEMO_SOLO_LECTURA"
    );
  }

  if (cliente.estadoSuscripcion !== "ACTIVO") {
    throw new ErrorPermisos(
      "Tu organización se encuentra en modalidad de consulta. Activa una temporada Anual o de 3 Años para crear o publicar campeonatos.",
      403,
      "SUSCRIPCION_INACTIVA"
    );
  }

  if (
    cliente.suscripcionFinAt &&
    new Date(cliente.suscripcionFinAt).getTime() <= Date.now()
  ) {
    throw new ErrorPermisos(
      "La vigencia de tu temporada ha vencido. Renueva tu suscripción para continuar gestionando campeonatos.",
      403,
      "SUSCRIPCION_VENCIDA"
    );
  }

  return user;
}
