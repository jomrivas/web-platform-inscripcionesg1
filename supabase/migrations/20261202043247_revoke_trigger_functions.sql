-- Las funciones de trigger no deben poder invocarse como RPC
-- (/rest/v1/rpc/...). Aviso 0028/0029 del linter de Supabase tras el baseline.
-- Los triggers siguen funcionando: Postgres no verifica EXECUTE al dispararlos.
revoke execute on function public.audit_inscription_changes() from public, anon, authenticated;
revoke execute on function public.update_timestamp() from public, anon, authenticated;
