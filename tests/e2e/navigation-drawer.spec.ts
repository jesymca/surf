import { expect, test } from "@playwright/test";

const BOTON_MENU = 'button[data-drawer-abrir="true"]';
const DIALOGO_MENU = '[role="dialog"][aria-label="Menú de navegación"]';

/** Abre el portal público en un viewport de teléfono antes de cada flujo móvil. */
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
});

test("abre el menú móvil con semántica modal, foco inicial y scroll bloqueado", async ({ page }) => {
  const boton = page.locator(BOTON_MENU);
  const dialogo = page.locator(DIALOGO_MENU);

  await expect(boton).toHaveAttribute("aria-expanded", "false");
  await expect(boton).toHaveAttribute("aria-controls", "drawer-navegacion-movil");
  await boton.click();

  await expect(boton).toHaveAttribute("aria-expanded", "true");
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toHaveAttribute("aria-modal", "true");
  await expect(page.locator("body")).toHaveClass(/drawer-abierto/);
  await expect(dialogo.locator('a[href="/"]').first()).toBeFocused();
  await expect(page.locator("html")).toHaveJSProperty(
    "scrollWidth",
    await page.evaluate(() => window.innerWidth)
  );
});

test("mantiene el foco dentro del menú y lo devuelve al disparador al usar Escape", async ({ page }) => {
  const boton = page.locator(BOTON_MENU);
  const dialogo = page.locator(DIALOGO_MENU);
  await boton.click();
  await expect(dialogo).toBeVisible();

  const primerEnlace = dialogo.locator('a[href="/"]').first();
  const ultimoEnlace = dialogo.locator('a[href="/registro"]');
  await expect(primerEnlace).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(ultimoEnlace).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(primerEnlace).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
  await expect(boton).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("body")).not.toHaveClass(/drawer-abierto/);
  await expect(boton).toBeFocused();
});

test("cierra el menú al pulsar el backdrop", async ({ page }) => {
  const boton = page.locator(BOTON_MENU);
  await boton.click();
  await expect(page.locator(DIALOGO_MENU)).toBeVisible();

  await page.locator(".drawer-backdrop").click({ position: { x: 380, y: 400 } });

  await expect(page.locator(DIALOGO_MENU)).toBeHidden();
  await expect(boton).toHaveAttribute("aria-expanded", "false");
  await expect(boton).toBeFocused();
});

test("navega desde un enlace móvil y cierra el menú", async ({ page }) => {
  await page.locator(BOTON_MENU).click();
  const dialogo = page.locator(DIALOGO_MENU);
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("link", { name: "Iniciar sesión" }).click();

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator(BOTON_MENU)).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(DIALOGO_MENU)).toBeHidden();
});

test("muestra navegación horizontal y oculta el disparador en escritorio", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();

  await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Eventos" }).first()).toBeVisible();
  await expect(page.locator(BOTON_MENU)).toBeHidden();
  await expect(page.locator("html")).toHaveJSProperty(
    "scrollWidth",
    await page.evaluate(() => window.innerWidth)
  );
});
