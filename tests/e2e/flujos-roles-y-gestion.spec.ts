import { expect, test } from "@playwright/test";
import { createClient } from "@libsql/client";
import { firmarGooglePendiente } from "@/lib/auth/google-pendiente";

const QA_DB_URL = process.env.QA_DB_URL ?? "file:/tmp/surf-qa-local.db";

async function iniciarSesionUi(
  page: import("@playwright/test").Page,
  usuario: string,
  clave: string,
  selectorTitulo?: string
) {
  await page.goto("/login");
  if (selectorTitulo) {
    await page.getByRole("radio", { name: new RegExp(selectorTitulo, "i") }).click();
  }
  await page.getByLabel(/Correo o usuario/i).fill(usuario);
  await page.getByLabel(/^Contraseña/i).fill(clave);
  await page.getByRole("button", { name: /Iniciar sesión/i }).click();
}

async function cerrarSesionUi(page: import("@playwright/test").Page) {
  const btnSalir = page.getByRole("button", { name: /Cerrar sesión/i }).first();
  await expect(btnSalir).toBeVisible();
  await btnSalir.click();
  await page.waitForURL(/\/login/);
}

test.describe.serial("Flujos críticos: RIF, Eliminación, Selector Auth, Google Onboarding y Perfiles Duales", () => {
  test("1. Registro y actualización de RIF en Federación / Independiente", async ({ page }) => {
    await page.goto("/registro?tipo=FEDERACION");

    await page.locator("#reg-nombre").fill("Carlos E2E");
    await page.locator("#reg-org").fill("Club Surf Quizandal E2E");
    await page.locator("#reg-tipo-org").selectOption("ORGANIZADOR_INDEPENDIENTE");
    await page.locator("#reg-rif").fill("j401234569");
    await page.locator("#reg-email").fill("club-rif-e2e@puertosurf.local");
    await page.getByLabel(/^Contraseña/i).fill("ClaveSegura2026");
    await page.getByLabel(/Confirmar contraseña/i).fill("ClaveSegura2026");

    await page.getByRole("button", { name: /Registrarme como/i }).click();
    await page.waitForURL(/\/panel\/cliente/);

    await expect(page.getByText("RIF: J-40123456-9")).toBeVisible();

    await page.getByRole("button", { name: /Editar RIF/i }).click();
    await page.locator("#cliente-rif-input").fill("j509876543");
    await page.getByRole("button", { name: /Guardar RIF/i }).click();

    await expect(page.getByText("RIF: J-50987654-3")).toBeVisible({ timeout: 10_000 });
    await cerrarSesionUi(page);
  });

  test("2. SUPER_ADMIN gestiona RIF, edita pagos y elimina definitivamente clientes/usuarios/surfistas", async ({ page }) => {
    await iniciarSesionUi(page, "herrejose@gmail.com", "01012023");
    await page.waitForURL(/\/cambiar-password/);

    await page.getByLabel(/Contraseña actual/i).fill("01012023");
    await page.getByLabel(/^Nueva contraseña/i).fill("AdminSeguro2026!");
    await page.getByLabel(/Confirmar contraseña/i).fill("AdminSeguro2026!");
    await page.getByRole("button", { name: /Guardar nueva contraseña/i }).click();
    await page.waitForURL(/\/panel\/super-admin/);

    // Eliminar definitivamente el cliente creado en test 1
    await page.goto("/panel/super-admin/clientes");
    const filaCliente = page.locator("tr", { hasText: "Club Surf Quizandal E2E" });
    await expect(filaCliente).toContainText("J-50987654-3");
    await filaCliente.getByRole("button", { name: /^Eliminar/i }).click();
    await page.getByRole("button", { name: /Eliminar definitivamente/i }).click();
    await expect(page.locator("tr", { hasText: "Club Surf Quizandal E2E" })).toHaveCount(0);

    // Verificar en usuarios globales que la cuenta vinculada también se eliminó
    await page.goto("/panel/super-admin/perfiles");
    await expect(page.locator("tr", { hasText: "club-rif-e2e@puertosurf.local" })).toHaveCount(0);

    // Crear, editar y eliminar una declaración de pago en /panel/super-admin/pagos
    await page.goto("/panel/super-admin/pagos");
    await page.getByRole("button", { name: /Registrar pago manual/i }).click();
    await page.locator("#nuevo-pago-ref").fill("E2E-PAGO-001");
    await page.getByRole("button", { name: /Registrar declaración/i }).click();
    const filaPago = page.locator("tr", { hasText: "E2E-PAGO-001" });
    await expect(filaPago).toBeVisible();

    await filaPago.getByRole("button", { name: /Editar declaración E2E-PAGO-001/i }).click();
    await page.locator("#edit-pago-ref").fill("E2E-PAGO-EDITADO");
    await page.getByRole("button", { name: /Guardar cambios/i }).click();
    const filaPagoEditada = page.locator("tr", { hasText: "E2E-PAGO-EDITADO" });
    await expect(filaPagoEditada).toBeVisible();

    await filaPagoEditada.getByRole("button", { name: /Eliminar declaración E2E-PAGO-EDITADO/i }).click();
    await page.getByRole("button", { name: /Eliminar registro/i }).click();
    await expect(page.locator("tr", { hasText: "E2E-PAGO-EDITADO" })).toHaveCount(0);

    // Crear y eliminar definitivamente un surfista desde SUPER_ADMIN
    await page.goto("/panel/super-admin/surfistas");
    await page.getByRole("button", { name: /Nuevo surfista/i }).click();
    await page.locator("#sa-surf-doc-numero").fill("28999000");
    await page.locator('label:has-text("NOMBRES") + input').fill("JUAN");
    await page.locator('label:has-text("APELLIDOS") + input').fill("ELIMINABLE");
    await page.getByRole("button", { name: /GUARDAR SURFISTA/i }).click();
    const filaSurf = page.locator("tr", { hasText: "JUAN ELIMINABLE" });
    await expect(filaSurf).toBeVisible();
    await filaSurf.getByRole("button", { name: /^Eliminar$/i }).click();
    await page.getByRole("button", { name: /Eliminar definitivamente/i }).click();
    await expect(page.locator("tr", { hasText: "JUAN ELIMINABLE" })).toHaveCount(0);

    await cerrarSesionUi(page);
  });

  test("3. Selector /login respeta el rol real registrado y Google sin cuenta abre diálogo /completar-registro", async ({
    page,
    context,
  }) => {
    await page.goto("/login");
    await expect(page.getByRole("radiogroup", { name: /Selector de tipo de cuenta/i })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Federación/i })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Independiente/i })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Juez Oficial/i })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Surfista/i })).toBeVisible();

    // Selecciona Juez Oficial pero inicia con credenciales de surfista -> debe abrir /panel/surfista
    await iniciarSesionUi(page, "surfista", "surfista", "Juez Oficial");
    await page.waitForURL(/\/panel\/surfista/);
    await cerrarSesionUi(page);

    // Selecciona Surfista pero inicia con credenciales de federacion -> debe abrir /panel/cliente
    await iniciarSesionUi(page, "federacion", "federacion", "Surfista");
    await page.waitForURL(/\/panel\/cliente/);
    await cerrarSesionUi(page);

    // Sin cookie firmada válida, /completar-registro debe rechazar acceso
    await page.goto("/completar-registro");
    await expect(page.getByText(/Sesión temporal de Google expirada/i)).toBeVisible();

    // Con cookie manipulada, también debe rechazar
    await context.addCookies([
      {
        name: "ps_google_pendiente",
        value: "manipulado.invalido",
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    await page.goto("/completar-registro");
    await expect(page.getByText(/Sesión temporal de Google expirada/i)).toBeVisible();

    // Con cookie HMAC-SHA256 válida (identidad Google verificada sin cuenta previa)
    const tokenValido = firmarGooglePendiente({
      email: "nuevo-google-indep@gmail.com",
      nombre: "María Independiente",
      avatarUrl: null,
    });
    await context.addCookies([
      {
        name: "ps_google_pendiente",
        value: tokenValido,
        domain: "127.0.0.1",
        path: "/",
      },
    ]);

    await page.goto("/completar-registro");
    await expect(page.getByText(/¿Cómo deseas registrarte en Puerto Surf\?/i)).toBeVisible();
    await page.getByRole("radio", { name: /Organizador Independiente/i }).click();
    await page.locator("#cg-org").fill("Liga Independiente Google");
    await page.locator("#cg-rif").fill("j312345678");
    await page.getByRole("button", { name: /Completar registro e ingresar/i }).click();

    await page.waitForURL(/\/panel\/cliente/);
    await expect(page.getByText("RIF: J-31234567-8")).toBeVisible();
    await cerrarSesionUi(page);
  });

  test("4. Juez habilita su perfil de Surfista y queda bloqueado de juzgar sus propios heats", async ({
    page,
  }) => {
    await iniciarSesionUi(page, "juez", "juez");
    await page.waitForURL(/\/panel\/juez/);

    await page.goto("/panel/perfil");
    await expect(page.getByText(/Participar como Surfista/i)).toBeVisible();

    await page.locator("#juez-surf-doc-numero").fill("19111222");
    await page.locator("#juez-surf-dob").fill("1992-05-10");
    await page.locator("#juez-surf-estado").fill("LA GUAIRA");
    await page.getByRole("button", { name: /Habilitar mi perfil de Surfista/i }).click();
    await expect(page.getByText("Perfil de Surfista Activo")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("link", { name: /Mi perfil de Surfista/i }).first()).toBeVisible();

    await page.goto("/panel/surfista");
    await expect(page.getByText(/perfil dual de Juez \+ Surfista/i)).toBeVisible();

    // Vincular el surfista del juez en el heat de prueba 1 (dejando heat 2 libre) dentro de la DB QA local
    const dbClient = createClient({ url: QA_DB_URL });
    const surfRes = await dbClient.execute({
      sql: "SELECT id FROM surfistas WHERE usuario_id = ?",
      args: ["usr-juez-prueba"],
    });
    const surfistaId = String(surfRes.rows[0]?.id ?? "");
    expect(surfistaId.length).toBeGreaterThan(0);

    const heatsRes = await dbClient.execute(
      "SELECT h.id as heat_id, ec.evento_id, ec.categoria_id, e.slug as evento_slug FROM heats h JOIN eventos_categorias ec ON ec.id = h.evento_categoria_id JOIN eventos e ON e.id = ec.evento_id WHERE e.solo_demo = 0 ORDER BY h.numero ASC LIMIT 2"
    );
    expect(heatsRes.rows.length).toBeGreaterThanOrEqual(2);
    const heatConflictoId = String(heatsRes.rows[0].heat_id);
    const heatLibreId = String(heatsRes.rows[1].heat_id);
    const eventoId = String(heatsRes.rows[0].evento_id);
    const categoriaId = String(heatsRes.rows[0].categoria_id);
    const eventoSlug = String(heatsRes.rows[0].evento_slug);

    const inscId = `insc-juez-dual-${Date.now()}`;
    await dbClient.execute({
      sql: "INSERT INTO inscripciones (id, evento_id, surfista_id, categoria_id, dorsal, estado) VALUES (?, ?, ?, ?, '99', 'ACTIVO')",
      args: [inscId, eventoId, surfistaId, categoriaId],
    });
    await dbClient.execute({
      sql: "INSERT INTO heat_surfistas (id, heat_id, inscripcion_id, posicion_salida, color) VALUES (?, ?, ?, 5, 'BLANCO')",
      args: [`hs-juez-dual-${Date.now()}`, heatConflictoId, inscId],
    });

    await page.goto("/panel/juez");
    await expect(page.getByText(/Compites aquí · Inhabilitado como juez/i).first()).toBeVisible();

    await page.goto(`/panel/juez/heats/${heatConflictoId}`);
    await expect(page.getByText(/no puedes ser tu propio juez/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Guardar ola|Actualizar ola/i })).toBeDisabled();

    // Verifica que la API también bloquea con HTTP 403 el heat propio
    const hsRow = await dbClient.execute({
      sql: "SELECT id FROM heat_surfistas WHERE heat_id = ? LIMIT 1",
      args: [heatConflictoId],
    });
    const apiRes = await page.request.post(`/api/eventos/${eventoSlug}/jurado/puntajes`, {
      data: {
        accion: "GUARDAR_OLA",
        heatId: heatConflictoId,
        heatSurfistaId: String(hsRow.rows[0].id),
        numero: 1,
        puntaje: 7.5,
      },
    });
    expect(apiRes.status()).toBe(403);
    const apiJson = await apiRes.json();
    expect(apiJson.codigo).toBe("CONFLICTO_JUEZ_SURFISTA");

    // El otro heat sin participación del juez sigue operativo
    await page.goto(`/panel/juez/heats/${heatLibreId}`);
    await expect(page.getByText(/no puedes ser tu propio juez/i)).toHaveCount(0);

    await cerrarSesionUi(page);
  });

  test("5. Surfista solicita ascenso a Juez y únicamente SUPER_ADMIN puede aprobarlo", async ({
    page,
  }) => {
    await iniciarSesionUi(page, "surfista", "surfista");
    await page.waitForURL(/\/panel\/surfista/);

    await page
      .getByPlaceholder(/Describe tu experiencia como competidor/i)
      .fill("Campeona regional con capacitación en reglamento oficial de olas.");
    await page.getByRole("button", { name: /Enviar solicitud al Super Administrador/i }).click();
    await expect(page.getByText("Solicitud PENDIENTE")).toBeVisible({ timeout: 10_000 });

    // Confirmar que el surfista no puede abrir paneles de juez o super-admin
    await page.goto("/panel/juez");
    await expect(page).not.toHaveURL(/\/panel\/juez/);
    await page.goto("/panel/super-admin/jurados");
    await expect(page).not.toHaveURL(/\/panel\/super-admin\/jurados/);

    await cerrarSesionUi(page);

    // SUPER_ADMIN aprueba el ascenso a Juez Oficial
    await iniciarSesionUi(page, "herrejose@gmail.com", "AdminSeguro2026!");
    await page.waitForURL(/\/panel\/super-admin/);
    await expect(page.getByText(/solicitud\(es\) pendiente\(s\)/i)).toBeVisible();

    await page.goto("/panel/super-admin/jurados");
    await page.getByRole("button", { name: /Aprobar como Juez/i }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: /^Aprobar como Juez$/i }).click();
    await expect(page.getByText("APROBADA").first()).toBeVisible({ timeout: 10_000 });
    await cerrarSesionUi(page);

    // Al volver a iniciar sesión, surfista entra como JUEZ conservando acceso a su perfil de Surfista
    await iniciarSesionUi(page, "surfista", "surfista");
    await page.waitForURL(/\/panel\/juez/);
    await expect(page.getByRole("link", { name: /Mi perfil de Surfista/i }).first()).toBeVisible();
    await cerrarSesionUi(page);
  });
});
