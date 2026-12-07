// tests/e2e/specs/user/recuperar-contrasena.spec.ts
// Spec 006 — Recuperar la contraseña por correo (A1, A2, A3, A6, A8).
// Requiere Supabase local: el correo se lee en Mailpit.

import { createClient } from '@supabase/supabase-js';
import { test, expect } from '../../fixtures';
import { LoginPage } from '../../pages/LoginPage';
import { RestablecerPage } from '../../pages/RestablecerPage';
import { MENSAJE_ENVIADO, MENSAJE_SESIONES } from '../../../../lib/recuperacion';
import { adminClient, deleteTestUser, ensureTestUser } from '../../utils/supabaseAdmin';
import { contarCorreos, esperarEnlaceRecuperacion, vaciarBuzon } from '../../utils/mailpit';

const USUARIO = {
  email: 'e2e.recuperar@gruposcout1.test',
  anterior: 'E2eAnterior123!',
  nueva: 'E2eNueva2027!',
};
const SIN_CUENTA = 'e2e.sin.cuenta@gruposcout1.test';

// Estas pruebas parten sin sesión
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Recuperar contraseña (spec 006)', () => {
  test.beforeAll(async () => {
    await ensureTestUser(adminClient(), USUARIO.email, USUARIO.anterior);
    await vaciarBuzon(USUARIO.email);
    await vaciarBuzon(SIN_CUENTA);
  });

  test.afterAll(async () => {
    await deleteTestUser(adminClient(), USUARIO.email);
    await vaciarBuzon(USUARIO.email);
  });

  test('A1/E1: el ingreso enlaza a recuperar y el mensaje no revela si la cuenta existe', async ({
    page,
    recuperarPage,
  }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
    await expect(page).toHaveURL(/\/recuperar$/);

    await recuperarPage.pedirEnlace(SIN_CUENTA);
    await expect(recuperarPage.status).toHaveText(MENSAJE_ENVIADO);
    expect(await contarCorreos(SIN_CUENTA)).toBe(0);
  });

  test('E5: /restablecer sin enlace lleva a /recuperar', async ({ page }) => {
    await page.goto('/restablecer');
    await expect(page).toHaveURL(/\/recuperar$/);
  });

  test('§4.1: una sesión iniciada con contraseña no puede marcarse como recuperación', async ({
    request,
  }) => {
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false },
    });
    const { data, error } = await anon.auth.signInWithPassword({
      email: USUARIO.email,
      password: USUARIO.anterior,
    });
    expect(error).toBeNull();
    const r = await request.post('/auth/recuperacion/sesion', {
      data: { access_token: data.session!.access_token, refresh_token: data.session!.refresh_token },
    });
    expect(r.status()).toBe(401);
    expect(r.headers()['set-cookie'] ?? '').not.toContain('g1_recuperacion=1');
  });

  test('E2/E3/E4/A3/A8: flujo completo con el enlace abierto en otro navegador', async ({
    browser,
    page,
    recuperarPage,
  }) => {
    // Sesión previa en "otro dispositivo" (para A8)
    const otro = await browser.newContext();
    const otroPage = await otro.newPage();
    await new LoginPage(otroPage).loginAndWaitForDashboard(USUARIO.email, USUARIO.anterior);

    // E1 con cuenta existente: mismo mensaje y llega el correo
    await recuperarPage.goto();
    await recuperarPage.pedirEnlace(USUARIO.email);
    await expect(recuperarPage.status).toHaveText(MENSAJE_ENVIADO);
    const { asunto, enlace } = await esperarEnlaceRecuperacion(USUARIO.email);
    // Con plantilla propia (§7.1) el enlace va a /auth/confirm; con la de
    // Supabase por defecto (§4.1), a /auth/v1/verify → /auth/recuperacion.
    if (enlace.includes('/auth/confirm')) {
      expect(asunto).toBe('Recupera tu contraseña – Grupo Scout No. 1');
    }

    // A3/E2: el enlace se abre en un contexto distinto del que lo pidió
    const movil = await browser.newContext();
    const movilPage = await movil.newPage();
    await movilPage.goto(enlace);
    await expect(movilPage).toHaveURL(/\/restablecer$/);
    const restablecer = new RestablecerPage(movilPage);

    // E4: validaciones sin abrir el modal
    await restablecer.llenar('corta1');
    await expect(restablecer.alert).toHaveText('La contraseña debe tener al menos 8 caracteres.');
    await expect(restablecer.aviso).toBeHidden();
    await restablecer.llenar(USUARIO.nueva, `${USUARIO.nueva}x`);
    await expect(restablecer.alert).toHaveText('Las contraseñas no coinciden.');
    await expect(restablecer.aviso).toBeHidden();

    // E4/A8: modal informativo con un solo botón y entrada al inicio
    await restablecer.llenar(USUARIO.nueva);
    await expect(restablecer.aviso).toBeVisible();
    await expect(restablecer.aviso).toContainText(MENSAJE_SESIONES);
    await expect(restablecer.aviso.getByRole('button')).toHaveCount(1);
    await restablecer.okButton.click();
    await expect(movilPage).toHaveURL(/\/dashboard/);

    // A8: la otra sesión quedó cerrada
    await otroPage.goto('/dashboard');
    await expect(otroPage).toHaveURL(/\/login/);

    // La contraseña nueva funciona y la anterior no
    const login = new LoginPage(page);
    await login.goto();
    await login.login(USUARIO.email, USUARIO.anterior);
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
    await login.loginAndWaitForDashboard(USUARIO.email, USUARIO.nueva);

    // E3: el mismo enlace ya no sirve
    const tarde = await browser.newContext();
    const tardePage = await tarde.newPage();
    await tardePage.goto(enlace);
    await expect(tardePage).toHaveURL(/\/recuperar\?enlace=vencido/);
    await expect(tardePage.getByRole('main').getByRole('alert')).toHaveText('El enlace venció o ya fue usado. Pide uno nuevo.');

    await Promise.all([otro.close(), movil.close(), tarde.close()]);
  });
});
