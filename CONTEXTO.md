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
├── (public)/          # Portal público sin login: landing, eventos (5 pestañas), surfistas, clubes, buscar, planes
├── (auth)/            # Login (Credentials + Google + Demo), registro gratuito, cambio forzado de clave
├── (panel)/           # Panel privado protegido por rol (SUPER_ADMIN, ADMIN_CLIENTE, ORGANIZADOR, JUEZ, LECTOR, DEMO)
├── api/               # Auth, tasa BCV, podio SSE, generación PDFs, cron diario, health
├── globals.css        # Tokens cromáticos Ocean/Sand/Sun/Coral, curvas Emil Kowalski, Scroll Craft, Drawer móvil
├── not-found.tsx      # Página 404 personalizada
└── error.tsx          # Página 500 personalizada

tests/
├── unit/              # Pruebas de reglas SaaS y lógica deportiva (Vitest)
└── e2e/               # Flujos responsive y accesibles en navegador real (Playwright)
playwright.config.ts   # Configuración Chromium y servidor local para E2E
components/
├── ui/                # Primitivos accesibles (CampoContrasena con ojo obligatorio, ModalConfirmacion, ToastProvider)
├── shared/            # HeaderPublico (con Navigation Drawer móvil), FooterPublico, ScrollReveal, TablaResponsive
├── public/            # PodioEnVivo (SSE), CronogramaPanel, SeriesAcordeon, ProgresionCuadro, PuntajesAcordeon
└── panel/             # PanelShell, ModalPagosTemporada (2 tarjetas + BCV), SuperAdminCrud, JuezCaptura
db/
├── schema/            # auth.ts, tenants.ts, eventos.ts, surfistas.ts, competicion.ts, index.ts
├── client.ts          # Conexión libSQL + Drizzle
└── seed.ts            # Semilla SUPER_ADMIN, usuario demo, disciplinas, config global y evento demo exclusivo
lib/
├── services/          # Clases POO: ServicioBase, ServicioAuditoria, ServicioTasaBcv, ServicioConfiguracion, ServicioSuscripciones
├── surf/              # Lógica deportiva: sorteo-series.ts, progresion.ts, puntajes.ts, podio.ts, cronograma.ts
├── queries/           # Consultas aisladas por tenant (y eventos demo exclusivos)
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
| `ModalPagosTemporada` | `components/panel/ModalPagosTemporada.tsx` | Modal con 2 tarjetas (Pago Móvil VE / USDT ERC-20), copiar todo, BCV y reporte |

---

## 4. Tokens de Diseño Activos
- **Paleta:** Océano Marino (`ocean-marino`)
- **Fondo:** `#e8f1f5` (Espuma) / `#ffffff` (Superficies)
- **Océano:** `#0a1f3c` (Header, Footer, Títulos)
- **Arena:** `#f4e9d4` (Tarjetas cálidas)
- **Acento primario:** `#f5b942` (Sol) y `#ec3d45` (Coral En Vivo)
- **Tipografías:** `Poppins` (Display) + `Inter` (Body) + `JetBrains Mono` (Puntajes/Referencias)
