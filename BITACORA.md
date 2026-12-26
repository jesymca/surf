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
