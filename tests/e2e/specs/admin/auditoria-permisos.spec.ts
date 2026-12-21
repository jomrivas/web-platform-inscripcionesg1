// tests/e2e/specs/admin/auditoria-permisos.spec.ts
// Spec 009 — Auditoría confiable y permisos de escritura cerrados (E1–E6, H1–H5).

import { createClient } from '@supabase/supabase-js';
import { test, expect } from '../../fixtures';
import { E2E_PREFIX, TEST_USER, duiUnico } from '../../utils/testData';
import {
  adminClient,
  clienteConSesion,
  deleteTestUser,
  ensureAdminUser,
} from '../../utils/supabaseAdmin';

const ADMIN = { email: 'e2e.admin@gruposcout1.test', password: 'E2eAdmin2027!' };

function fichaMinima(dui: string, telefono = '7000-0000') {
  return {
    nombre_completo: `${E2E_PREFIX}Auditoría`,
    dui,
    email: 'e2e.auditoria@gruposcout1.test',
    fecha_nacimiento: '1990-01-01',
    telefono_celular: telefono,
    firma_dirigente: 'data:image/png;base64,iVBORw0KGgo=',
    firma_tipo_dirigente: 'image',
  };
}

async function auditoria(inscriptionId: string) {
  const { data, error } = await adminClient()
    .from('audit_log')
    .select('admin_id, action, record_type, old_values, new_values')
    .eq('record_id', inscriptionId)
    .order('timestamp');
  if (error) throw error;
  return data ?? [];
}

test.describe('Auditoría y permisos (spec 009)', () => {
  let adminId: string;

  test.beforeAll(async () => {
    adminId = await ensureAdminUser(adminClient(), ADMIN.email, ADMIN.password);
  });

  test.afterAll(async () => {
    await deleteTestUser(adminClient(), ADMIN.email);
  });

  test('H3/H4 (E4): la familia no puede aprobarse ni crear o editar fichas por REST', async ({ request }) => {
    const r = await request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(duiUnico()) } });
    expect(r.status()).toBe(201);
    const { inscriptionId } = await r.json();
    const familia = await clienteConSesion(TEST_USER.email, TEST_USER.password);

    // Aprobarse a sí misma: 0 filas, el estado no cambia
    const { data: upd } = await familia.client
      .from('inscriptions')
      .update({ status: 'approved' })
      .eq('id', inscriptionId)
      .select();
    expect(upd ?? []).toHaveLength(0);
    const { data: real } = await adminClient().from('inscriptions').select('status').eq('id', inscriptionId).single();
    expect(real!.status).toBe('submitted');

    // Crear una inscripción ya aprobada: rechazado
    const { error: eIns } = await familia.client
      .from('inscriptions')
      .insert({ user_id: familia.userId, type: 'adulto', inscription_year: 2026, status: 'approved' });
    expect(eIns).not.toBeNull();

    // Editar la ficha por REST: 0 filas
    const { data: updFicha } = await familia.client
      .from('adult_forms')
      .update({ telefono_celular: '7999-9999' })
      .eq('inscription_id', inscriptionId)
      .select();
    expect(updFicha ?? []).toHaveLength(0);
  });

  test('H5 (E5): nadie escribe en la auditoría salvo los triggers', async () => {
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false },
    });
    const falso = { action: 'UPDATE', record_type: 'inscriptions', new_values: { status: 'approved' } };
    const { error: eAnon } = await anon.from('audit_log').insert(falso);
    expect(eAnon).not.toBeNull();

    const familia = await clienteConSesion(TEST_USER.email, TEST_USER.password);
    const { error: eFam } = await familia.client.from('audit_log').insert(falso);
    expect(eFam).not.toBeNull();
  });

  test('H1/H2 (E1–E3, E6): la auditoría registra quién y qué cambió, y el historial lo muestra', async ({
    request,
    browser,
  }) => {
    const dui = duiUnico();
    const r = await request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(dui) } });
    expect(r.status()).toBe(201);
    const { inscriptionId } = await r.json();

    const admin = await clienteConSesion(ADMIN.email, ADMIN.password);
    const headers = { Authorization: `Bearer ${admin.token}` };

    // E1: rechazar con motivo y luego aprobar
    const rech = await request.patch(`/api/inscriptions/${inscriptionId}`, {
      headers,
      data: { status: 'rejected', rejection_reason: 'Falta la foto' },
    });
    expect(rech.status()).toBe(200);
    const apr = await request.patch(`/api/inscriptions/${inscriptionId}`, { headers, data: { status: 'approved' } });
    expect(apr.status()).toBe(200);

    // E2: editar un solo campo
    const put = await request.put(`/api/inscriptions/${inscriptionId}`, {
      headers,
      data: { formData: fichaMinima(dui, '7111-1111') },
    });
    expect(put.status()).toBe(200);

    const filas = await auditoria(inscriptionId);
    // E3: el envío de la familia queda como sistema
    expect(filas.find((f) => f.record_type === 'inscriptions' && f.action === 'INSERT')?.admin_id).toBeNull();
    // E1: los cambios de estado llevan al admin
    const estados = filas.filter((f) => f.record_type === 'inscriptions' && f.action === 'UPDATE');
    expect(estados.map((f) => (f.new_values as { status: string }).status)).toEqual(['rejected', 'approved']);
    expect(estados.every((f) => f.admin_id === adminId)).toBe(true);
    // E2: solo el campo cambiado, con el admin como autor
    const edicion = filas.find((f) => f.record_type === 'adult_forms');
    expect(edicion?.admin_id).toBe(adminId);
    expect(Object.keys(edicion!.new_values as object)).toEqual(['telefono_celular']);
    expect(edicion!.old_values).toEqual({ telefono_celular: '7000-0000' });

    // E6: historial en la revisión admin
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Iniciar Sesión' })).toBeVisible();
    await page.locator('input[name="email"]').fill(ADMIN.email);
    await page.locator('input[name="password"]').fill(ADMIN.password);
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
    await page.waitForURL(/\/admin/);
    await page.goto(`/admin/inscripciones/${inscriptionId}`);
    const historial = page.getByRole('region', { name: 'Historial' });
    await expect(historial).toBeVisible();
    await expect(historial).toContainText('Envío');
    await expect(historial).toContainText('Sistema / familia');
    await expect(historial).toContainText('Rechazada');
    await expect(historial).toContainText('Motivo: Falta la foto');
    await expect(historial).toContainText('Aprobada');
    await expect(historial).toContainText('Ficha editada');
    await expect(historial).toContainText('telefono celular');
    await expect(historial).toContainText(ADMIN.email);
    await expect(historial).not.toContainText('7111-1111');
    await ctx.close();
  });
});
