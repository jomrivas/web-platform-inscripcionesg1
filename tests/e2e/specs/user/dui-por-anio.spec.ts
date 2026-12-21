// tests/e2e/specs/user/dui-por-anio.spec.ts
// Spec 008 — Una ficha de adulto vigente por DUI y por año (E1–E6, R1–R5).
// E1–E3 por la API con la sesión del usuario de pruebas; E4–E6 y la carrera
// directamente en la base con el cliente de servicio (R3: la regla vive en la BD).

import { test, expect } from '../../fixtures';
import { E2E_PREFIX, TEST_USER, duiUnico } from '../../utils/testData';
import { adminClient, findUserByEmail } from '../../utils/supabaseAdmin';

const MENSAJE = 'Ya hay una ficha de adulto vigente con el DUI';
const ANIO = new Date().getFullYear();

function fichaMinima(dui: string) {
  return {
    nombre_completo: `${E2E_PREFIX}DUI por año`,
    dui,
    email: 'e2e.dui@gruposcout1.test',
    fecha_nacimiento: '1990-01-01',
    telefono_celular: '7000-0000',
    firma_dirigente: 'data:image/png;base64,iVBORw0KGgo=',
    firma_tipo_dirigente: 'image',
  };
}

async function inscripcionesConDui(dui: string) {
  const { data, error } = await adminClient()
    .from('adult_forms')
    .select('inscription_id, inscriptions!inner(inscription_year, status)')
    .eq('dui', dui);
  if (error) throw error;
  return data ?? [];
}

test.describe('DUI por año (spec 008)', () => {
  test('E1/E2: el segundo envío del mismo DUI en el año da 409 en español y no deja huérfanos', async ({
    request,
  }) => {
    const dui = duiUnico();
    const r1 = await request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(dui) } });
    expect(r1.status()).toBe(201);

    const r2 = await request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(dui) } });
    expect(r2.status()).toBe(409);
    const body = await r2.json();
    expect(body.error).toContain(`${MENSAJE} ${dui} para ${ANIO}`);
    expect(body.details.dui[0]).toContain(MENSAJE);
    expect(JSON.stringify(body)).not.toMatch(/duplicate key|violates|23505/i);

    expect(await inscripcionesConDui(dui)).toHaveLength(1);
  });

  test('E3/E5: tras un rechazo se puede reenviar; reactivar la rechazada se bloquea', async ({ request }) => {
    const db = adminClient();
    const dui = duiUnico();
    const r1 = await request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(dui) } });
    expect(r1.status()).toBe(201);
    const { inscriptionId: primera } = await r1.json();

    // El admin la rechaza
    const { error: eRechazo } = await db
      .from('inscriptions')
      .update({ status: 'rejected', rejection_reason: 'Prueba E2E' })
      .eq('id', primera);
    expect(eRechazo).toBeNull();

    // E3: la ficha corregida entra
    const r2 = await request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(dui) } });
    expect(r2.status()).toBe(201);

    // E5: volver a aprobar la rechazada choca con la vigente
    const { error: eReactivar } = await db.from('inscriptions').update({ status: 'approved' }).eq('id', primera);
    expect(eReactivar?.code).toBe('23505');
    expect(eReactivar?.hint).toBe('dui_por_anio');
  });

  test('E4/E6: otro año sí; cambiar el DUI a uno vigente no', async ({ request }) => {
    const db = adminClient();
    const user = await findUserByEmail(db, TEST_USER.email);
    const dui = duiUnico();
    const r1 = await request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(dui) } });
    expect(r1.status()).toBe(201);

    // E4: el mismo DUI en el año siguiente se acepta
    const { data: sig, error: eIns } = await db
      .from('inscriptions')
      .insert({ user_id: user!.id, type: 'adulto', inscription_year: ANIO + 1, status: 'submitted' })
      .select()
      .single();
    expect(eIns).toBeNull();
    const { error: eFicha } = await db
      .from('adult_forms')
      .insert({ inscription_id: sig!.id, ...fichaMinima(dui) });
    expect(eFicha).toBeNull();

    // E6: otra ficha del año actual no puede tomar ese DUI
    const otroDui = duiUnico();
    const r2 = await request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(otroDui) } });
    expect(r2.status()).toBe(201);
    const { inscriptionId: segunda } = await r2.json();
    const { error: eCambio } = await db.from('adult_forms').update({ dui }).eq('inscription_id', segunda);
    expect(eCambio?.code).toBe('23505');
    expect(eCambio?.hint).toBe('dui_por_anio');
  });

  test('R3: dos envíos simultáneos con el mismo DUI → solo uno entra', async ({ request }) => {
    const dui = duiUnico();
    const [a, b] = await Promise.all([
      request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(dui) } }),
      request.post('/api/inscriptions', { data: { type: 'adulto', formData: fichaMinima(dui) } }),
    ]);
    expect([a.status(), b.status()].sort()).toEqual([201, 409]);
    expect(await inscripcionesConDui(dui)).toHaveLength(1);
  });
});
