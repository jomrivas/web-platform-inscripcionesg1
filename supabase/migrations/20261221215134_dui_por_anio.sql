-- Spec 008 — Una ficha de adulto vigente por DUI y por año (resuelve [PENDIENTE-1]).
--
-- R1  Para un mismo dui e inscription_year, como máximo una ficha de adulto
--     cuya inscripción esté en draft, submitted o approved.
-- R2  Las inscripciones rejected no cuentan.
-- R3  Se cumple en la base: inserción, cambio de dui o de inscripción en
--     adult_forms, y cambio de estado o de año en inscriptions.
--
-- Un pg_advisory_xact_lock por (dui, año) serializa dos envíos simultáneos:
-- el segundo espera al primero y, al seguir, su consulta ya ve la fila
-- confirmada (READ COMMITTED toma una instantánea nueva por sentencia).
-- La violación lanza SQLSTATE 23505 con HINT 'dui_por_anio'; la API lo
-- traduce a HTTP 409 con mensaje en español (R4).

alter table public.adult_forms drop constraint if exists adult_forms_dui_key;

-- ── Núcleo de la regla ──────────────────────────────────────────────────────
create or replace function public.exigir_dui_unico_por_anio(
  p_dui text,
  p_year integer,
  p_inscription_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('dui_por_anio:' || p_dui || ':' || p_year, 0));

  if exists (
    select 1
    from public.adult_forms af
    join public.inscriptions i on i.id = af.inscription_id
    where af.dui = p_dui
      and i.inscription_year = p_year
      and i.status <> 'rejected'
      and af.inscription_id <> p_inscription_id
  ) then
    raise exception using
      errcode = '23505',
      message = format('Ya hay una ficha de adulto vigente con el DUI %s para %s.', p_dui, p_year),
      hint = 'dui_por_anio';
  end if;
end;
$$;

-- ── Trigger en adult_forms: alta, cambio de dui o de inscripción ────────────
create or replace function public.validar_dui_adulto_por_anio()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_year integer;
  v_status text;
begin
  select inscription_year, status into v_year, v_status
  from public.inscriptions where id = new.inscription_id;

  if v_year is null or v_status = 'rejected' then
    return new;
  end if;

  perform public.exigir_dui_unico_por_anio(new.dui, v_year, new.inscription_id);
  return new;
end;
$$;

drop trigger if exists adult_forms_dui_por_anio on public.adult_forms;
create trigger adult_forms_dui_por_anio
  before insert or update of dui, inscription_id on public.adult_forms
  for each row execute function public.validar_dui_adulto_por_anio();

-- ── Trigger en inscriptions: reactivar una rechazada o cambiar de año ───────
create or replace function public.validar_inscripcion_dui_por_anio()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_dui text;
begin
  if new.type <> 'adulto' or new.status = 'rejected' then
    return new;
  end if;
  -- Solo importa si la ficha pasa a contar (sale de rejected) o cambia de año
  if old.status <> 'rejected' and old.inscription_year = new.inscription_year then
    return new;
  end if;

  select dui into v_dui from public.adult_forms where inscription_id = new.id;
  if v_dui is null then
    return new;
  end if;

  perform public.exigir_dui_unico_por_anio(v_dui, new.inscription_year, new.id);
  return new;
end;
$$;

drop trigger if exists inscriptions_dui_por_anio on public.inscriptions;
create trigger inscriptions_dui_por_anio
  before update of status, inscription_year on public.inscriptions
  for each row execute function public.validar_inscripcion_dui_por_anio();

-- Las funciones de trigger no se exponen como RPC (igual que 20261202043247)
revoke execute on function public.exigir_dui_unico_por_anio(text, integer, uuid) from public, anon, authenticated;
revoke execute on function public.validar_dui_adulto_por_anio() from public, anon, authenticated;
revoke execute on function public.validar_inscripcion_dui_por_anio() from public, anon, authenticated;
