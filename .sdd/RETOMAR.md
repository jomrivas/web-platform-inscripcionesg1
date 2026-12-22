# Dónde quedamos

**Última actualización:** 2026-12-21
**Rama de trabajo:** `mauricio_dev` — `main` solo con OK de Mauricio
**Producción:** `https://inscripciones.gruposcout1losintrepidos.org` — specs 002, 005–010
**Siguiente acción:** prueba con las fichas de los dirigentes. Ninguna spec en curso.

Este archivo se actualiza al dejar el proyecto, no al empezar.

> **Al retomar, revisar la rama primero.** GitHub Desktop abre el repo en la
> última rama seleccionada.

## 2026-12-21 — Spec 007 cerrada y producción limpia

- Correo propio activo: Resend + `inscripciones@gruposcout1losintrepidos.org`
  (NS `ns1-3.dnsowl.com`, NameSilo vía BanaHosting). *Confirm email* **activado**.
- Producción limpia: solo 2 cuentas (Mauricio y la Responsable, ambas admin),
  0 fichas, 0 auditoría. Respaldo previo `respaldos/prod-2026-12-21.json`.
- Pendientes antes de abrir a familias:
  - ~~`[PENDIENTE-1]` UNIQUE(dui) global~~ → resuelto por la **spec 008** (2026-12-21).
  - ~~Auditoría de ediciones de admin~~ → **spec 009** (también cierra permisos de
    escritura de familias y de `audit_log`).
  - ~~Vercel: 13 variables sobrantes~~ (integración de Supabase desinstalada, 2026-12-21).
  - ~~API key vieja de Resend~~ (revocada, 2026-12-21).
  - Protección de contraseñas filtradas (aviso del linter de Supabase).
  - Resend gratis: 100 correos/día; revisar volumen antes de marzo.
  - Outlook muestra «Unable to verify this link» (dominio nuevo, sin reputación).
    Vigilar si algún revisor de enlaces consume el token antes que la familia;
    si pasa, `/auth/confirm` con botón de confirmación (spec nueva).
  - ~~Subdominio `inscripciones.`~~ → **spec 010**: la plataforma vive en
    `https://inscripciones.gruposcout1losintrepidos.org`; `vercel.app` redirige (308).
    El DNS está en NameSilo (Gestión de DNS en BanaHosting), no en el cPanel.

## 2026-12-19 — Spec 007 (correo propio), F2 lista en local

- Dominio comprado: **`gruposcout1losintrepidos.org`** (antes los documentos
  decían `.com`). Al 19-dic aún no resolvía en DNS (estado *pendiente*).
- Spec 007 aprobada (Q1 remitente `inscripciones@…org`, Q2 raíz del dominio en
  Resend, Q3 subdominio `inscripciones.` después, Q4 se mantiene `/auth/recuperacion`).
- F2 hecha en `mauricio_dev`, **sin merge**: confirmación de cuenta con
  `token_hash`, reenviar correo, aviso con nombre escapado. E2E 17/18.
- **Riesgo:** Resend gratis = 100 correos/día (los recibidos cuentan). Revisar
  volumen antes de marzo.

## 2026-12-07 — Spec 006 (recuperar contraseña) en producción

- Producción usa la **plantilla por defecto** de Supabase (no se puede editar
  sin SMTP propio): enlace → `/auth/recuperacion` (flujo implícito, valida
  `amr` otp < 1 h). `/auth/confirm` + `supabase/templates/recuperar.html`
  quedan listos para F3 de la 007.
- Mínimo de contraseña 8 en producción (dashboard) y en local.
- Admin nuevo: la Responsable de grupo (`grupo01@scouts.org.sv`), cuenta propia.
  Su recuperación no le llega hasta tener SMTP propio: si la olvida,
  `scripts/cambiar-password.mjs`.
- Merges a `main`: `3bf01d1` y `66e0336`.

## 2026-12-01 — Promoción interna (plan de la 002, fases 1 y 2)

Detalle completo en `.sdd/specs/002-baseline-limpio/plan.md`.

- **Decisiones:** la prueba con dirigentes corre en producción, con limpieza
  antes de abrir a familias. Confirmación de correo **desactivada** para la
  prueba; SMTP con Resend queda para el lanzamiento, con el dominio
  `gruposcout1losintrepidos.org` (subdominio `inscripciones.`). *(Antes figuraba `.com`; el dominio comprado el 2026-12-19 es `.org`.)*
- **Producción reconstruida:** schema viejo borrado, baseline aplicado e
  idéntico a local (8 huellas md5). Migraciones en producción y en el repo:
  `20261202034626_baseline`, `20261202043247_revoke_trigger_functions`.
- **Respaldo previo:** `respaldos/prod-2026-12-02.json` (fuera de git).
- **Admin:** `mauriciorivas00@gmail.com`. Contraseña cambiada con
  `scripts/cambiar-password.mjs`.
- **Vista previa validada por Mauricio:** registro sin confirmación, ficha
  `PRUEBA_` y aprobación. En producción: 4 cuentas, 1 ficha aprobada, 2
  eventos de auditoría.
- **Supabase Auth:** Email provider activado, *Confirm email* apagado,
  Site URL = `https://web-platform-inscripcionesg1.vercel.app`.
- Mensajes de Supabase Auth traducidos (`lib/authErrors.ts`).

### ~~Pendiente antes del merge a `main`~~ (hecho el 2026-12-07, spec 006)

### Pendiente antes de abrir a familias

- Limpiar fichas `PRUEBA_` y las que marquen los dirigentes.
- SMTP propio con Resend en el dominio nuevo; reactivar *Confirm email* → **spec 007**.
- `[PENDIENTE-1]` UNIQUE(dui) global (bloquea reinscripción de adultos en 2028).
- Vercel: 13 variables sobrantes de una integración de Supabase anterior
  (`POSTGRES_*`, `SUPABASE_JWT_SECRET`…); `RESEND_FROM_EMAIL` no definida.
- Protección de contraseñas filtradas en Supabase Auth (aviso del linter).

## Cerrado el 2026-11-24 — spec 005 (rediseño UX/UI)

Tres etapas, un commit verificado cada una:

| Etapa | Commit | Qué |
|---|---|---|
| 1 | `5440764` | Tokens (decisión 0004), Nunito, íconos, componentes base |
| 2 | `07bb684` | Portada, ingreso, flujo de familias, fichas por pasos, R9 |
| 3 | `57922af` | Panel admin: barra lateral, resumen, listado, revisión |

- Enmienda del 24-nov: **correo obligatorio por cada tutor registrado** (R9) y
  textos fijos (*Inscripciones 2027*, *¡Siempre listos para servir!*,
  *miembro inscrito a la ASES*, *ordinaria: marzo*).
- Validado por Mauricio: navegación y firma con el dedo en iPhone; aprobar y
  rechazar con motivo desde el panel.
- E2E 11/12. La falla es `[PENDIENTE-1]`.

### Hallazgos nuevos

- ~~`inscription_year` partiría el ciclo marzo–febrero~~ **Resuelto el
  2026-12-01:** Mauricio confirma que el año de inscripción es el año
  calendario (enero–diciembre), que es lo que la app ya guarda. El periodo
  visible queda como *Inscripciones 2027*.
- **Las pruebas de envío fallan si la cuenta de prueba tiene fichas previas**, y
  la limpieza de la suite borra las fichas de esa cuenta. Pruebas manuales
  siempre con una cuenta propia.
- El listado admin conserva `confirm`/`prompt` para aprobar y rechazar desde la
  tabla; la revisión de la ficha ya usa un campo para el motivo.
- `src/bg_login_wpg1.jpeg` quedó sin uso → limpieza de la spec 004.

## A5 — verificación contra Supabase local

| Caso | Resultado | En producción |
|---|---|---|
| Alta de adulto | ✔ guardada (`POST 201`) | — |
| Tipo de ficha `nueva` | ✔ | ✗ rechazado por constraint |
| Rama en texto libre (`Clan Rover`) | ✔ | ✗ rechazado por constraint |
| Trasladar a `Hospital de Diagnostico` | ✔ | ✗ rechazado por constraint |
| Firma dibujada (dirigente) | ✔ | ✔ |
| Edición de la ficha desde el panel | ✔ carga | — |
| **Aprobar** desde el panel admin | ✔ `approved` | ✗ `approved` no existe en el constraint |
| `audit_log` | ✔ INSERT y UPDATE `submitted → approved` | ✗ vacío desde siempre |
| Estado civil `union_libre` desde la app | ✔ | ✗ |
| Alta de beneficiario (`caminantes_15_17`, dos tutores, dos firmas) | ✔ | — |
| Textareas guardados con espacios y una entrada por línea | ✔ `["Linea 1", "Linea 2"]` | ✗ |

**A1–A6 cumplidos.** Pendiente en spec 003: comprobar que un usuario normal que entra a `/admin` sea redirigido (las fichas del 20-nov se llenaron con la cuenta admin).

## Corregido el 2026-11-20

- **Campos "uno por línea" de la ficha de adulto** (Grupo familiar y los tres
  de Trayectoria Scout) no aceptaban espacios ni Enter: el textarea se pintaba
  desde el array ya limpio y cada `trim()`/`filter()` borraba lo que se
  tipeaba. Commit `d6548ff`, verificado tecleando con Playwright.
  Evidencia del daño: un intento previo guardó
  `"IMProgramaDeJovenesRamaRover2017"`, con los espacios comidos.

## Hallazgos abiertos

- **La auditoría no registra qué admin aprobó.** La fila `submitted → approved`
  queda con `admin_id` NULL ("sistema") porque el route handler escribe con
  `service_role`. C6 pide trazabilidad administrativa: el registro existe pero
  no dice quién. Candidato a spec.
- Candidatos a spec 004: indicador visible de a qué base está conectada la app;
  `UNIQUE(dui)` global que impide reinscribirse al año siguiente
  (`[PENDIENTE-1]` del baseline); fechas `timestamp` sin zona horaria.

## Entorno local

- `npx supabase start` (Docker Desktop abierto) · `npm run dev`
- **Probar desde el teléfono en la red local:** en PowerShell,
  `$env:NEXT_PUBLIC_SUPABASE_URL='http://<IP>:55321'; npm run dev` y abrir
  `http://<IP>:3000`. La IP debe estar en `allowedDevOrigins` de
  `next.config.ts` (hoy `192.168.1.44`; cambia si el router asigna otra).
- `npm run db:reset` resetea y recrea usuarios:
  `e2e.formularios@gruposcout1.test` / `E2eTest123!` (user) ·
  `e2e.admin@gruposcout1.test` / `E2eAdmin123!` (admin)
- `.env.local` → local · `.env.production.local` → producción
- Claude opera Docker, Supabase, npm, git y Playwright vía Desktop Commander.
  Push solo cuando Mauricio lo pide.

## Pendiente para promover (A7)

**Q2 resuelta:** sobre `web-platform-g1`. La ficha de prueba de producción se
puede borrar (Q1). Ojo: el baseline usa `create table if not exists`, así que
aplicado sobre las tablas existentes no corregiría nada; hay que partir de una
base limpia. Plan a presentar antes de ejecutar.

---

## Histórico

## Lo cerrado el 2026-11-07

### Niebla de git: resuelta
`.gitattributes` con `* text=auto eol=lf` y `core.autocrlf=false`. Los 36 archivos
que aparecían modificados sin un solo cambio real de contenido (CRLF vs LF por
Windows + OneDrive) desaparecieron. `git status` vuelve a decir la verdad.

También se quitó un `.git/rebase-merge/` **vacío**, fantasma del `pull --rebase`
del 4 de octubre que sí había terminado bien. Git no pudo borrar su propio
directorio porque OneDrive se lo impedía, y eso hacía fallar **cualquier** comando
git con *"cannot switch branch while rebasing"*.

### Spec 001 (A2): respondida, y el resultado define la 002

**Producción y `supabase/migrations/` son dos sistemas distintos.**

| Objeto | Migraciones `0001`->`0005` | Producción |
|---|---|---|
| `adult_forms` | 41 columnas | **74** |
| `beneficiary_forms` | ~40 columnas | **110** |
| `inscriptions` | sin `updated_at` | con `updated_at` |
| `user_roles` | sin `updated_at` | con `updated_at` |
| `audit_log` | `inscription_id`, `created_at` | `record_type`, `record_id`, `timestamp`; sin `inscription_id` |
| Trigger auditoría | `trg_inscriptions_audit` -> `log_inscription_change()` | `inscriptions_audit` -> `audit_inscription_changes()` |
| Trigger timestamp | no existe | `update_inscriptions_timestamp` -> `update_timestamp()` |

Aplicar las migraciones desde cero **falla**: la `0002` referencia
`inscriptions.updated_at`, que la `0001` nunca crea. Q2 quedó contestada por las
propias migraciones — sus encabezados dicen "Aplica en Supabase Dashboard > SQL
Editor", y la `0004` describe "la base viva" con constraints sobre columnas que la
`0001` no declara. El schema se construyó en el editor; las migraciones son notas.

### Resueltos por el historial de git, sin trabajo pendiente

| Hallazgo | Resolución |
|---|---|
| A2 código — ¿`aprobar/rechazar` completo? | Implementado en `70430d3` |
| B3 — ¿export Excel/PDF real o disfrazado? | Real, en `70430d3` |
| C2 — ¿`.env.local` versionado? | No. Cubierto por `.gitignore:41` (`.env*`) |

## La ventana que hay que aprovechar

```
inscriptions:       1 fila  (adulto, submitted, 2026, creada 04-oct)
adult_forms:        1 fila
beneficiary_forms:  0 filas   <- cero datos de menores
user_roles:         1 fila
```

Reconstruir el schema hoy cuesta casi nada. En marzo, con 80-95 fichas y datos
reales de menores, sería una migración delicada (C4). **Esa es la razón de que la
spec 002 sea la prioridad.**

## Defectos activos en producción que el baseline debe corregir

No heredar — están en la sección 6 de la spec 002:

1. **`user_roles` tiene RLS activo y ninguna política.** Nadie lee su propio rol
   salvo vía `service_role`. La `0001` sí la declaraba: más prueba de que no fue lo
   aplicado. Viola C2 y C3.
2. **`audit_inscription_changes()` y `update_timestamp()` con `search_path`
   mutable**, siendo `SECURITY DEFINER`.
3. **`audit_log` vacío** con una inscripción `submitted` registrada. O la fila
   precede al trigger, o la auditoría no funciona. C6 depende de esto (es la Q3 de
   la 002, verificable).
4. Protección de contraseñas filtradas desactivada en Supabase Auth.

## Decisión vigente sobre entornos

**Decisión 0003: Supabase local en Docker**, como banco de trabajo para construir
el baseline y como entorno de pruebas permanente. Supersede la 0002; el segundo
proyecto Supabase se descarta y el slot libre del free tier queda disponible.

Hubo tres decisiones sobre lo mismo y el motivo está en la 0003: el problema nunca
cambió, cambió la información disponible.

**Disciplina no negociable desde acá:** todo cambio de schema pasa por una
migración, nunca por el editor SQL. Es la regla cuya ausencia causó este problema.

## Pendiente para mañana

### Reparto del trabajo (spec 002, fase de plan)

| Paso | Quién |
|---|---|
| Extraer schema completo de producción (74 + 110 columnas, constraints, índices, triggers, RLS) | Claude, vía MCP de Supabase |
| Escribir `20261202034626_baseline.sql` con los defectos de arriba corregidos | Claude |
| `supabase init` · `supabase start` · `db reset` | Mauricio — requiere Docker Desktop |
| Verificar equivalencia y correr la app contra local | Los dos |

### Preguntas que bloquean la promoción (A7), no la construcción

Se puede avanzar hasta A6 sin resolverlas.

| # | Pregunta | Decide |
|---|---|---|
| Q1 | La única ficha de producción: ¿se preserva, se migra, o se descarta como dato de prueba? | Mauricio |
| Q2 | ¿Se reconstruye sobre `web-platform-g1` o sobre un proyecto nuevo que luego se promueve? | Mauricio |
| Q3 | ¿El trigger de auditoría falla, o la fila lo precede? | Claude (verificable) |

## Después de la 002

- **003 — cerrar la brecha de cobertura E2E**, ahora contra local. `AGENTS.md`
  sección 8 declara cobertura de proxy, login/signup, Mis Inscripciones y todo el
  panel admin; en el repo hay dos specs, ambas de formularios de usuario.
- **004 — limpieza estructural:** `next-auth` sin usar, `shadcn-ui` como
  dependencia de runtime, imagen de fondo fuera de `public/`, `components/` vacío
  en la raíz.
- Pendiente de la 001: sincronizar `AGENTS.md` secciones 3, 6, 8 y 9 con la
  realidad.

## Reparto de herramientas

- **Claude Code (en la máquina):** ciclo de construcción — editar, `npm run dev`,
  Playwright, iterar, commits. Lee `CLAUDE.md` y `.sdd/` solo.
- **Claude en claude.ai (este Proyecto):** specs, decisiones, auditorías de schema
  por MCP de Supabase, revisión de despliegues por MCP de Vercel.
- **Push a GitHub:** lo hace Mauricio. El shell de Claude en la máquina corre en un
  entorno Linux aislado que no alcanza el administrador de credenciales de Windows.
