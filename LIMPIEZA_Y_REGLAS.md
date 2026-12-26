# LIMPIEZA_Y_REGLAS.md — Higiene de Código, Ciberseguridad y Control de Duplicidad

> **Objetivo:** Evitar duplicidad, mantener comentarios en español, prohibir diálogos nativos, exigir botón de ojo en toda contraseña y validar calidad con Playwright y AppSec.

---

## 1. Reglas de Reutilización (POO)
- [x] Revisar `CONTEXTO.md` antes de crear módulos nuevos.
- [ ] Extraer lógica repetida a servicios en `lib/services/` o componentes en `components/`.
- [ ] Todos los comentarios y JSDoc/TSDoc están redactados en **español**.

## 2. Checklist de Limpieza y Seguridad de Código
- [ ] Sin importaciones sin usar ni archivos huérfanos.
- [ ] Sin `alert()`, `confirm()` o `prompt()` nativos de JavaScript.
- [ ] Todo `<input type="password">` usa `<CampoContrasena />` con botón de ojo funcional.
- [ ] `.env` y `.env.local` bloqueados en `.gitignore` (nunca versionados).
- [ ] Ninguna referencia prohibida ni secretos expuestos en el bundle cliente.

## 3. Checklist Visual, SEO y Responsive
- [ ] Paleta Océano Marino coherente (`#0a1f3c`, `#e8f1f5`, `#f4e9d4`, `#f5b942`, `#ec3d45`).
- [ ] `public/favicon.svg`, `public/apple-touch-icon.png`, `public/og-image.png`, `public/site.webmanifest`, `public/robots.txt`, `public/sitemap.xml` presentes.
- [ ] Navigation Drawer móvil off-canvas con backdrop, focus-trap y `Escape`.
- [ ] Sin desbordamiento horizontal en `390x844` ni `1440x900`.
- [ ] Páginas `404` y `500` diseñadas con la estética del sitio.

## 4. Checklist AppSec y QA Real
- [ ] Cabeceras HTTP de seguridad en `next.config.ts` (`CSP`, `HSTS`, `nosniff`, `DENY`, `Referrer-Policy`).
- [ ] Validación doble cliente + servidor con Zod en acciones y endpoints.
- [ ] `SUPER_ADMIN` con CRUD total y registro auditable (`antes` / `después`).
- [ ] Usuario `demo` / `demo` bloqueado para mutaciones y con ejemplos exclusivos.
- [ ] Validado en navegador real con Playwright (`npm run test:e2e`) + `npm run build` + `npm test` + `npm audit`.
- [x] Suite E2E Playwright inicial para Navigation Drawer móvil/escritorio (`tests/e2e/navigation-drawer.spec.ts`).
- [ ] Cambios respaldados en `avance`, `main` y `produccion` con `git push`.
