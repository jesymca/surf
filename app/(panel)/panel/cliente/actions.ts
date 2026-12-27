"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { clientes } from "@/db/schema";
import {
  assertTenantMatch,
  requireNotDemo,
  requireRol,
} from "@/lib/permissions";
import { esRifValido, normalizarRif } from "@/lib/surf/documentos";
import { formatearErroresZod } from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../_lib/accion-helpers";

const ZodActualizarRifSchema = z.object({
  clienteId: z.string().trim().min(1, "Organización inválida."),
  rif: z
    .string({ required_error: "Ingresa el RIF de la organización." })
    .trim()
    .min(5, "El RIF debe tener al menos 5 caracteres.")
    .max(30, "El RIF no puede superar 30 caracteres.")
    .transform((v) => normalizarRif(v))
    .refine((v) => Boolean(v && esRifValido(v)), {
      message: "RIF inválido. Usa formato J-12345678-9, G-20000001-0 o similar.",
    }),
});

/**
 * Permite a una federación, club o SUPER_ADMIN registrar o actualizar el RIF oficial
 * de su organización manteniendo trazabilidad completa en auditoría.
 */
export async function actualizarRifClienteAction(entrada: {
  clienteId: string;
  rif: string;
}): Promise<ResultadoAccion<{ rif: string }>> {
  try {
    const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
    await requireNotDemo(user);
    assertTenantMatch(
      user.rol === "SUPER_ADMIN" ? null : user.clienteId,
      entrada.clienteId
    );

    const val = ZodActualizarRifSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }

    const antes = await db.query.clientes.findFirst({
      where: eq(clientes.id, val.data.clienteId),
    });
    if (!antes || antes.deletedAt) {
      return { ok: false, error: "Organización no encontrada." };
    }
    assertTenantMatch(
      user.rol === "SUPER_ADMIN" ? null : user.clienteId,
      antes.id
    );

    const rifNormalizado = val.data.rif;
    if (!rifNormalizado) {
      return { ok: false, error: "El RIF ingresado no es válido." };
    }

    const [despues] = await db
      .update(clientes)
      .set({
        rif: rifNormalizado,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(clientes.id, antes.id))
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.id,
      accion: "ACTUALIZAR_RIF_CLIENTE",
      entidad: "clientes",
      entidadId: antes.id,
      datosAntes: { rif: antes.rif },
      datosDespues: { rif: despues.rif },
      motivo: `Actualización de RIF organizacional a ${rifNormalizado}`,
    });

    revalidatePath("/panel/cliente");
    revalidatePath("/panel/super-admin/clientes");

    return {
      ok: true,
      mensaje: `RIF actualizado a ${rifNormalizado}.`,
      datos: { rif: rifNormalizado },
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo actualizar el RIF.");
  }
}
