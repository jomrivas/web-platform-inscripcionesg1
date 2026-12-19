// tests/e2e/specs/user/confirmar-cuenta.spec.ts
// Spec 007 — Confirmación de cuenta (E1–E5, A2, A3).
// Requiere Supabase local con enable_confirmations = true; el correo se lee
// en Mailpit.

import { test, expect } from '../../fixtures';
import { LoginPage } from '../../pages/LoginPage';
import { SignupPage } from '../../pages/SignupPage';
import {
  MENSAJE_CUENTA_CREADA,
  MENSAJE_ENLACE_VENCIDO,
  MENSAJE_REENVIADO,
} from '../../../../lib/confirmacion';
import { adminClient, deleteTestUser } from '../../utils/supabaseAdmin';
import { contarCorreos, esperarEnlaceCorreo, vaciarBuzon } from '../../utils/mailpit';

const USUARIO = {
  email: 'e2e.confirmar@gruposcout1.test',
  password: 'E2eConfirmar2027!',
};

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Confirmación de cuenta (spec 007)', () => {
  test.beforeAll(async () => {
    await deleteTestUser(adminClient(), USUARIO.email);
    await vaciarBuzon(USUARIO.email);
  });

  test.afterAll(async () => {
    await deleteTestUser(adminClient(), USUARIO.email);
    await vaciarBuzon(USUARIO.email);
  });

  test('E1–E5/A3: registro, reenvío y confirmación en otro navegador', async ({ page, browser }) => {
    // E1: la cuenta se crea sin iniciar sesión
    const signup = new SignupPage(page);
    await signup.goto();
    await signup.registrar(USUARIO.email, USUARIO.password);
    await expect(signup.status.first()).toHaveText(MENSAJE_CUENTA_CREADA);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    const primero = await esperarEnlaceCorreo(USUARIO.email);
    expect(primero.asunto).toBe('Confirma tu cuenta – Grupo Scout No. 1');
    expect(primero.enlace).toContain('/auth/confirm?token_hash=');
    expect(primero.enlace).toContain('type=signup');

    // E4: ingresar sin confirmar ofrece reenviar
    const login = new LoginPage(page);
    await login.goto();
    await login.login(USUARIO.email, USUARIO.password);
    await expect(page.getByRole('main').getByRole('alert')).toContainText('confirm');
    const reenviar = page.getByRole('button', { name: /Reenviar correo/ });
    await expect(reenviar).toBeEnabled();

    // E5: mensaje neutro y espera de 60 s
    await vaciarBuzon(USUARIO.email);
    await reenviar.click();
    await expect(page.getByRole('main').getByRole('status')).toHaveText(MENSAJE_REENVIADO);
    await expect(reenviar).toBeDisabled();
    await expect(reenviar).toContainText(' s)');
    await expect.poll(() => contarCorreos(USUARIO.email), { timeout: 20_000 }).toBe(1);
    const { enlace } = await esperarEnlaceCorreo(USUARIO.email);

    // E2/A3: el enlace se abre en otro contexto y entra al inicio
    const movil = await browser.newContext();
    const movilPage = await movil.newPage();
    await movilPage.goto(enlace);
    await expect(movilPage).toHaveURL(/\/dashboard$/);

    // E3: el mismo enlace ya no sirve
    const tarde = await browser.newContext();
    const tardePage = await tarde.newPage();
    await tardePage.goto(enlace);
    await expect(tardePage).toHaveURL(/\/login\?enlace=vencido/);
    await expect(tardePage.getByRole('main').getByRole('alert')).toContainText(MENSAJE_ENLACE_VENCIDO);

    // Con la cuenta confirmada, el ingreso normal funciona
    await login.loginAndWaitForDashboard(USUARIO.email, USUARIO.password);

    await Promise.all([movil.close(), tarde.close()]);
  });

  test('R1: un type desconocido en /auth/confirm lleva a /login?enlace=vencido', async ({ page }) => {
    await page.goto('/auth/confirm?token_hash=x&type=invite');
    await expect(page).toHaveURL(/\/login\?enlace=vencido/);
  });
});
