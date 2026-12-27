import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  clientes,
  eventoJurados,
  eventos,
  eventosTransmisiones,
} from "@/db/schema";
import { assertTenantMatch, getCurrentUser, type UsuarioSesion } from "@/lib/permissions";

/**
 * Obtiene el usuario en sesión de forma segura sin lanzar excepción
 * cuando la consulta se ejecuta fuera de un contexto HTTP (por ejemplo en tareas CLI o tests).
 */
export async function obtenerUsuarioSesionSeguro(): Promise<UsuarioSesion | null> {
  try {
    return await getCurrentUser();
  } catch {
    return null;
  }
}

/**
 * Verifica que un evento exista y sea accesible para el usuario actual según
 * sus banderas `publico`, `soloDemo` y aislamiento multi-tenant.
 * @param eventoId - ID o slug del campeonato.
 * @returns Registro base del evento si el acceso está autorizado, o `null`.
 */
export async function verificarAccesoEvento(eventoId: string) {
  const evento = await db.query.eventos.findFirst({
    where: and(
      or(eq(eventos.id, eventoId), eq(eventos.slug, eventoId)),
      isNull(eventos.deletedAt)
    ),
    with: {
      cliente: {
        columns: {
          id: true,
          nombre: true,
          slug: true,
          tipo: true,
          pais: true,
          logoUrl: true,
          esDemo: true,
        },
      },
      playa: true,
      fechas: true,
      transmisiones: {
        where: eq(eventosTransmisiones.activa, true),
        orderBy: [asc(eventosTransmisiones.orden), asc(eventosTransmisiones.createdAt)],
      },
      juradosEvento: {
        where: eq(eventoJurados.activo, true),
        orderBy: [asc(eventoJurados.createdAt)],
        with: {
          usuario: {
            columns: {
              id: true,
              nombre: true,
              avatarUrl: true,
              activo: true,
              deletedAt: true,
            },
            with: {
              perfilJurado: true,
            },
          },
        },
      },
      eventosCategorias: {
        with: {
          categoria: {
            with: {
              disciplina: true,
            },
          },
        },
      },
    },
  });

  if (!evento) {
    return null;
  }

  if (evento.soloDemo) {
    const user = await obtenerUsuarioSesionSeguro();
    if (!user || (user.rol !== "DEMO" && user.rol !== "SUPER_ADMIN")) {
      return null;
    }
    return evento;
  }

  if (!evento.publico) {
    const user = await obtenerUsuarioSesionSeguro();
    if (!user) {
      return null;
    }
    if (user.rol !== "SUPER_ADMIN" && user.clienteId !== evento.clienteId) {
      return null;
    }
    return evento;
  }

  return evento;
}

/**
 * Lista los campeonatos visibles en el portal público.
 * Excluye estrictamente borradores (`publico = false`), eliminados y eventos
 * marcados como exclusivos de demostración (`soloDemo = true`).
 * @returns Arreglo de eventos públicos con sede, organización y categorías.
 */
export async function listarEventosPublicos() {
  const filas = await db.query.eventos.findMany({
    where: and(
      eq(eventos.publico, true),
      eq(eventos.soloDemo, false),
      isNull(eventos.deletedAt)
    ),
    with: {
      cliente: {
        columns: {
          id: true,
          nombre: true,
          slug: true,
          tipo: true,
          pais: true,
          logoUrl: true,
          esDemo: true,
        },
      },
      playa: {
        columns: {
          id: true,
          nombre: true,
          pais: true,
          region: true,
        },
      },
      fechas: true,
      eventosCategorias: {
        with: {
          categoria: {
            with: {
              disciplina: true,
            },
          },
        },
      },
    },
    orderBy: [desc(eventos.fechaInicio)],
  });

  return filas.filter((evento) => !evento.cliente?.esDemo);
}

/**
 * Obtiene el detalle público completo de un campeonato por ID o slug.
 * Si el evento tiene `soloDemo = true`, únicamente permite acceso cuando
 * la sesión activa corresponde al rol `DEMO` o `SUPER_ADMIN`.
 * @param id - Identificador o slug del evento.
 * @returns Detalle del campeonato o `null` si no existe o no es accesible.
 */
export async function getEventoPublico(id: string) {
  const evento = await verificarAccesoEvento(id);
  if (!evento) {
    return null;
  }

  if (!evento.soloDemo && !evento.publico) {
    return null;
  }

  return evento;
}

/**
 * Lista exclusivamente los campeonatos de ejemplo marcados con `soloDemo = true`
 * para el perfil de demostración y supervisión de `SUPER_ADMIN`.
 * @returns Eventos exclusivos del entorno demo.
 */
export async function listarEventosDemoExclusivos() {
  return db.query.eventos.findMany({
    where: and(eq(eventos.soloDemo, true), isNull(eventos.deletedAt)),
    with: {
      cliente: {
        columns: {
          id: true,
          nombre: true,
          slug: true,
          tipo: true,
          pais: true,
          logoUrl: true,
          esDemo: true,
        },
      },
      playa: {
        columns: {
          id: true,
          nombre: true,
          pais: true,
          region: true,
        },
      },
      fechas: true,
      eventosCategorias: {
        with: {
          categoria: {
            with: {
              disciplina: true,
            },
          },
        },
      },
    },
    orderBy: [desc(eventos.fechaInicio)],
  });
}

/**
 * Obtiene un campeonato para edición o gestión en el panel privado validando
 * el aislamiento multi-tenant (`assertTenantMatch`).
 * @param eventoId - ID del campeonato.
 * @param userClienteId - Tenant del usuario autenticado (`null` para SUPER_ADMIN).
 * @returns Evento con relaciones operativas o `null` si no existe.
 */
export async function getEventoParaPanel(
  eventoId: string,
  userClienteId: string | null
) {
  const evento = await db.query.eventos.findFirst({
    where: and(eq(eventos.id, eventoId), isNull(eventos.deletedAt)),
    with: {
      cliente: true,
      playa: true,
      fechas: true,
      transmisiones: {
        orderBy: [asc(eventosTransmisiones.orden), asc(eventosTransmisiones.createdAt)],
      },
      juradosEvento: {
        where: eq(eventoJurados.activo, true),
        orderBy: [asc(eventoJurados.createdAt)],
        with: {
          usuario: {
            columns: {
              id: true,
              nombre: true,
              avatarUrl: true,
              activo: true,
              deletedAt: true,
            },
            with: {
              perfilJurado: true,
            },
          },
        },
      },
      eventosCategorias: {
        with: {
          categoria: {
            with: {
              disciplina: true,
            },
          },
        },
      },
    },
  });

  if (!evento) {
    return null;
  }

  assertTenantMatch(userClienteId, evento.clienteId);
  return evento;
}

/**
 * Lista los campeonatos pertenecientes a una organización específica (panel privado).
 * @param clienteId - Identificador de la organización cliente.
 * @returns Lista de campeonatos del tenant ordenados por fecha de inicio descendente.
 */
export async function listarEventosCliente(clienteId: string) {
  const cliente = await db.query.clientes.findFirst({
    where: and(eq(clientes.id, clienteId), isNull(clientes.deletedAt)),
    columns: { id: true },
  });

  if (!cliente) {
    return [];
  }

  return db.query.eventos.findMany({
    where: and(eq(eventos.clienteId, clienteId), isNull(eventos.deletedAt)),
    with: {
      playa: true,
      fechas: true,
      transmisiones: {
        where: eq(eventosTransmisiones.activa, true),
        orderBy: [asc(eventosTransmisiones.orden), asc(eventosTransmisiones.createdAt)],
      },
      juradosEvento: {
        where: eq(eventoJurados.activo, true),
        orderBy: [asc(eventoJurados.createdAt)],
        with: {
          usuario: {
            columns: {
              id: true,
              nombre: true,
              avatarUrl: true,
              activo: true,
              deletedAt: true,
            },
            with: {
              perfilJurado: true,
            },
          },
        },
      },
      eventosCategorias: {
        with: {
          categoria: {
            with: {
              disciplina: true,
            },
          },
        },
      },
    },
    orderBy: [desc(eventos.fechaInicio)],
  });
}
