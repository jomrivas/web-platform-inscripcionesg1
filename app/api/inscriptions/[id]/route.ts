// app/api/inscriptions/[id]/route.ts
// PATCH — aceptar/rechazar inscripción (solo admin)
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { adultoSchema, beneficiarioSchema } from '@/lib/validators';
import {
  MENSAJE_REACTIVAR_DUPLICADO,
  esDuiDuplicadoPorAnio,
  mensajeDuiDuplicado,
} from '@/lib/duiPorAnio';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/** Cliente con la sesión del admin (spec 009): RLS decide y los triggers de
 *  auditoría registran auth.uid() como autor del cambio. */
function clienteDelAdmin(token: string) {
  return createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function requireAdmin(request: NextRequest) {
  const authHeader = request.headers.get('Authorization');
  const cookieToken =
    request.cookies.get('sb-access-token')?.value ||
    request.cookies.get('sb-localhost-auth-token')?.value;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const token = bearer || cookieToken;
  if (!token) return null;

  const userClient = createClient(supabaseUrl, anonKey);
  const {
    data: { user },
  } = await userClient.auth.getUser(token);
  if (!user) return null;

  const adminDb = createClient(supabaseUrl, serviceKey);
  const { data: roleData } = await adminDb
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .single();
  if (!roleData || roleData.role !== 'admin') return null;
  return { user, token };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'ID requerido' }, { status: 400 });
  }

  const body = await request.json();
  const { status, rejection_reason } = body;

  // Estados: draft (borrador), submitted (pendiente), approved (aprobado), rejected
  if (!['draft', 'submitted', 'approved', 'rejected'].includes(status)) {
    return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
  }
  if (status === 'rejected' && !rejection_reason?.trim()) {
    return NextResponse.json(
      { error: 'El motivo de rechazo es requerido' },
      { status: 400 }
    );
  }

  // Con la sesión del admin: el trigger inscriptions_audit registra quién (spec 009, E1)
  const { data, error } = await clienteDelAdmin(admin.token)
    .from('inscriptions')
    .update({
      status,
      rejection_reason: status === 'rejected' ? rejection_reason.trim() : null,
    })
    .eq('id', id)
    .select()
    .single();

  // Spec 008, R5: reactivar una ficha rechazada cuyo DUI ya tiene otra vigente
  if (esDuiDuplicadoPorAnio(error)) {
    return NextResponse.json({ error: MENSAJE_REACTIVAR_DUPLICADO }, { status: 409 });
  }
  if (error) {
    return NextResponse.json(
      { error: 'Error al actualizar: ' + error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, inscription: data });
}

// GET — leer una inscripción con su ficha (dueño o admin)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    supabaseUrl,
    anonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {},
      },
    }
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const { id } = await params;
  const adminDb = createClient(supabaseUrl, serviceKey);

  const { data: inscription, error } = await adminDb
    .from('inscriptions')
    .select('id, user_id, type, inscription_year, status, rejection_reason, submitted_at, created_at')
    .eq('id', id)
    .single();
  if (error || !inscription) {
    return NextResponse.json(
      { error: 'Inscripción no encontrada' },
      { status: 404 }
    );
  }

  const { data: roleData } = await adminDb
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .single();
  const isAdmin = roleData?.role === 'admin';
  const isOwner =
    (inscription as { user_id: string }).user_id === user.id;
  if (!isAdmin && !isOwner) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  const table =
    (inscription as { type: string }).type === 'adulto'
      ? 'adult_forms'
      : 'beneficiary_forms';
  const { data: form } = await adminDb
    .from(table)
    .select('*')
    .eq(
      'inscription_id',
      (inscription as { id: string }).id
    )
    .single();

  return NextResponse.json({ inscription, form: form ?? null });
}

// PUT — edición completa por admin (actualiza solo campos conocidos;
// columnas fuera del formulario se conservan)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const { id } = await params;
  const adminDb = createClient(supabaseUrl, serviceKey);

  const { data: inscription, error: inscError } = await adminDb
    .from('inscriptions')
    .select('id, type, inscription_year')
    .eq('id', id)
    .single();
  if (inscError || !inscription) {
    return NextResponse.json(
      { error: 'Inscripción no encontrada' },
      { status: 404 }
    );
  }

  const body = await request.json();
  const { formData } = body as { formData?: unknown };
  if (!formData || typeof formData !== 'object') {
    return NextResponse.json({ error: 'Datos incompletos' }, { status: 400 });
  }

  const type = (inscription as { type: string }).type;
  const parsed =
    type === 'adulto'
      ? adultoSchema.safeParse(formData)
      : beneficiarioSchema.safeParse(formData);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Datos inválidos',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const table = type === 'adulto' ? 'adult_forms' : 'beneficiary_forms';
  // Con la sesión del admin: el trigger de la ficha audita los campos cambiados (spec 009, E2)
  const { data: actualizadas, error: updError } = await clienteDelAdmin(admin.token)
    .from(table)
    .update(parsed.data)
    .eq('inscription_id', (inscription as { id: string }).id)
    .select('inscription_id');
  // Spec 008, E6: el DUI editado ya tiene otra ficha vigente ese año
  if (type === 'adulto' && esDuiDuplicadoPorAnio(updError)) {
    const mensaje = mensajeDuiDuplicado(
      (parsed.data as { dui: string }).dui,
      (inscription as { inscription_year: number }).inscription_year
    );
    return NextResponse.json({ error: mensaje, details: { dui: [mensaje] } }, { status: 409 });
  }
  if (updError) {
    return NextResponse.json(
      { error: 'Error al actualizar: ' + updError.message },
      { status: 500 }
    );
  }

  if (!actualizadas?.length) {
    return NextResponse.json({ error: 'No se pudo guardar la ficha' }, { status: 403 });
  }

  return NextResponse.json({ success: true });
}
