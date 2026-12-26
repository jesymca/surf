"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { clubes } from "@/db/schema";
import {
  assertTenantMatch,
  requireNotDemo,
  requireRol,
} from "@/lib/permissions";
import { formatearErroresZod } from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

const ZodClubClienteSchema = z.object({
  nombre: z.string().trim().min(2, "El nombre del club es obligatorio.").max(120),
  abreviatura: z.string().trim().max(12).optional().nullable(),
  pais: z.string().trim().max(40).default("VE"),
  logoUrl: z.string().trim().url("URL inválida.").optional().nullable().or(z.literal("")),
  activo: z.boolean().default(true),
});

export async function guardarClubClienteAction(entrada: {
  clubId?: string;
  clienteId: string;
  datos: z.infer<typeof ZodClubClienteSchema>;
}): Promise<ResultadoAccion> {
  try {
    const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
    await requireNotDemo(user);
    assertTenantMatch(
      user.rol === "SUPER_ADMIN" ? null : user.clienteId,
      entrada.clienteId
    );

    const val = ZodClubClienteSchema.safeParse(entrada.datos);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const ahora = new Date().toISOString();

    if (entrada.clubId) {
      const antes = await db.query.clubes.findFirst({
        where: eq(clubes.id, entrada.clubId),
      });
      if (!antes || antes.deletedAt) {
        return { ok: false, error: "Club no encontrado." };
      }
      assertTenantMatch(
        user.rol === "SUPER_ADMIN" ? null : user.clienteId,
        antes.clienteId
      );

      const [despues] = await db
        .update(clubes)
        .set({
          nombre: d.nombre,
          abreviatura: d.abreviatura?.trim() || null,
          pais: d.pais,
          logoUrl: d.logoUrl || null,
          activo: d.activo,
          updatedAt: ahora,
        })
        .where(eq(clubes.id, entrada.clubId))
        .returning();

      await auditarAccionPanel({
        usuario: user,
        clienteId: antes.clienteId,
        accion: "EDITAR_CLUB",
        entidad: "clubes",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: "Edición de club desde panel de cliente",
      });

      revalidatePath("/panel/cliente");
      revalidatePath("/panel/cliente/clubes");
      return { ok: true, mensaje: `Club "${despues.nombre}" actualizado.` };
    }

    const [creado] = await db
      .insert(clubes)
      .values({
        clienteId: entrada.clienteId,
        nombre: d.nombre,
        abreviatura: d.abreviatura?.trim() || null,
        pais: d.pais,
        logoUrl: d.logoUrl || null,
        activo: d.activo,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: entrada.clienteId,
      accion: "CREAR_CLUB",
      entidad: "clubes",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: "Creación de club afiliado",
    });

    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/clubes");
    return { ok: true, mensaje: `Club "${creado.nombre}" creado.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar el club.");
  }
}

export async function eliminarClubClienteAction(
  clubId: string
): Promise<ResultadoAccion> {
  try {
    const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
    await requireNotDemo(user);

    const antes = await db.query.clubes.findFirst({
      where: eq(clubes.id, clubId),
    });
    if (!antes || antes.deletedAt) {
      return { ok: false, error: "Club no encontrado." };
    }
    assertTenantMatch(
      user.rol === "SUPER_ADMIN" ? null : user.clienteId,
      antes.clienteId
    );

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(clubes)
      .set({ deletedAt: ahora, activo: false, updatedAt: ahora })
      .where(eq(clubes.id, clubId))
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_CLUB",
      entidad: "clubes",
      entidadId: clubId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Baja lógica de club desde panel de cliente",
    });

    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/clubes");
    return { ok: true, mensaje: "Club archivado correctamente." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar el club.");
  }
}
