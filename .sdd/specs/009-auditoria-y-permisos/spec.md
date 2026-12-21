---
id: 009
slug: auditoria-y-permisos
titulo: Auditoría confiable y permisos de escritura cerrados
estado: cerrada
prioridad: alta
creada: 2026-12-21
aprobada: 2026-12-21
constitucion: [C2, C5, C6, C10]
depende: [008]
bloquea: [prueba con fichas de los dirigentes, apertura a familias]
---

# 009 — Auditoría confiable y permisos de escritura cerrados

## 1. Problema

Verificado en producción el 2026-12-21:

| # | Hallazgo | Riesgo |
|---|---|---|
| H1 | Las acciones de admin pasan por la API con la clave de servicio, así que el trigger de auditoría guarda `admin_id = NULL`: **no se sabe quién aprobó o rechazó**. | C6 roto |
| H2 | La edición de una ficha por un admin (PUT) **no se audita**: los `insert` manuales de la API usan una columna inexistente (`inscription_id`) y fallan en silencio. | C6 roto |
| H3 | La política `users_update_own_inscriptions` deja que una **familia cambie el estado de su propia inscripción** (p. ej. a `approved`) llamando directo a la API REST de Supabase con su sesión. Lo mismo con `users_create_own_inscriptions` (crearla ya aprobada). | Salta la revisión |
| H4 | `users_update_own_*_forms` y `users_create_own_*_forms` dejan a una familia **modificar o crear fichas por REST**, sin la validación Zod del servidor y sin auditoría, incluso después de aprobadas. | C5, C6 |
| H5 | `system_create_audit_log` (`with check (true)`, rol `public`) permite que **cualquiera, incluso sin sesión (`anon`), inserte registros falsos** en la auditoría. | La auditoría no es confiable |

Ningún código del navegador escribe directo en la base (verificado: todo pasa
por `/api/*`), así que cerrar esas puertas no rompe ningún flujo.

## 2. Resultado esperado

- Cada cambio de estado y cada edición de ficha queda registrado con **quién**
  lo hizo, **cuándo** y **qué cambió**.
- Las familias solo pueden escribir a través de la API (validada en el servidor).
- Nadie puede escribir en la auditoría salvo los triggers.
- En la revisión de una ficha, el admin ve su **historial**.

## 3. Alcance

### Incluye
- Migración de permisos (RLS y privilegios) y de triggers de auditoría.
- PATCH y PUT de `/api/inscriptions/[id]` usan la **sesión del admin** (no la
  clave de servicio), de modo que el trigger registre `auth.uid()`.
- Auditoría de `UPDATE` en `adult_forms` y `beneficiary_forms` guardando **solo
  los campos que cambiaron** (minimiza datos sensibles, C2).
- Sección **Historial** en la revisión admin (`/admin/inscripciones/[id]`).
- Pruebas E2E/SQL de cada hallazgo.

### No incluye
- Editar fichas desde el lado de la familia (no hay UI).
- Retención o borrado programado de la auditoría (se anota como pendiente).
- Auditoría de inicios de sesión (la lleva Supabase Auth).

## 4. Decisión técnica

| | A. API con la sesión del admin (propuesta) | B. RPC con el actor como parámetro |
|---|---|---|
| Cómo | PATCH/PUT crean el cliente con el token del admin; RLS permite a admins actualizar; el trigger toma `auth.uid()` | Funciones `SECURITY DEFINER` reciben `p_actor` y lo fijan con `set_config` en la misma transacción |
| Atribución | Automática, incluso si un admin usa REST directo | Solo si se llama a la RPC |
| Código | Cambia el cliente en 2 handlers | 2 RPC nuevas; la edición de ficha necesita SQL dinámico sobre ~100 columnas |
| Riesgo | Hay que agregar políticas de UPDATE para admins en las fichas | Más superficie `SECURITY DEFINER` |

**Decisión (2026-12-21, Mauricio): A.**

Los envíos de familias siguen por la API con clave de servicio (Zod + regla de
la 008). En esos registros `admin_id` queda `NULL` = *sistema (envío de la
familia)*; el dueño se ve en `new_values.user_id`.

## 5. Cambios de permisos (migración)

| Objeto | Antes | Después |
|---|---|---|
| `users_update_own_inscriptions` | familia actualiza su inscripción | **se elimina** (H3) |
| `users_create_own_inscriptions` | familia crea por REST | **se elimina** (H3) |
| `users_update_own_{adult,beneficiary}_forms` | familia edita por REST | **se eliminan** (H4) |
| `users_create_own_{adult,beneficiary}_forms` | familia crea por REST | **se eliminan** (H4) |
| `admins_update_{adult,beneficiary}_forms` | — | **nuevas**: admin puede actualizar |
| `system_create_audit_log` | cualquiera inserta | **se elimina** (H5) |
| Privilegios en `audit_log` | `anon`/`authenticated` con INSERT/UPDATE/DELETE | **revocados**; escriben solo los triggers |
| Lectura (SELECT) | familia ve lo suyo, admin todo | sin cambios |

## 6. Comportamiento esperado

**E1 — Aprobar/rechazar.** Un admin cambia el estado → la auditoría guarda su
`admin_id`, el estado anterior y el nuevo, y el motivo si es rechazo.

**E2 — Editar ficha.** Un admin corrige un campo → la auditoría guarda su
`admin_id` y **solo** los campos cambiados (antes/después).

**E3 — Envío de la familia.** Se registra con `admin_id NULL` (sistema).

**E4 — Familia intenta aprobarse.** `PATCH` REST con su sesión sobre
`inscriptions.status` → 0 filas afectadas / rechazado. Lo mismo al crear o
editar fichas por REST.

**E5 — Auditoría falsa.** `INSERT` en `audit_log` con `anon` o con una sesión
de familia → rechazado.

**E6 — Historial.** En la revisión de la ficha, el admin ve la lista
cronológica: fecha y hora, quién (correo del admin o «Sistema / familia»),
acción y, en ediciones, los campos cambiados (solo nombres, sin valores
médicos en la lista).

## 7. Reglas

- **R1** La auditoría la escriben solo los triggers (`SECURITY DEFINER`).
- **R2** En ediciones de fichas se guardan solo los campos que cambiaron.
- **R3** El historial solo lo ven los admins (RLS `admins_see_audit_log` + la
  página ya exige rol admin).
- **R4** Los textos del historial en español; acciones: *Envío*, *Aprobada*,
  *Rechazada*, *Devuelta a revisión*, *Ficha editada*.

## 8. Preguntas abiertas

| # | Pregunta | Propuesta |
|---|---|---|
| Q1 | ¿El historial muestra los **valores** cambiados o solo los nombres de campo? | **Solo nombres** en pantalla (los valores quedan en la base para consulta técnica). Evita exponer datos médicos en una lista |
| Q2 | ¿Retención de la auditoría? | Sin borrado por ahora; se revisa al cerrar la temporada |

**Resueltas 2026-12-21:** Q1 solo nombres de campo; Q2 sin retención por ahora.

## 9. Criterios de aceptación

- [x] **A1** E1–E5 cubiertos por pruebas (E2E de la API y pruebas REST con
      sesión de familia y `anon`).
- [x] **A2** E6: historial visible en la revisión admin con quién y cuándo.
- [x] **A3** Suite E2E completa en verde.
- [x] **A4** Migración aplicada en local y producción con huellas iguales;
      `get_advisors` sin avisos nuevos.
- [x] **A5** Se eliminan los `insert` manuales rotos de la API.
- [x] **A6** `AGENTS.md`, inventario y `RETOMAR.md` actualizados (C10).

**Cierre 2026-12-21:** migración en producción `20261221223007`, 8 huellas md5
iguales a local, privilegios verificados (`anon` sin escritura; `authenticated`
solo UPDATE bajo RLS; nadie inserta en `audit_log`), `get_advisors` sin avisos
nuevos. Merge a `main`.
