// lib/historial.ts — Historial de una inscripción para la revisión admin (spec 009, E6).
// Se arma en el servidor: la auditoría se lee con la sesión del admin (RLS
// admins_see_audit_log) y los correos de los autores con la clave de servicio.
import { createClient as createAdminClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

export type EntradaHistorial = {
  id: string;
  fecha: string;
  autor: string;
  accion: string;
  detalle?: string;
};

type FilaAuditoria = {
  id: string;
  admin_id: string | null;
  action: string;
  record_type: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  timestamp: string;
};

const ESTADO: Record<string, string> = {
  approved: 'Aprobada',
  rejected: 'Rechazada',
  submitted: 'Devuelta a revisión',
  draft: 'Devuelta a borrador',
};

const AUTOR_SISTEMA = 'Sistema / familia';

/** «telefono_celular» → «telefono celular» (R4: solo nombres, sin valores; Q1). */
function nombreCampo(campo: string): string {
  return campo.replace(/_/g, ' ');
}

function describir(f: FilaAuditoria): { accion: string; detalle?: string } | null {
  if (f.record_type === 'inscriptions') {
    if (f.action === 'INSERT') return { accion: 'Envío' };
    if (f.action === 'DELETE') return { accion: 'Inscripción eliminada' };
    const antes = f.old_values?.status;
    const despues = f.new_values?.status;
    if (antes === despues) return null; // solo cambió la marca de tiempo u otro dato interno
    const accion = ESTADO[String(despues)] ?? `Estado: ${String(despues)}`;
    const motivo = f.new_values?.rejection_reason;
    return { accion, detalle: despues === 'rejected' && motivo ? `Motivo: ${String(motivo)}` : undefined };
  }
  const campos = Object.keys(f.new_values ?? {});
  return { accion: 'Ficha editada', detalle: campos.length ? campos.map(nombreCampo).join(', ') : undefined };
}

export async function leerHistorial(
  supabase: SupabaseClient,
  inscriptionId: string
): Promise<EntradaHistorial[]> {
  const { data, error } = await supabase
    .from('audit_log')
    .select('id, admin_id, action, record_type, old_values, new_values, timestamp')
    .eq('record_id', inscriptionId)
    .order('timestamp', { ascending: false });
  if (error || !data) return [];

  const filas = data as FilaAuditoria[];
  const ids = [...new Set(filas.map((f) => f.admin_id).filter(Boolean))] as string[];
  const correos = new Map<string, string>();
  if (ids.length) {
    const adminDb = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );
    await Promise.all(
      ids.map(async (id) => {
        const { data: u } = await adminDb.auth.admin.getUserById(id);
        if (u.user?.email) correos.set(id, u.user.email);
      })
    );
  }

  return filas.flatMap((f) => {
    const d = describir(f);
    if (!d) return [];
    return [
      {
        id: f.id,
        fecha: f.timestamp,
        autor: f.admin_id ? (correos.get(f.admin_id) ?? 'Admin') : AUTOR_SISTEMA,
        ...d,
      },
    ];
  });
}
