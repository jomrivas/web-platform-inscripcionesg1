# 002 — Plan de promoción (A7) y prueba interna con dirigentes

Spec: `spec.md` (aprobada). Cubre A7 y deja listos A8–A10. **Ningún paso de
la fase 2 en adelante se ejecuta sin la aprobación explícita de Mauricio:
son destructivos o tocan `main`.**

## Estado al 2026-12-01

| Pieza | Estado |
|---|---|
| Código | `mauricio_dev` (`776f768`) con baseline, rediseño 005 y R9. `main` sin nada de esto |
| Supabase prod | `web-platform-g1` (`ltqjuwzbvgzejyvvwncb`, Postgres 17, ACTIVE_HEALTHY). Schema viejo con los defectos de §6. Q1: la única ficha es de prueba y se descarta |
| Vercel | `web-platform-inscripcionesg1.vercel.app`. El conector de Vercel no ve el proyecto en el equipo `jomrivas-projects`: está en otra cuenta o el conector no tiene acceso |
| Cuota Supabase | 2 de 2 proyectos gratis ocupados (`web-platform-g1`, `calendar-clan-maya-g1`) |

## Fase 1 — Preparación (sin riesgo)

1. **Acceso a Vercel:** confirmar la cuenta del proyecto y dar acceso al
   conector, o que Mauricio revise las variables desde el dashboard.
2. **Variables de entorno en Vercel (Production y Preview):**
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL` (URL pública, la usa el
   correo de confirmación de registro), `RESEND_API_KEY`, `RESEND_FROM_EMAIL`.
3. **Correos de Supabase Auth en producción:** el SMTP incluido en el plan
   gratuito tiene un límite muy bajo de correos por hora. Con varios
   dirigentes registrándose el mismo día, las confirmaciones se atascan. Ver Q-B.
4. **Respaldo de producción** antes de tocarla: schema y datos de `public`, y
   la lista de usuarios de `auth`. Se guarda fuera del repo (contiene correos).

## Fase 2 — Base de producción (destructiva, requiere aprobación)

5. Borrar los objetos de `public` del schema viejo: vista, tablas, funciones
   y triggers. `auth.users` no se toca: las cuentas existentes siguen.
6. Aplicar `0000_baseline.sql` como migración, para que quede en el historial
   de migraciones del proyecto (R5).
7. Asignar el rol `admin` a la cuenta real de Mauricio. En producción no se
   crean los usuarios `e2e.*`.
8. Verificar: `get_advisors` sin RLS sin políticas, vistas `SECURITY DEFINER`
   ni `search_path` mutable (A4); el trigger de auditoría registra (A6).

## Fase 3 — Aplicación

9. **Despliegue de vista previa** de `mauricio_dev` contra la base nueva.
   Prueba rápida: registro, ficha de beneficiario, ficha de adulto, aprobar y
   rechazar.
10. **Merge de `mauricio_dev` a `main`** (requiere aprobación: hoy `main` no
    se toca). Vercel despliega producción desde `main`.
11. Repetir la prueba rápida en producción → **A7 cumplido**.
12. Cerrar A8 (archivar `0001`–`0005` con nota), A9 y A10.

## Fase 4 — Prueba interna con dirigentes

13. Cada dirigente crea **su propia cuenta**. Ninguno usa cuentas compartidas
    ni las `e2e.*`.
14. **Datos ficticios para menores** (C2): las fichas de beneficiario de la
    prueba usan nombres inventados con el prefijo `PRUEBA_`. Las de adulto
    pueden ser reales si el dirigente se va a inscribir igual.
15. Guía corta para los dirigentes (qué probar y cómo reportar) y un canal de
    reportes.
16. **Limpieza antes de abrir a familias:** borrar las fichas `PRUEBA_` y las
    que los dirigentes marquen como de prueba. Las cuentas se conservan.

## Riesgos

- **`[PENDIENTE-1]` UNIQUE(dui) global.** En la prueba, dos dirigentes no
  pueden usar el mismo DUI de adulto. En 2028 impide la reinscripción de
  todos los adultos: hay que resolverlo antes del ciclo 2028, no antes de
  esta prueba.
- **Correo de confirmación de inscripción (Resend):** sin dominio
  verificado, el remitente de prueba solo entrega al dueño de la cuenta de
  Resend. El envío no bloquea la inscripción.
- **`audit_log` no registra qué admin aprobó** (hallazgo abierto). No bloquea
  la prueba; sí conviene antes de que haya volumen real.

## Preguntas que bloquean

| # | Pregunta | Decide | Estado |
|---|---|---|---|
| Q-A | ¿La prueba con dirigentes corre en producción, con limpieza antes de abrir a familias, o en un entorno aparte? | Mauricio | **resuelta 2026-12-01:** en producción, con limpieza antes de abrir a familias |
| Q-B | Correos de Auth para la prueba: ¿se desactiva la confirmación de correo o se configura SMTP propio (Resend)? | Mauricio | **resuelta 2026-12-01:** para la prueba con dirigentes se **desactiva** la confirmación. SMTP con Resend queda para el lanzamiento a familias, con el dominio `gruposcout1losintrepidos.com` (comprado por Mauricio) y el subdominio `inscripciones.` |
| Q-C | ¿En qué cuenta de Vercel está el proyecto? | Mauricio | **resuelta 2026-12-01:** en el equipo *Mauricio Rivas' projects* (Hobby). Conector reconectado: ya ve el proyecto `prj_4qfACkUJ45cnF9sYkWRfB96417Ug` |

## Verificación del 2026-12-01 (E6)

Producción sin cambios desde la extracción: `adult_forms` 74 columnas,
`beneficiary_forms` 110, `inscriptions` 9, `user_roles` 5, `audit_log` 8.
Datos: 1 inscripción de prueba, 1 ficha de adulto, 0 de beneficiarios,
1 rol, 0 filas de auditoría, 3 cuentas en `auth.users`.

## Vercel al 2026-12-01

- Variables que usa el código, presentes en Production y Preview:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, `RESEND_API_KEY`.
  Son de tipo *sensitive*: no se pueden leer, ni siquiera desde el dashboard.
  Que apunten a `web-platform-g1` se verifica después del despliegue
  (una cuenta creada en la app debe aparecer en `auth.users` de producción).
- Falta `RESEND_FROM_EMAIL`: el código usa `onboarding@resend.dev`, que solo
  entrega al dueño de la cuenta de Resend. No bloquea (el envío no es
  bloqueante).
- Sobran 13 variables de una integración de Supabase anterior
  (`SUPABASE_URL`, `POSTGRES_*`, `SUPABASE_JWT_SECRET`, etc., configuración
  `icfg_oMxd…`). El código no las usa; candidatas a la limpieza de la 004.
- Protección: *Standard Protection* (`all_except_custom_domains`). Las vistas
  previas piden iniciar sesión en Vercel; los dirigentes entran por el
  dominio de producción.
- El push del 1-dic generó un despliegue de vista previa de `mauricio_dev`
  (`READY`) que apunta a la base de producción con el schema viejo. Está
  protegido y no se usa.


## Fase 2 — ejecutada el 2026-12-01 (aprobada por Mauricio)

| Paso | Resultado |
|---|---|
| Respaldo | `respaldos/prod-2026-12-02.json` (fuera de git): 1 inscripción, 1 ficha de adulto, 1 rol, 3 cuentas |
| Inventario previo | 5 tablas, 1 vista, 2 funciones, 4 triggers, 14 políticas en `public`. Ningún trigger de `auth` dependía de `public` |
| Borrado | Una transacción: vista, tablas en cascada y funciones. `auth.users` intacto (3 cuentas) |
| Baseline | Aplicado como migración `20261202034626_baseline` con el contenido exacto de `0000_baseline.sql` |
| Equivalencia con local | **Las 8 huellas md5 coinciden** (columnas, constraints, índices, políticas, funciones, triggers, vista, RLS). Consulta en `respaldos/huella.sql` |
| Rol admin | `mauriciorivas00@gmail.com` → `admin` |
| Auditoría (A6) | En una transacción revertida: INSERT y UPDATE `submitted → approved` registrados. Sin datos residuales |
| `get_advisors` (A4) | Sin tablas con RLS sin política, sin vistas `SECURITY DEFINER`, sin `search_path` mutable |

### Avisos nuevos de `get_advisors`

- `audit_inscription_changes()` y `update_timestamp()` son `SECURITY DEFINER`
  y los roles `anon` y `authenticated` tienen `EXECUTE` sobre ellas (expuestas
  como RPC). Son funciones de trigger: llamadas fuera de un trigger fallan,
  así que el riesgo real es bajo. Corrección propuesta: migración que revoque
  `EXECUTE` a `public`, `anon` y `authenticated`.
- Protección de contraseñas filtradas desactivada en Auth (ya conocido, §6).

### Desfase de versión de la migración

El historial de producción registra `20261202034626_baseline`; el archivo del
repo es `0000_baseline.sql`. La CLI de Supabase los vería como migraciones
distintas. Corrección propuesta: renombrar el archivo a
`20261202034626_baseline.sql` (en local, `db reset` funciona igual).

### Corregido el 2026-12-01 (aprobado por Mauricio)

- `0000_baseline.sql` → `20261202034626_baseline.sql`. Las referencias
  anteriores a `0000_baseline.sql` en la spec y en este plan son históricas.
- Nueva migración `20261202043247_revoke_trigger_functions.sql`: quita
  `EXECUTE` a `public`, `anon` y `authenticated` sobre las dos funciones de
  trigger. Aplicada en producción y en local.
- Verificado en producción: `has_function_privilege` falso para `anon` y
  `authenticated`; un admin autenticado actualiza una inscripción y la
  auditoría lo registra **con su `admin_id`** (transacción revertida).
  `get_advisors` solo reporta la protección de contraseñas filtradas.
- Historial de migraciones local alineado con producción sin `db reset`
  (se conservan los datos de prueba locales).
