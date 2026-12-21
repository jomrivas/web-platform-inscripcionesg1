-- Spec 009 — Auditoría confiable y permisos de escritura cerrados.
--
-- H3/H4: las familias ya no escriben directo (REST) en inscripciones ni fichas;
--        lo hacen solo por la API, que valida con Zod y usa la clave de servicio.
-- H5:    nadie escribe en audit_log salvo los triggers (SECURITY DEFINER).
-- H1/H2: los admins escriben con su propia sesión (la API usa su token), así
--        que los triggers registran auth.uid(); las ediciones de fichas se
--        auditan guardando solo los campos que cambiaron (C2).

-- ── H3: inscripciones ───────────────────────────────────────────────────────
drop policy if exists users_update_own_inscriptions on public.inscriptions;
drop policy if exists users_create_own_inscriptions on public.inscriptions;

-- ── H4: fichas ──────────────────────────────────────────────────────────────
drop policy if exists users_create_own_adult_forms on public.adult_forms;
drop policy if exists users_update_own_adult_forms on public.adult_forms;
drop policy if exists users_create_own_beneficiary_forms on public.beneficiary_forms;
drop policy if exists users_update_own_beneficiary_forms on public.beneficiary_forms;

drop policy if exists admins_update_adult_forms on public.adult_forms;
create policy admins_update_adult_forms on public.adult_forms
  for update using (
    (select r.role from public.user_roles r where r.user_id = auth.uid()) = 'admin'
  ) with check (
    (select r.role from public.user_roles r where r.user_id = auth.uid()) = 'admin'
  );

drop policy if exists admins_update_beneficiary_forms on public.beneficiary_forms;
create policy admins_update_beneficiary_forms on public.beneficiary_forms
  for update using (
    (select r.role from public.user_roles r where r.user_id = auth.uid()) = 'admin'
  ) with check (
    (select r.role from public.user_roles r where r.user_id = auth.uid()) = 'admin'
  );

-- Defensa en profundidad: sin privilegio de alta directa para clientes
revoke insert on public.inscriptions, public.adult_forms, public.beneficiary_forms from anon, authenticated;
revoke update, delete on public.inscriptions, public.adult_forms, public.beneficiary_forms from anon;

-- ── H5: audit_log ───────────────────────────────────────────────────────────
drop policy if exists system_create_audit_log on public.audit_log;
revoke insert, update, delete, truncate on public.audit_log from anon, authenticated;

-- ── H2: auditoría de ediciones de fichas (solo campos cambiados) ────────────
create or replace function public.audit_form_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
  v_antes jsonb := '{}'::jsonb;
  v_despues jsonb := '{}'::jsonb;
  v_campo text;
begin
  for v_campo in select jsonb_object_keys(v_new) loop
    if v_campo in ('updated_at', 'created_at') then
      continue;
    end if;
    if (v_old -> v_campo) is distinct from (v_new -> v_campo) then
      v_antes := v_antes || jsonb_build_object(v_campo, v_old -> v_campo);
      v_despues := v_despues || jsonb_build_object(v_campo, v_new -> v_campo);
    end if;
  end loop;

  if v_despues = '{}'::jsonb then
    return new;
  end if;

  -- record_id = la inscripción, para leer el historial completo de una ficha
  insert into public.audit_log (admin_id, action, record_type, record_id, old_values, new_values)
  values (auth.uid(), tg_op, tg_table_name, new.inscription_id, v_antes, v_despues);
  return new;
end;
$$;

drop trigger if exists adult_forms_audit on public.adult_forms;
create trigger adult_forms_audit
  after update on public.adult_forms
  for each row execute function public.audit_form_changes();

drop trigger if exists beneficiary_forms_audit on public.beneficiary_forms;
create trigger beneficiary_forms_audit
  after update on public.beneficiary_forms
  for each row execute function public.audit_form_changes();

revoke execute on function public.audit_form_changes() from public, anon, authenticated;

create index if not exists idx_audit_log_record on public.audit_log (record_id, "timestamp");
