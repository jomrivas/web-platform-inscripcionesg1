// tests/e2e/pages/RestablecerPage.ts — spec 006
import { Locator, Page, expect } from '@playwright/test';

export class RestablecerPage {
  readonly page: Page;
  readonly passwordInput: Locator;
  readonly confirmInput: Locator;
  readonly submitButton: Locator;
  readonly alert: Locator;
  readonly aviso: Locator;
  readonly okButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.passwordInput = page.locator('input[name="password"]');
    this.confirmInput = page.locator('input[name="confirmPassword"]');
    this.submitButton = page.getByRole('button', { name: 'Guardar contraseña' });
    this.alert = page.getByRole('main').getByRole('alert');
    this.aviso = page.getByRole('dialog', { name: 'Aviso' });
    this.okButton = this.aviso.getByRole('button', { name: 'OK' });
  }

  async llenar(password: string, confirmacion = password) {
    // El botón se habilita cuando la página está hidratada
    await expect(this.submitButton).toBeEnabled();
    await this.passwordInput.fill(password);
    await this.confirmInput.fill(confirmacion);
    await this.submitButton.click();
  }
}
