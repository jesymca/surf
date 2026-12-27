"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { clubes, surfistas } from "@/db/schema";
import {
  assertTenantMatch,
  requireNotDemo,
  requireRol,
} from "@/lib/permissions";
import {
  ZodSurfistaSchema,
  formatearErroresZod,
  type SurfistaInput,
} from "@/lib/validations";
import { normalizarDocumentoLibre } from "@/lib/surf/documentos";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

/**
 * Crea o actualiza un surfista dentro del padrón de la organización cliente.
 */
export async function guardarSurfistaClienteAction(entrada: {
  surfistaId?: string;
  clienteId: string;
  datos: SurfistaInput;
}): Promise<ResultadoAccion> {
  try {
    const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
    await requireNotDemo(user);
    assertTenantMatch(
      user.rol === "SUPER_ADMIN" ? null : user.clienteId,
      entrada.clienteId
    );

    const val = ZodSurfistaSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const ahora = new Date().toISOString();
    const docNorm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);

    if (entrada.surfistaId) {
      const antes = await db.query.surfistas.findFirst({
        where: eq(surfistas.id, entrada.surfistaId),
      });
      if (!antes || antes.deletedAt) {
        return { ok: false, error: "Surfista no encontrado." };
      }
      if (user.rol !== "SUPER_ADMIN") {
        if (!antes.clienteId) {
          return {
            ok: false,
            error:
              "Este surfista pertenece al padrón independiente; puedes inscribirlo a tus campeonatos pero no modificar su ficha base.",
          };
        }
        assertTenantMatch(user.clienteId, antes.clienteId);
      }

      const [despues] = await db
        .update(surfistas)
        .set({
          nombre: d.nombre,
          apellido: d.apellido,
          fechaNacimiento: d.fechaNacimiento || null,
          genero: d.genero,
          tipoDocumento: docNorm.tipoDocumento,
          documento: docNorm.documento,
          nacionalidad: d.nacionalidad,
          procedenciaPais: d.procedenciaPais,
          procedenciaEstado: d.procedenciaEstado ?? null,
          procedenciaCiudad: d.procedenciaCiudad ?? null,
          postura: d.postura,
          disciplinaPrincipal: d.disciplinaPrincipal,
          categoriaHabitual: d.categoriaHabitual ?? null,
          clubId: d.clubId || null,
          fotoUrl: d.fotoUrl || null,
          ranking: d.ranking ?? null,
          email: d.email || null,
          telefono: d.telefono || null,
          publico: d.publico,
          activo: d.activo,
          updatedAt: ahora,
        })
        .where(eq(surfistas.id, entrada.surfistaId))
        .returning();

      await auditarAccionPanel({
        usuario: user,
        clienteId: antes.clienteId,
        accion: "EDITAR_SURFISTA",
        entidad: "surfistas",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: "Edición de surfista desde padrón de cliente",
      });

      revalidatePath("/surfistas");
      revalidatePath(`/surfistas/${despues.id}`);
      revalidatePath("/panel/cliente");
      revalidatePath("/panel/cliente/surfistas");
      return {
        ok: true,
        mensaje: `Surfista "${despues.nombre} ${despues.apellido}" actualizado.`,
      };
    }

    const [creado] = await db
      .insert(surfistas)
      .values({
        clienteId: entrada.clienteId,
        nombre: d.nombre,
        apellido: d.apellido,
        fechaNacimiento: d.fechaNacimiento || null,
        genero: d.genero,
        tipoDocumento: docNorm.tipoDocumento,
        documento: docNorm.documento,
        nacionalidad: d.nacionalidad,
        procedenciaPais: d.procedenciaPais,
        procedenciaEstado: d.procedenciaEstado ?? null,
        procedenciaCiudad: d.procedenciaCiudad ?? null,
        postura: d.postura,
        disciplinaPrincipal: d.disciplinaPrincipal,
        categoriaHabitual: d.categoriaHabitual ?? null,
        clubId: d.clubId || null,
        fotoUrl: d.fotoUrl || null,
        ranking: d.ranking ?? null,
        email: d.email || null,
        telefono: d.telefono || null,
        publico: d.publico,
        activo: d.activo,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: entrada.clienteId,
      accion: "CREAR_SURFISTA",
      entidad: "surfistas",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: "Registro de surfista en padrón del cliente",
    });

    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/surfistas");
    return {
      ok: true,
      mensaje: `Surfista "${creado.nombre} ${creado.apellido}" registrado.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar el surfista.");
  }
}

/**
 * Archiva (soft delete) un surfista del padrón del cliente.
 */
export async function eliminarSurfistaClienteAction(
  surfistaId: string
): Promise<ResultadoAccion> {
  try {
    const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
    await requireNotDemo(user);

    const antes = await db.query.surfistas.findFirst({
      where: eq(surfistas.id, surfistaId),
    });
    if (!antes || antes.deletedAt) {
      return { ok: false, error: "Surfista no encontrado." };
    }
    if (user.rol !== "SUPER_ADMIN") {
      if (!antes.clienteId) {
        return {
          ok: false,
          error:
            "Este surfista pertenece al padrón independiente; puedes inscribirlo a tus campeonatos pero no archivar su ficha base.",
        };
      }
      assertTenantMatch(user.clienteId, antes.clienteId);
    }

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(surfistas)
      .set({ deletedAt: ahora, activo: false, updatedAt: ahora })
      .where(eq(surfistas.id, surfistaId))
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_SURFISTA",
      entidad: "surfistas",
      entidadId: surfistaId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Baja lógica de surfista desde panel de cliente",
    });

    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/surfistas");
    return { ok: true, mensaje: "Surfista archivado correctamente." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar el surfista.");
  }
}

function dividirLineaCsv(linea: string, separador: string): string[] {
  const celdas: string[] = [];
  let actual = "";
  let enComillas = false;
  for (let i = 0; i < linea.length; i += 1) {
    const ch = linea[i];
    if (ch === '"') {
      enComillas = !enComillas;
    } else if (ch === separador && !enComillas) {
      celdas.push(actual.trim());
      actual = "";
    } else {
      actual += ch;
    }
  }
  celdas.push(actual.trim());
  return celdas;
}

/**
 * Importa masivamente surfistas desde contenido CSV validado fila a fila.
 * Cabeceras esperadas: nombre,apellido,genero,nacionalidad,club,ranking,documento,email,telefono,fechaNacimiento
 */
export async function importarSurfistasCsvAction(entrada: {
  clienteId: string;
  csvTexto: string;
}): Promise<
  ResultadoAccion<{ importados: number; errores: string[] }>
> {
  try {
    const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
    await requireNotDemo(user);
    assertTenantMatch(
      user.rol === "SUPER_ADMIN" ? null : user.clienteId,
      entrada.clienteId
    );

    const lineas = entrada.csvTexto
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lineas.length < 2) {
      return {
        ok: false,
        error:
          "El archivo CSV debe incluir fila de encabezados y al menos un surfista.",
      };
    }

    const separador = lineas[0].includes(";") ? ";" : ",";
    const cabeceras = dividirLineaCsv(lineas[0], separador).map((c) =>
      c.toLowerCase().replace(/\s+/g, "")
    );

    const clubesExistentes = await db
      .select()
      .from(clubes)
      .where(and(eq(clubes.clienteId, entrada.clienteId), isNull(clubes.deletedAt)));
    const mapaClubes = new Map(
      clubesExistentes.map((c) => [c.nombre.trim().toLowerCase(), c.id])
    );

    const errores: string[] = [];
    let importados = 0;
    const idsCreados: string[] = [];
    const ahora = new Date().toISOString();

    for (let idx = 1; idx < lineas.length; idx += 1) {
      const valores = dividirLineaCsv(lineas[idx], separador);
      const fila: Record<string, string> = {};
      cabeceras.forEach((cab, pos) => {
        fila[cab] = valores[pos] ?? "";
      });

      let clubId: string | null = null;
      const nombreClub = (fila.club || "").trim();
      if (nombreClub) {
        const clave = nombreClub.toLowerCase();
        if (mapaClubes.has(clave)) {
          clubId = mapaClubes.get(clave)!;
        } else {
          const [nuevoClub] = await db
            .insert(clubes)
            .values({
              clienteId: entrada.clienteId,
              nombre: nombreClub,
              abreviatura: nombreClub
                .split(/\s+/)
                .map((p) => p[0] ?? "")
                .join("")
                .slice(0, 5)
                .toUpperCase(),
              pais: (fila.nacionalidad || "VE").trim() || "VE",
              activo: true,
              createdAt: ahora,
              updatedAt: ahora,
            })
            .returning();
          clubId = nuevoClub.id;
          mapaClubes.set(clave, nuevoClub.id);
        }
      }

      const generoCrudo = (fila.genero || "VARONES").toUpperCase();
      const generoValido =
        generoCrudo === "DAMAS" || generoCrudo === "FEMENINO"
          ? "DAMAS"
          : generoCrudo === "MIXTO"
            ? "MIXTO"
            : "VARONES";

      const validacion = ZodSurfistaSchema.safeParse({
        nombre: fila.nombre,
        apellido: fila.apellido,
        genero: generoValido,
        nacionalidad: fila.nacionalidad || "VE",
        clubId,
        ranking: fila.ranking ? Number(fila.ranking) : null,
        documento: fila.documento || null,
        email: fila.email || null,
        telefono: fila.telefono || null,
        fechaNacimiento: fila.fechanacimiento || null,
        activo: true,
      });

      if (!validacion.success) {
        errores.push(
          `Fila ${idx + 1}: ${formatearErroresZod(validacion.error).mensaje}`
        );
        continue;
      }

      const d = validacion.data;
      const docNormCsv = normalizarDocumentoLibre(d.documento, d.tipoDocumento);
      const [creado] = await db
        .insert(surfistas)
        .values({
          clienteId: entrada.clienteId,
          nombre: d.nombre,
          apellido: d.apellido,
          fechaNacimiento: d.fechaNacimiento || null,
          genero: d.genero,
          tipoDocumento: docNormCsv.tipoDocumento,
          documento: docNormCsv.documento,
          nacionalidad: d.nacionalidad,
          procedenciaPais: d.procedenciaPais,
          clubId: d.clubId || null,
          ranking: d.ranking ?? null,
          email: d.email || null,
          telefono: d.telefono || null,
          publico: true,
          activo: true,
          createdAt: ahora,
          updatedAt: ahora,
        })
        .returning();

      idsCreados.push(creado.id);
      importados += 1;
    }

    await auditarAccionPanel({
      usuario: user,
      clienteId: entrada.clienteId,
      accion: "IMPORTAR_SURFISTAS_CSV",
      entidad: "surfistas",
      datosAntes: null,
      datosDespues: { importados, idsCreados },
      motivo: `Importación masiva CSV (${importados} importados, ${errores.length} con error)`,
    });

    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/surfistas");
    revalidatePath("/panel/cliente/clubes");

    return {
      ok: true,
      mensaje: `Se importaron ${importados} surfistas correctamente.`,
      datos: { importados, errores },
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No fue posible procesar el archivo CSV de surfistas."
    );
  }
}
