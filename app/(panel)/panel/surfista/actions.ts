"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { solicitudesRolJuez, surfistas } from "@/db/schema";
import { requireNotDemo, requireRol } from "@/lib/permissions";
import { aMayusculas, aMayusculasNullable } from "@/lib/surf/documentos";
import { ZodSolicitudJuezSchema, formatearErroresZod } from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../_lib/accion-helpers";

/**
 * Permite a una cuenta SURFISTA solicitar acceso adicional como Juez Oficial.
 * Solo SUPER_ADMIN puede aprobar o rechazar esta solicitud.
 */
export async function solicitarAscensoAJuezAction(
  entrada: z.input<typeof ZodSolicitudJuezSchema>
): Promise<ResultadoAccion> {
  try {
    const user = await requireRol("SURFISTA", "SUPER_ADMIN");
    await requireNotDemo(user);

    const val = ZodSolicitudJuezSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }

    const pendiente = await db.query.solicitudesRolJuez.findFirst({
      where: and(
        eq(solicitudesRolJuez.usuarioId, user.id),
        eq(solicitudesRolJuez.estado, "PENDIENTE")
      ),
    });
    if (pendiente) {
      return {
        ok: false,
        error:
          "Ya tienes una solicitud pendiente en revisión por el Super Administrador.",
      };
    }

    const perfilSurfista = await db.query.surfistas.findFirst({
      where: and(eq(surfistas.usuarioId, user.id), isNull(surfistas.deletedAt)),
    });
    if (!perfilSurfista) {
      return {
        ok: false,
        error:
          "Primero guarda tus datos personales de Surfista arriba antes de solicitar acceso como Juez Oficial.",
      };
    }

    const ahora = new Date().toISOString();
    const d = val.data;

    const [creada] = await db
      .insert(solicitudesRolJuez)
      .values({
        usuarioId: user.id,
        surfistaId: perfilSurfista.id,
        nombreCompleto: aMayusculas(`${perfilSurfista.nombre} ${perfilSurfista.apellido}`),
        tipoDocumento: perfilSurfista.tipoDocumento ?? "V",
        documento: perfilSurfista.documento ?? null,
        cargoSolicitado: aMayusculas(d.cargoSolicitado),
        especialidad: aMayusculasNullable(d.especialidad),
        certificacion: aMayusculasNullable(d.certificacion),
        experienciaAnos: d.experienciaAnos ?? null,
        pais: perfilSurfista.procedenciaPais ?? "VENEZUELA",
        ciudad: aMayusculasNullable(d.ciudad) ?? perfilSurfista.procedenciaCiudad ?? null,
        motivo: d.motivo.trim(),
        estado: "PENDIENTE",
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: perfilSurfista?.clienteId ?? user.clienteId,
      accion: "SOLICITAR_ASCENSO_JUEZ",
      entidad: "solicitudes_rol_juez",
      entidadId: creada.id,
      datosDespues: creada,
      motivo: "Solicitud de surfista para obtener habilitación como Juez Oficial",
    });

    revalidatePath("/panel/surfista");
    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/jurados");
    revalidatePath("/panel/super-admin/surfistas");
    revalidatePath("/panel/super-admin/auditoria");

    return {
      ok: true,
      mensaje:
        "Tu solicitud para ser Juez Oficial fue enviada. El Super Administrador la revisará pronto.",
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo enviar tu solicitud para convertirte en juez."
    );
  }
}
