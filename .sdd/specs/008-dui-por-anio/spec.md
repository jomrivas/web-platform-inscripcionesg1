---
id: 008
slug: dui-por-anio
titulo: Una ficha de adulto vigente por DUI y por año
estado: cerrada
prioridad: alta
creada: 2026-12-21
aprobada: 2026-12-21
constitucion: [C2, C5, C6, C10]
depende: [002]
bloquea: [apertura a familias, reinscripción 2028]
resuelve: "[PENDIENTE-1]"
---

# 008 — Una ficha de adulto vigente por DUI y por año

## 1. Problema

`adult_forms.dui` tiene un UNIQUE **global** (heredado de la producción vieja,
`[PENDIENTE-1]` del baseline). Consecuencias:

- **Reinscripción anual imposible:** un voluntario inscrito en 2027 no podrá
  enviar su ficha en 2028.
- **Rechazo sin salida:** si el admin rechaza una ficha, el voluntario no puede
  enviar una corregida, porque su DUI ya existe.
- **Error opaco:** el choque sale como HTTP 500 «Error al guardar formulario
  adulto» con el detalle de Postgres en inglés.
- La suite E2E falla 1 de 18 por esto (dos envíos con el mismo DUI).

## 2. Resultado esperado

Cada DUI puede tener **una sola ficha de adulto vigente por año de
inscripción**. Una ficha rechazada no cuenta: el voluntario puede enviar otra.
En otro año puede volver a inscribirse. Si intenta duplicar, recibe un mensaje
claro en español.

## 3. Alcance

### Incluye
- Migración que reemplaza el UNIQUE global por la regla por año.
- Mensaje en español y HTTP 409 en `/api/inscriptions` ante el duplicado.
- E2E de la regla; ajuste de los datos de prueba para usar DUIs distintos.

### No incluye
- Beneficiarios: `beneficiary_forms.dui_numero` no tiene UNIQUE (muchos menores
  no tienen DUI). Se deja así.
- Editar una ficha enviada o rechazada (sigue sin UI; hoy se envía una nueva).
- Fusionar cuentas o detectar el mismo DUI en cuentas distintas más allá de esta regla.

## 4. Regla

**R1** Para un mismo `dui` y un mismo `inscription_year`, como máximo una ficha
de adulto cuya inscripción esté en `draft`, `submitted` o `approved`.

**R2** Las fichas de inscripciones `rejected` no cuentan para R1.

**R3** R1 se cumple **en la base de datos** (no solo en la API): también si
alguien inserta por SQL o si un admin cambia un estado (C5).

**R4** Al violar R1, la API responde **409** con «Ya hay una ficha de adulto
vigente con el DUI XXXXXXXX-X para {año}. Si fue rechazada, puedes enviar una
nueva.» (sin detalles internos de Postgres).

**R5** Un admin que pasa una ficha de `rejected` a `submitted`/`approved`
también queda sujeto a R1: si ya hay otra vigente, el cambio se rechaza con un
mensaje claro.

## 5. Opciones de implementación

| | A. Trigger de validación (propuesta) | B. Columnas copiadas + índice único parcial |
|---|---|---|
| Cómo | `BEFORE INSERT/UPDATE` en `adult_forms` y `AFTER UPDATE OF status` en `inscriptions` buscan otra ficha vigente con el mismo DUI y año; un `pg_advisory_xact_lock(dui, año)` evita la carrera entre dos envíos simultáneos | `adult_forms` gana `inscription_year` y `vigente` (copias de `inscriptions`), sincronizadas por triggers; índice `UNIQUE (dui, inscription_year) WHERE vigente` |
| Garantía | Fuerte con el lock (serializa por DUI+año) | La más fuerte: la da el índice |
| Datos duplicados | Ninguno | Dos columnas que deben mantenerse sincronizadas |
| Complejidad | 2 funciones, 2 triggers | 2 columnas, 2–3 triggers de sincronía, backfill |
| Riesgo | Olvidar un camino de escritura (cubierto: insert, cambio de DUI, cambio de estado) | Desincronía de las copias si se toca `inscriptions` por otro camino |

**Decisión (2026-12-21, Mauricio): A.** Mismo nivel práctico de garantía, sin duplicar datos. La
violación lanza `SQLSTATE 23505` con un `HINT` propio, que la API traduce a R4.

## 6. Comportamiento esperado

**E1 — Primer envío del año.** DUI sin fichas vigentes en el año → se guarda.

**E2 — Duplicado.** Mismo DUI, mismo año, otra ficha vigente → 409 con el
mensaje de R4; no queda inscripción huérfana.

**E3 — Tras rechazo.** La ficha anterior está `rejected` → la nueva se guarda.

**E4 — Otro año.** Mismo DUI con ficha vigente en 2027 → la de 2028 se guarda.

**E5 — Reactivar.** Admin pasa a `approved` una ficha `rejected` cuando ya hay
otra vigente del mismo DUI y año → se rechaza el cambio con mensaje claro.

**E6 — Cambio de DUI.** Editar el DUI de una ficha (panel admin) a uno que ya
tiene ficha vigente ese año → se rechaza.

## 7. Migración

- Nueva migración `…_dui_por_anio.sql`: `drop constraint adult_forms_dui_key`,
  funciones `SECURITY DEFINER` con `search_path` fijo y `revoke execute` a
  `public, anon, authenticated` (como `20261202043247`), y los triggers.
- Se mantiene `idx_adult_forms_dui` para la búsqueda.
- Producción está vacía (0 fichas, 2026-12-21): no hay datos que migrar.
- Se aplica primero en local, luego en producción con `apply_migration`, y se
  comparan huellas md5 (`respaldos/huella.sql`).

## 8. Criterios de aceptación

- [x] **A1** E1–E6 cubiertos por pruebas (E2E por la API y pruebas SQL directas
      con el cliente de servicio para E4–E6).
- [x] **A2** La suite E2E completa pasa (18/18); los datos de prueba usan DUIs
      distintos por caso.
- [x] **A3** La migración está aplicada en local y en producción, con huellas iguales.
- [x] **A4** `get_advisors` sin avisos nuevos por las funciones añadidas.
- [x] **A5** El comentario `[PENDIENTE-1]` del baseline remite a esta spec;
      `AGENTS.md`, inventario y `RETOMAR.md` actualizados (C10).

## 9. Hallazgo (fuera de alcance)

Los `insert` en `audit_log` de `app/api/inscriptions/[id]/route.ts` (PATCH y
PUT) usan la columna `inscription_id`, que no existe, y no envían
`record_type` (NOT NULL): fallan en silencio. El cambio de estado sí queda
auditado por el trigger `inscriptions_audit`, pero **la edición de una ficha
por un admin (PUT) no se audita** (C6). Propuesta: spec aparte.

**Cierre 2026-12-21:** migración aplicada en producción (`20261221215134`),
8 huellas md5 iguales a local, `get_advisors` sin avisos nuevos. Merge a `main`.
