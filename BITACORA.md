# BITACORA.md — Registro Cronológico del Proyecto

> **Propósito:** Mantener trazabilidad de decisiones técnicas, avances, pruebas con Playwright, auditoría de ciberseguridad y estado de despliegue.

---

## Estado Actual
- **Proyecto:** SISTEMAS JH — Puerto Surf (`https://puertosurf.vercel.app/`)
- **Tipo de sitio:** SaaS multi-cliente de gestión de campeonatos de surf
- **Paleta elegida:** Océano Marino (`#0a1f3c` / `#e8f1f5` / `#f4e9d4` / `#f5b942` / `#ec3d45`)
- **Fase actual:** Desarrollo funcional y QA E2E

---

## Registro de Cambios

### 2026-12-26 — Inicialización de Arquitectura, Seguridad y Rama `avance`
- **Decisiones:**
  - Configurado Next.js 16 App Router, TypeScript estricto, Tailwind CSS 4, Drizzle ORM (libSQL) y Auth.js v5 (Credentials + Google OAuth).
  - Bloqueados `.env`, `.env.local` y archivos internos sensibles en `.gitignore` para impedir subida de credenciales al repositorio remoto.
  - Diseñado sistema SaaS con consulta gratuita para federaciones, activación de temporadas Anual (`$350`) y 3 Años (`$750`, ~28.6% de ahorro) vía Modal de Pagos con Pago Móvil (Venezuela, tasa oficial BCV) y USDT (Ethereum ERC-20).
  - Incluido acceso exclusivo `demo` / `demo` de solo lectura con campeonatos de ejemplo aislados y auditoría integral de `SUPER_ADMIN`.
- **Archivos creados:** `.gitignore`, `.env.example`, `package.json`, `tsconfig.json`, `next.config.ts`, `drizzle.config.ts`, `CONTEXTO.md`, `BITACORA.md`, `LIMPIEZA_Y_REGLAS.md`.
- **Pendiente:** Esquema Drizzle, migración remota, seed, servicios POO, UI/UX, PDFs, pruebas QA con Playwright y promoción Git (`avance` -> `main` -> `produccion`).

### 2026-12-26 — Suite E2E responsive del Navigation Drawer
- Añadida configuración Playwright con Chromium y arranque automático del servidor local en el puerto `3100`.
- Añadidas cinco pruebas E2E: apertura y ARIA, foco y bloqueo de scroll, trampa de foco y Escape, cierre por backdrop, navegación móvil y visibilidad desktop.
- Validación: Playwright 5/5, Vitest 6/6, `npm run typecheck` y `npm run lint` completados correctamente.
- Ajustado `data-scroll-behavior="smooth"` en el HTML raíz para respetar la navegación suave y eliminar el aviso de Next.js.

### 2026-12-27 — Corrección de Fechas (`America/Caracas`), Montos Decimales y Tasa BCV
- **Correcciones implementadas:**
  - En [`SuperAdminConfiguracionClient.tsx`](components/panel/SuperAdminConfiguracionClient.tsx), reemplazado el atributo `min="0.0001"` en `<CampoNumero>` que bloqueaba la validación HTML5 de montos y meses (`step="1"` / `step="0.01"`), incorporando `type="text"` con `inputMode="decimal" | "numeric"` y [`parsearMontoDecimal`](components/panel/tipos.ts) (acepta coma o punto decimal) más sincronización en vivo de la vista previa de tasa BCV al guardar sin `useEffect`.
  - En [`lib/validations.ts`](lib/validations.ts), reemplazado `z.coerce.number()` en `ZodConfigGlobalBaseSchema` por preprocesadores seguros para decimales con coma/punto y `bcvTasaManual: null` sin conversión errónea a `0` en modo `AUTO`; flexibilizado `ZodOlaSchema.puntaje` hasta `100` manteniendo la validación contra `escalaMaxima` del evento en `guardarOlaSuperAdminAction`.
  - En [`lib/services/ServicioConfiguracion.ts`](lib/services/ServicioConfiguracion.ts) y [`components/panel/tipos.ts`](components/panel/tipos.ts), acotados `ahorroUsd` y `porcentajeAhorro` a `>= 0`.
  - En [`components/panel/tipos.ts`](components/panel/tipos.ts), corregido [`formatearFechaCorta`](components/panel/tipos.ts) para evitar el desfase de `-1 día` en cadenas `YYYY-MM-DD` dentro de `America/Caracas`, añadiendo `obtenerFechaHoyCaracas`, `aFechaInputCaracas` y `fechaYmdAIsoCaracas`, aplicados en clientes, pagos, creación/edición de campeonatos y modal de pagos.
  - En [`app/(panel)/panel/super-admin/clientes/actions.ts`](app/(panel)/panel/super-admin/clientes/actions.ts) y [`SuperAdminClientesClient.tsx`](components/panel/SuperAdminClientesClient.tsx), preservadas `suscripcionInicioAt` y `suscripcionFinAt` al editar un cliente y mostradas ambas fechas en la tabla de vigencia.
  - En [`app/api/tasa-bcv/route.ts`](app/api/tasa-bcv/route.ts) y [`ModalPagosTemporada.tsx`](components/panel/ModalPagosTemporada.tsx), habilitado `?forzar=1` en el endpoint y lectura correcta de `json.bcv`.
- **Validación tras el último cambio:** `npm run typecheck`, `npm run lint`, `vitest run` (8/8), `npm run build`, `auditar-sitio.mjs --estricto-seguridad` (0 errores) y suite Playwright E2E completa (público, `demo` y `SUPER_ADMIN` en entorno aislado).

### 2026-12-27 — Eventos en Vivo (`/[evento]`), Transmisiones Multiplataforma, Cloudflare R2 y Sistema de Jurados en Tiempo Real
- **Implementación principal:**
  - **Almacenamiento en Cloudflare R2 (`ServicioR2`):** Alta de flyers de evento (`eventos/{cliente}/...`) y fotografías de jurados (`jurados/{usuario}/...`) con validación binaria (*magic bytes*) y vista previa instantánea en tiempo real (`URL.createObjectURL`) antes y después de guardar (`POST /api/upload/r2` y registro en `POST /api/jurados/registro`).
  - **Transmisiones múltiples (`eventos_transmisiones`):** Soporte ilimitado de enlaces en vivo (YouTube, Instagram, TikTok y enlaces externos HTTPS) con normalización de embeds y vista **Multipantalla** / **Señal única** / **Solo marcador** en `ReproductorTransmisionesVivo.tsx`.
  - **Vista pública directa en vivo (`app/(public)/[eventoSlug]/page.tsx`):** URL directa `/[EVENTO]` optimizada para monitores y transmisión mundial con flyer oficial, enlaces live en paralelo, tablatura de puntajes SSE cero-lag (`retry: 300`, bus en memoria + detección `liveVersion`), podio y panel oficial de jurados.
  - **Portal y API automática de jurados (`app/(public)/jurado/[eventoSlug]/page.tsx`, `/api/jurados/*`, `/api/eventos/[id]/jurado/*`):** Registro completo con credenciales o Google OAuth (`JUEZ`), personalización de ficha (`PUT /api/jurados/mi-ficha` y `/panel/perfil`), directorio público `/jurado/` con fotos R2 sin exponer datos privados, inclusión de jurados en vivo para el creador (`GET /api/jurados/stream`), aviso automático de inclusión al juez (`GET /api/eventos/[id]/jurado/stream` y `/api/jurados/mis-asignaciones/stream`) y consola de puntuación conectada a `POST /api/eventos/[id]/jurado/puntajes`.
  - **Administración integral para `SUPER_ADMIN` (`/panel/super-admin/jurados`):** Alta, edición, foto R2, cambio de clave (`<CampoContrasena />`), archivado/restauración y asignación de eventos totalmente auditable.
- **Validación ejecutada:**
  - `npm run typecheck`, `npm run lint` (0 errores, 0 advertencias), `npm test` (11/11 pruebas Vitest) y `npm run build`.
  - Prueba E2E real con 3 contextos Chromium simultáneos (`SUPER_ADMIN`/Creador + Juez + Público) contra BD aislada y Cloudflare R2 real: carga de flyer y foto R2 con preview vivo, 3 iframes simultáneos (YouTube + Instagram + TikTok), detección SSE de nuevo jurado sin recargar, desbloqueo SSE de consola de jurado sin recargar, puntuación reflejada en vivo en `/[EVENTO]` en < 1 s y auditoría completa + limpieza verificada HTTP 404 en R2.

### 2026-12-27 — Directorio `/surfistas`, Catálogo Compartido de Campeonatos, Registro Unificado, Aislamiento de Roles, Documentos `V-/E-/PASAPORTE` y Modal Pago Adaptable
- **Mejoras implementadas:**
  - **Modal `Activar temporada · Reportar pago`:** Movidas las reglas `.modal-backdrop` y `.modal-dialogo` dentro de `@layer components` en [`app/globals.css`](app/globals.css) para evitar la sobrescritura de utilidades Tailwind (`max-w-6xl 2xl:max-w-[1280px]`) y ajustada la disposición responsiva desde móvil (`390px`) y tablet (`768px`) hasta pantallas `4K`.
  - **Directorio público `/surfistas` y rol `SURFISTA` (`/panel/surfista`):** Alta de `catalogo_campeonatos` y `surfista_participaciones`, fecha de nacimiento, procedencia, postura, fotografía en R2 y normalización uniforme en MAYÚSCULAS; al registrar un campeonato nuevo (ej. `CAMPEONATO PUERTO CABELLO 2026`) queda inmediatamente disponible en autocompletado y búsqueda en tiempo real para el resto de atletas y para federaciones.
  - **Consola global `/panel/super-admin/surfistas`:** Gestión completa de fichas de surfistas, fotos R2 y catálogo compartido de campeonatos con registro auditable y sin terminología técnica expuesta en interfaz visible.
  - **Documentos `V-`, `E-` y `PASAPORTE` + búsqueda en tiempo real (`lib/surf/documentos.ts`):** Soporte unificado para cédula nacional (`V-`, `E-`) y pasaporte extranjero sin cédula aplicado tanto a jueces como a surfistas, junto con búsqueda global instantánea para federaciones (`/api/surfistas/buscar`).
  - **Registro unificado (`/registro`), cuentas de prueba (`federacion:federacion`, `juez:juez`, `surfista:surfista`), aislamiento de menús/rutas y sesión al cambiar clave:** Selectores explícitos por perfil en `/registro`, tarjetas explicativas en `/login` (reemplazando `demo:demo`), separación estricta de paneles, exclusión de APIs/rutas públicas en `proxy.ts` y refresco de sesión en `/api/auth/session` al completar el cambio inicial de clave en `/cambiar-password`.
  - **Corrección de cliente en `/surfistas`:** Movida [`calcularEdadSurfista`](lib/surf/documentos.ts) fuera del módulo servidor de consultas para evitar empaquetar el cliente de BD en componentes `"use client"`.

### 2026-12-27 — RIF Organizacional, Eliminación Definitiva Integral, Selector `/login`, Onboarding Google (`/completar-registro`) y Perfiles Duales Controlados
- **Correcciones y capacidades implementadas:**
  - **RIF para Clientes y Federaciones (`clientes.rif`):** Incorporado campo de RIF normalizado (`J-`, `G-`, `V-`, `E-`, `P-`, `C-`) en `/registro`, gestión propia desde `/panel/cliente` (`actualizarRifClienteAction`) y consola global de `SUPER_ADMIN` (`/panel/super-admin/clientes`).
  - **Eliminación definitiva y edición integral para `SUPER_ADMIN`:** Creado [`ServicioEliminacionAdmin`](lib/services/ServicioEliminacionAdmin.ts) con limpieza en cascada de llaves foráneas y archivos en Cloudflare R2 más respaldo completo en auditoría, habilitado en Clientes/Federaciones, Usuarios globales, Jurados, Surfistas y Eventos/Playas/Clubes, además de edición de declaraciones de pago en `/panel/super-admin/pagos`.
  - **Selector en `/login`, redirección al rol real y diálogo inicial de Google (`/completar-registro`):** Añadido selector de 4 perfiles (`Federación / Club`, `Independiente`, `Juez Oficial`, `Surfista`) con separación estricta de cuentas; credenciales o cuentas Google ya registradas acceden automáticamente a su sección real, mientras que cuentas Google nuevas sin registro previo pasan por `/completar-registro` (resguardado con cookie firmada HMAC-SHA256 `ps_google_pendiente` y token de un solo uso).
  - **Flujos duales controlados (`Juez -> Surfista` y `Surfista -> Juez`) y bloqueo de conflicto de juez propio:** Un `JUEZ` puede habilitar su perfil deportivo de Surfista desde `/panel/perfil` quedando estrictamente bloqueado de juzgar, iniciar o cerrar heats donde compita (HTTP `403 CONFLICTO_JUEZ_SURFISTA` y candado UI); un `SURFISTA` puede postularse a `JUEZ` (`solicitudes_rol_juez`) pero únicamente `SUPER_ADMIN` aprueba o rechaza desde `/panel/super-admin/jurados`.
- **Validación tras el último cambio:** `npm run typecheck`, `npm run lint` (0 errores, 0 advertencias), Vitest (13/13), `npm run build`, Playwright E2E (10/10 pruebas verificando todos los flujos nuevos y navegación responsive) y auditoría `auditar-sitio.mjs --estricto-seguridad` (0 errores). Esquema y semilla sincronizados idempotente en la base remota.
- **Validación tras el último cambio:**
  - `npm run typecheck`, `npm run lint` (0 errores, 0 advertencias), `npm test` (12/12 Vitest), `npm run build` y prueba real de subida/eliminación en Cloudflare R2 (`HTTP 200` / `HTTP 404`).
  - `npx playwright test --workers=1` (5/5), `InstruccionesWeb/scripts/auditar-sitio.mjs --estricto-seguridad` (`/` , `/surfistas`, `/jurado`, `/eventos`) y verificación E2E integral en Chromium cubriendo todos los perfiles, modal responsive (`390px`–`4K`), catálogo compartido y auditoría de `SUPER_ADMIN`.
