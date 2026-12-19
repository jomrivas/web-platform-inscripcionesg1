// tests/e2e/pages/SignupPage.ts — registro (spec 007)
import { Locator, Page, expect } from '@playwright/test';

export class SignupPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmInput: Locator;
  readonly submitButton: Locator;
  readonly status: Locator;
  readonly reenviarButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.locator('input[name="email"]');
    this.passwordInput = page.locator('input[name="new-password"]');
    this.confirmInput = page.locator('input[name="confirm-password"]');
    this.submitButton = page.getByRole('button', { name: 'Registrarme' });
    this.status = page.getByRole('main').getByRole('status');
    this.reenviarButton = page.getByRole('button', { name: /Reenviar correo/ });
  }

  async goto() {
    await this.page.goto('/signup');
    await expect(this.submitButton).toBeEnabled();
  }

  async registrar(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.confirmInput.fill(password);
    await this.submitButton.click();
  }
}
