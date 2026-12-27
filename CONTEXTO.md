# CONTEXTO.md — Mapa Rápido del Proyecto (Ahorro de Tokens)

> **Regla para cualquier IA:** Lee este archivo PRIMERO antes de explorar carpetas o leer múltiples archivos. Actualízalo cada vez que agregues, renombres o elimines un módulo.

---

## 1. Resumen Técnico
- **Proyecto:** SISTEMAS JH de Emprendimiento José Herrera — Portal **Puerto Surf** (`https://puertosurf.vercel.app/`)
- **Stack:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + Drizzle ORM (libSQL) + Auth.js v5 (Credentials + Google) + `@react-pdf/renderer`
- **Idioma de comentarios:** Español (obligatorio)
- **Paradigma:** POO en capa de servicios y validadores, Server Components por defecto, Server Actions + Route Handlers REST/SSE

---

## 2. Estructura de Carpetas Clave
```text
app/
├── (public)/          # Portal público: landing, /[eventoSlug] (monitor en vivo), /eventos (5 pestañas), /jurado y /jurado/[eventoSlug], /surfistas y /surfistas/[surfistaId], clubes, buscar, planes
├── (auth)/            # Login (selector 4 perfiles, Credentials + Google + cuentas prueba), /completar-registro (diálogo Google primer ingreso), registro unificado por perfil (con RIF), cambio forzado de clave
├── (panel)/           # Panel privado aislado por rol (SUPER_ADMIN con gestión/eliminación definitiva, ADMIN_CLIENTE con RIF, ORGANIZADOR, JUEZ con perfil dual Surfista opcional, SURFISTA con solicitud de ascenso a Juez, LECTOR)
├── api/               # Auth, tasa BCV, podio SSE, vivo JSON, upload R2, jurados + SSE, surfistas/búsqueda global + catálogo compartido, PDFs, cron diario, health
├── globals.css        # Tokens cromáticos Ocean/Sand/Sun/Coral, curvas Emil Kowalski, Scroll Craft, Drawer móvil
├── not-found.tsx      # Página 404 personalizada
└── error.tsx          # Página 500 personalizada

tests/
├── unit/              # Pruebas de reglas SaaS y lógica deportiva (Vitest)
└── e2e/               # Flujos responsive y accesibles en navegador real (Playwright)
playwright.config.ts   # Configuración Chromium y servidor local para E2E
components/
├── ui/                # Primitivos accesibles (CampoContrasena con ojo obligatorio, ModalConfirmacion, ToastProvider)
├── shared/            # HeaderPublico (Navigation Drawer móvil), FooterPublico, CampoDocumentoIdentidad (V-/E-/Pasaporte), BuscadorSurfistasGlobal, GestorFlyerR2, GestorTransmisionesLive, SelectorJuradosEvento, FormularioFichaJurado
├── public/            # EventoEnVivoMonitorClient, ReproductorTransmisionesVivo (YT/IG/TikTok), PodioEnVivo (SSE), JuradoDirectorioClient, JuradoEventoPortalClient, SurfistasDirectorioClient
└── panel/             # PanelShell, ModalPagosTemporada, SuperAdminEventosClient, SuperAdminJuradosClient, SuperAdminSurfistasClient, SurfistaPerfilPanelClient, JuezCaptura, JuezAsignacionesListener
db/
├── schema/            # auth.ts (perfilesJurado + doc), tenants.ts (clientes.rif), eventos.ts (transmisiones + eventoJurados), surfistas.ts (catalogoCampeonatos + surfistaParticipaciones + solicitudesRolJuez), competicion.ts, relations.ts, index.ts
├── client.ts          # Conexión libSQL + Drizzle
└── seed.ts            # Semilla SUPER_ADMIN, cuentas de prueba (federacion, juez, surfista), disciplinas, config global y evento demo exclusivo
lib/
├── auth/              # google-pendiente.ts (cookie HMAC-SHA256 y token single-use de onboarding Google)
├── services/          # ServicioBase, ServicioAuditoria, ServicioTasaBcv, ServicioConfiguracion, ServicioSuscripciones, ServicioR2, ServicioPuntuacionVivo, ServicioEventosCompletos, ServicioEliminacionAdmin
├── realtime/          # bus.ts (canal SSE 0 ms por evento y altas de jurados en vivo)
├── surf/              # transmisiones.ts, sorteo-series.ts, progresion.ts, puntajes.ts, podio.ts, cronograma.ts, constantes.ts, documentos.ts
├── queries/           # Consultas aisladas por tenant, jurados públicos/selector/evento, surfistas/catálogo compartido y podio SSE en vivo
├── pdf/               # Templates @react-pdf/renderer y render.ts con caché + respaldo /tmp
├── auth.ts            # Auth.js v5 (Credentials + Google OAuth + protección Demo)
├── permissions.ts     # Control de acceso por rol y tenant
└── validations.ts     # Esquemas Zod compartidos cliente/servidor
public/
├── favicon.svg
├── apple-touch-icon.png
├── og-image.png
├── site.webmanifest
├── robots.txt
├── sitemap.xml
└── img/               # logo.svg, logo.png, favicon.ico, icon.png
```

---

## 3. Catálogo de Clases y Utilidades Reutilizables (NO Duplicar)
| Clase / Componente | Archivo | Responsabilidad |
| :--- | :--- | :--- |
| `ServicioBase` | `lib/services/ServicioBase.ts` | Cliente HTTP base con timeout, reintentos y manejo seguro de errores |
| `ServicioAuditoria` | `lib/services/ServicioAuditoria.ts` | Registro auditable con snapshots antes/después para toda mutación |
| `ServicioTasaBcv` | `lib/services/ServicioTasaBcv.ts` | Consulta tasa oficial BCV vía `ve.dolarapi.com` + caché + override manual |
| `ServicioConfiguracion` | `lib/services/ServicioConfiguracion.ts` | Lectura y actualización auditable de precios, cuentas y parámetros globales |
| `ServicioSuscripciones` | `lib/services/ServicioSuscripciones.ts` | Declaraciones de pago, aprobación con vigencia Anual / 3 Años y cálculo % ahorro |
| `CampoContrasena` | `components/ui/CampoContrasena.tsx` | Input password con botón ojo obligatorio para mostrar/ocultar clave |
| `ToastProvider` | `components/ui/ToastProvider.tsx` | Sistema de notificaciones toast (`aria-live`) que reemplaza `alert()` nativo |
| `ModalConfirmacion` | `components/ui/ModalConfirmacion.tsx` | Diálogo accesible (`role="dialog"`) que reemplaza `confirm()` nativo |
| `NavigationDrawer` | `components/shared/NavigationDrawer.tsx` | Drawer móvil off-canvas slide-over con backdrop, focus-trap y tecla Escape |
| `ModalPagosTemporada` | `components/panel/ModalPagosTemporada.tsx` | Modal adaptable (móvil hasta 4K) con 2 tarjetas (Pago Móvil VE / USDT ERC-20), copiar todo, BCV y reporte |
| `ServicioR2` | `lib/services/ServicioR2.ts` | Subida y eliminación segura en Cloudflare R2 (SigV4 + magic-bytes) para flyers, jurados y surfistas |
| `CampoDocumentoIdentidad` | `components/shared/CampoDocumentoIdentidad.tsx` | Selector uniforme `V-`, `E-` y `PASAPORTE` (extranjeros sin cédula) normalizado en MAYÚSCULAS |
| `BuscadorSurfistasGlobal` | `components/shared/BuscadorSurfistasGlobal.tsx` | Búsqueda global en tiempo real de surfistas por nombre, apellido, procedencia y documento para cualquier federación |
| `ServicioPuntuacionVivo` | `lib/services/ServicioPuntuacionVivo.ts` | Motor central de puntuación de olas e heats desde `/jurado/[evento]` o `/panel/juez` con bloqueo de conflicto juez-surfista y SSE instantánea |
| `ServicioEliminacionAdmin` | `lib/services/ServicioEliminacionAdmin.ts` | Eliminación definitiva en cascada segura (clientes, usuarios, jurados, surfistas y eventos) con limpieza R2 |
| `ReproductorTransmisionesVivo` | `components/public/ReproductorTransmisionesVivo.tsx` | Reproductor único o multipantalla (YouTube, Instagram y TikTok) sin recarga |

---

## 4. Tokens de Diseño Activos
- **Paleta:** Océano Marino (`ocean-marino`)
- **Fondo:** `#e8f1f5` (Espuma) / `#ffffff` (Superficies)
- **Océano:** `#0a1f3c` (Header, Footer, Títulos)
- **Arena:** `#f4e9d4` (Tarjetas cálidas)
- **Acento primario:** `#f5b942` (Sol) y `#ec3d45` (Coral En Vivo)
- **Tipografías:** `Poppins` (Display) + `Inter` (Body) + `JetBrains Mono` (Puntajes/Referencias)
