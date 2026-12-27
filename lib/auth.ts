import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { and, eq, isNull, or } from "drizzle-orm";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { db } from "@/db/client";
import { perfilesJurado, usuarios } from "@/db/schema";
import { authConfig } from "@/lib/auth.config";
import {
  COOKIE_GOOGLE_PENDIENTE,
  COOKIE_LOGIN_HINT,
  guardarCookieGooglePendiente,
  verificarYConsumirTokenOnboardingGoogle,
} from "@/lib/auth/google-pendiente";
import { notificarCambioJurados } from "@/lib/realtime/bus";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { aMayusculas } from "@/lib/surf/documentos";
import { ZodLoginSchema } from "@/lib/validations";

const MAX_INTENTOS_FALLIDOS = 5;
const DURACION_BLOQUEO_MS = 15 * 60 * 1000;

/**
 * Extrae la dirección IP del cliente desde las cabeceras HTTP de forma segura.
 * @param request - Petición HTTP recibida por Auth.js.
 * @returns IP detectada o null si no está disponible.
 */
function extraerIp(request?: Request): string | null {
  if (!request?.headers) return null;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  return request.headers.get("x-real-ip") || null;
}

/**
 * Registra eventos de autenticación sin interrumpir el flujo en caso de fallo aislado de bitácora.
 */
async function auditarAuthSeguro(
  datos: Parameters<typeof ServicioAuditoria.registrar>[0]
): Promise<void> {
  try {
    await ServicioAuditoria.registrar(datos);
  } catch (error) {
    console.error("Error al registrar auditoría de autenticación:", error);
  }
}

const googleClientId = process.env.GOOGLE_ID || process.env.AUTH_GOOGLE_ID || "";
const googleClientSecret =
  process.env.GOOGLE_OAUTH || process.env.AUTH_GOOGLE_SECRET || "";

/**
 * Instancia principal de Auth.js v5 para el entorno Node.js.
 * Combina credenciales locales (email o username + contraseña) y Google OAuth
 * con alta automática en modalidad de consulta gratuita.
 */
export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      id: "credentials",
      name: "Credenciales",
      credentials: {
        identificador: { label: "Correo o usuario", type: "text" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials, request) {
        const rawCreds = credentials as Record<string, unknown> | undefined;
        const rawIdentificador = rawCreds?.identificador ?? rawCreds?.email;

        const validacion = ZodLoginSchema.safeParse({
          identificador: rawIdentificador,
          password: rawCreds?.password,
        });
        if (!validacion.success) {
          return null;
        }

        const identificador = validacion.data.identificador.toLowerCase();
        const ip = extraerIp(request);

        const usuario = await db.query.usuarios.findFirst({
          where: and(
            or(
              eq(usuarios.email, identificador),
              eq(usuarios.username, identificador)
            ),
            eq(usuarios.activo, true),
            isNull(usuarios.deletedAt)
          ),
        });

        if (!usuario) {
          await auditarAuthSeguro({
            usuarioId: "anonimo",
            usuarioEmail: identificador,
            accion: "LOGIN_FAIL",
            entidad: "auth",
            detalles: {
              motivo: "Usuario inexistente o desactivado",
              identificador,
            },
            ip,
          });
          return null;
        }

        const esCuentaPrueba =
          usuario.rol === "DEMO" ||
          ["demo", "federacion", "juez", "surfista"].includes(
            (usuario.username ?? "").toLowerCase()
          );

        // Control de bloqueo temporal tras 5 intentos fallidos (excluye cuentas de demostración/prueba)
        if (
          !esCuentaPrueba &&
          usuario.bloqueadoHasta &&
          new Date(usuario.bloqueadoHasta).getTime() > Date.now()
        ) {
          await auditarAuthSeguro({
            usuarioId: usuario.id,
            usuarioNombre: usuario.nombre,
            usuarioEmail: usuario.email,
            usuarioRol: usuario.rol,
            clienteId: usuario.clienteId,
            accion: "LOGIN_FAIL",
            entidad: "auth",
            entidadId: usuario.id,
            detalles: {
              motivo: "Cuenta temporalmente bloqueada por múltiples intentos fallidos",
              bloqueadoHasta: usuario.bloqueadoHasta,
            },
            ip,
          });
          return null;
        }

        let passwordValido = false;
        if (
          validacion.data.password.startsWith("GOOGLE_ONBOARDING:") &&
          usuario.authProvider === "google"
        ) {
          const rawToken = validacion.data.password.slice(
            "GOOGLE_ONBOARDING:".length
          );
          passwordValido = await verificarYConsumirTokenOnboardingGoogle(
            usuario.id,
            rawToken
          );
        } else {
          passwordValido = await bcrypt.compare(
            validacion.data.password,
            usuario.passwordHash
          );
        }

        if (!passwordValido) {
          if (!esCuentaPrueba) {
            const nuevosIntentos = (usuario.intentosFallidos ?? 0) + 1;
            const bloqueadoHasta =
              nuevosIntentos >= MAX_INTENTOS_FALLIDOS
                ? new Date(Date.now() + DURACION_BLOQUEO_MS).toISOString()
                : null;

            await db
              .update(usuarios)
              .set({
                intentosFallidos: nuevosIntentos,
                bloqueadoHasta,
                updatedAt: new Date().toISOString(),
              })
              .where(eq(usuarios.id, usuario.id));
          }

          await auditarAuthSeguro({
            usuarioId: usuario.id,
            usuarioNombre: usuario.nombre,
            usuarioEmail: usuario.email,
            usuarioRol: usuario.rol,
            clienteId: usuario.clienteId,
            accion: "LOGIN_FAIL",
            entidad: "auth",
            entidadId: usuario.id,
            detalles: { motivo: "Contraseña incorrecta" },
            ip,
          });
          return null;
        }

        const ahora = new Date().toISOString();
        await db
          .update(usuarios)
          .set({
            intentosFallidos: 0,
            bloqueadoHasta: null,
            ultimoLoginAt: ahora,
            updatedAt: ahora,
          })
          .where(eq(usuarios.id, usuario.id));

        await auditarAuthSeguro({
          usuarioId: usuario.id,
          usuarioNombre: usuario.nombre,
          usuarioEmail: usuario.email,
          usuarioRol: usuario.rol,
          clienteId: usuario.clienteId,
          accion: "LOGIN_OK",
          entidad: "auth",
          entidadId: usuario.id,
          detalles: { proveedor: "credentials" },
          ip,
        });

        return {
          id: usuario.id,
          email: usuario.email,
          name: usuario.nombre,
          image: usuario.avatarUrl,
          rol: usuario.rol,
          clienteId: usuario.clienteId,
          passwordDebeCambiar: usuario.passwordDebeCambiar,
          esDemo: usuario.rol === "DEMO",
          tokenVersion: usuario.tokenVersion,
        };
      },
    }),
    Google({
      clientId: googleClientId,
      clientSecret: googleClientSecret,
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") {
        return true;
      }

      const emailGoogle = (user.email ?? profile?.email ?? "").trim().toLowerCase();
      if (!emailGoogle) {
        return false;
      }

      if (profile && "email_verified" in profile && profile.email_verified === false) {
        return false;
      }

      const usuarioExistente = await db.query.usuarios.findFirst({
        where: and(
          eq(usuarios.email, emailGoogle),
          isNull(usuarios.deletedAt)
        ),
      });

      const ahora = new Date().toISOString();

      if (usuarioExistente) {
        if (!usuarioExistente.activo) {
          await auditarAuthSeguro({
            usuarioId: usuarioExistente.id,
            usuarioNombre: usuarioExistente.nombre,
            usuarioEmail: usuarioExistente.email,
            usuarioRol: usuarioExistente.rol,
            clienteId: usuarioExistente.clienteId,
            accion: "LOGIN_FAIL",
            entidad: "auth",
            entidadId: usuarioExistente.id,
            detalles: {
              motivo: "Intento de ingreso con Google sobre usuario suspendido",
            },
          });
          return false;
        }

        await db
          .update(usuarios)
          .set({
            ultimoLoginAt: ahora,
            avatarUrl: usuarioExistente.avatarUrl ?? user.image ?? null,
            updatedAt: ahora,
          })
          .where(eq(usuarios.id, usuarioExistente.id));

        await auditarAuthSeguro({
          usuarioId: usuarioExistente.id,
          usuarioNombre: usuarioExistente.nombre,
          usuarioEmail: usuarioExistente.email,
          usuarioRol: usuarioExistente.rol,
          clienteId: usuarioExistente.clienteId,
          accion: "LOGIN_OK",
          entidad: "auth",
          entidadId: usuarioExistente.id,
          detalles: { proveedor: "google" },
        });
        try {
          const cStore = await cookies();
          cStore.delete(COOKIE_GOOGLE_PENDIENTE);
          cStore.delete(COOKIE_LOGIN_HINT);
          cStore.delete("ps_registro_tipo");
          cStore.delete("ps_registro_origen");
        } catch {
          // Omitir si el contexto actual no admite mutar cookies
        }
        return true;
      }

      const nombreVisible =
        user.name?.trim() ||
        (typeof profile?.name === "string" ? profile.name.trim() : "") ||
        emailGoogle.split("@")[0];

      // Solo se registra automáticamente como JUEZ sin diálogo previo cuando proviene
      // del portal de un evento específico (`/jurado` o `/jurado/[evento]`).
      let tipoRegistro: string | undefined;
      let origenRegistro: string | undefined;
      try {
        const cookieStore = await cookies();
        tipoRegistro = cookieStore.get("ps_registro_tipo")?.value;
        origenRegistro = cookieStore.get("ps_registro_origen")?.value;
      } catch {
        tipoRegistro = undefined;
        origenRegistro = undefined;
      }

      if (tipoRegistro === "JUEZ" && origenRegistro === "jurado_evento") {
        const nombreMayus = aMayusculas(nombreVisible);
        const [nuevoJuez] = await db
          .insert(usuarios)
          .values({
            email: emailGoogle,
            passwordHash: "OAUTH_GOOGLE_SIN_CLAVE",
            nombre: nombreMayus,
            rol: "JUEZ",
            clienteId: null,
            avatarUrl: user.image ?? null,
            authProvider: "google",
            activo: true,
            passwordDebeCambiar: false,
            tokenVersion: 1,
            ultimoLoginAt: ahora,
          })
          .returning();

        const [fichaJuez] = await db
          .insert(perfilesJurado)
          .values({
            usuarioId: nuevoJuez.id,
            nombreCompleto: nombreMayus,
            tipoDocumento: "V",
            cargo: "JUEZ DE COMPETICIÓN",
            pais: "VE",
            fotoUrl: user.image ?? null,
            publico: true,
            disponible: true,
            createdAt: ahora,
            updatedAt: ahora,
          })
          .returning();

        await auditarAuthSeguro({
          usuarioId: nuevoJuez.id,
          usuarioNombre: nuevoJuez.nombre,
          usuarioEmail: nuevoJuez.email,
          usuarioRol: nuevoJuez.rol,
          clienteId: null,
          accion: "REGISTRO_JUEZ_GOOGLE",
          entidad: "perfiles_jurado",
          entidadId: fichaJuez.id,
          datosDespues: { usuario: nuevoJuez, perfilJurado: fichaJuez },
          detalles: { proveedor: "google" },
        });

        notificarCambioJurados("NUEVO_JUEZ_REGISTRADO", {
          usuarioId: nuevoJuez.id,
        });

        return true;
      }

      // Cuenta Google nueva sin alta directa desde evento: solicitar rol y datos obligatorios en /completar-registro
      await guardarCookieGooglePendiente({
        email: emailGoogle,
        nombre: nombreVisible,
        avatarUrl: user.image ?? null,
      });

      return "/completar-registro";
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "google") {
        const email = (user?.email ?? token.email ?? "").trim().toLowerCase();
        if (!email) return null;

        const dbUser = await db.query.usuarios.findFirst({
          where: and(
            eq(usuarios.email, email),
            eq(usuarios.activo, true),
            isNull(usuarios.deletedAt)
          ),
        });
        if (!dbUser) return null;

        token.sub = dbUser.id;
        token.email = dbUser.email;
        token.name = dbUser.nombre;
        token.rol = dbUser.rol;
        token.clienteId = dbUser.clienteId;
        token.passwordDebeCambiar = dbUser.passwordDebeCambiar;
        token.esDemo = dbUser.rol === "DEMO";
        token.tokenVersion = dbUser.tokenVersion;
        return token;
      }

      if (user) {
        token.sub = user.id;
        token.rol = user.rol;
        token.clienteId = user.clienteId;
        token.passwordDebeCambiar = user.passwordDebeCambiar;
        token.esDemo = user.esDemo;
        token.tokenVersion = user.tokenVersion;
        return token;
      }

      if (token.sub) {
        const dbUser = await db.query.usuarios.findFirst({
          where: and(
            eq(usuarios.id, token.sub),
            eq(usuarios.activo, true),
            isNull(usuarios.deletedAt)
          ),
        });
        if (!dbUser || dbUser.tokenVersion !== token.tokenVersion) {
          return null;
        }
        token.rol = dbUser.rol;
        token.clienteId = dbUser.clienteId;
        token.passwordDebeCambiar = dbUser.passwordDebeCambiar;
        token.esDemo = dbUser.rol === "DEMO";
      }

      return token;
    },
  },
});
