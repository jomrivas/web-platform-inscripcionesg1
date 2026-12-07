// tests/e2e/pages/RecuperarPage.ts — spec 006
import { Locator, Page, expect } from '@playwright/test';

export class RecuperarPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly submitButton: Locator;
  readonly status: Locator;
  readonly alert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.locator('input[name="email"]');
    this.submitButton = page.getByRole('button', { name: 'Enviar enlace' });
    this.status = page.getByRole('main').getByRole('status');
    this.alert = page.getByRole('main').getByRole('alert');
  }

  async goto() {
    await this.page.goto('/recuperar');
    await expect(this.submitButton).toBeVisible();
  }

  async pedirEnlace(email: string) {
    await expect(this.submitButton).toBeEnabled();
    await this.emailInput.fill(email);
    await this.submitButton.click();
    await expect(this.status).toBeVisible();
  }
}
