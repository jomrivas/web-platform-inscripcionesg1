---
id: 010
slug: subdominio-inscripciones
titulo: La plataforma en inscripciones.gruposcout1losintrepidos.org
estado: cerrada
prioridad: media
creada: 2026-12-21
aprobada: 2026-12-21
constitucion: [C7, C10]
depende: [007]
bloquea: [apertura a familias]
---

# 010 — La plataforma en `inscripciones.gruposcout1losintrepidos.org`

## 1. Problema

La plataforma vive en `web-platform-inscripcionesg1.vercel.app`: una dirección
técnica, difícil de recordar y sin la identidad del grupo (C7). Los correos ya
salen de `@gruposcout1losintrepidos.org`, pero sus enlaces llevan a `vercel.app`.

## 2. Resultado esperado

Las familias entran por **`https://inscripciones.gruposcout1losintrepidos.org`**,
los correos enlazan ahí, y cualquier enlace viejo a `vercel.app` redirige
automáticamente a la dirección nueva, sin romperse.

## 3. Alcance

### Incluye
- Dominio agregado al proyecto en Vercel, con certificado HTTPS automático.
- Registro **CNAME** `inscripciones` en la **Gestión de DNS** del dominio en
  BanaHosting (los nameservers son de NameSilo, `ns1-3.dnsowl.com`).
- Supabase Auth: *Site URL* y *Redirect URLs* con la dirección nueva.
- Redirección permanente (308) de las direcciones `vercel.app` de producción a
  la nueva, conservando ruta y parámetros (`vercel.json`).
- `NEXT_PUBLIC_APP_URL` en Vercel con la dirección nueva (hoy no la usa el
  código; se actualiza por coherencia).

### No incluye
- La raíz `gruposcout1losintrepidos.org` (futura landing del grupo). Sigue
  como está.
- Las vistas previas (`*-git-*.vercel.app` de ramas): siguen con su URL y su
  protección SSO.
- El subdominio creado en el cPanel de BanaHosting: **no tiene efecto**, porque
  ese hosting no responde por este dominio. Se borra para evitar confusión.

## 4. Decisión: ¿qué pasa con `vercel.app`?

| | A. Redirigir a la nueva (propuesta) | B. Mantener ambas activas |
|---|---|---|
| Enlaces viejos (correos ya enviados, favoritos) | Siguen funcionando: llegan a la nueva | Siguen funcionando |
| Sesión | Una sola dirección, una sola sesión | Sesión distinta por dirección; confunde |
| Identidad (C7) | Siempre se ve el dominio del grupo | Se ven las dos |
| Riesgo | Si el DNS falla, la redirección lleva a un sitio caído → se activa solo después de verificar F3 | Ninguno técnico |

**Decisión (2026-12-21, Mauricio): A**, activada después de verificar DNS y HTTPS.

## 5. Fases

| Fase | Quién | Qué |
|---|---|---|
| F1 | Claude | Agregar el dominio al proyecto en Vercel y leer el destino CNAME exacto que pide |
| F2 | Mauricio | Crear el CNAME en la Gestión de DNS (BanaHosting) y borrar el subdominio del cPanel |
| F3 | Claude | Verificar DNS y certificado HTTPS en la dirección nueva |
| F4 | Mauricio (guiado) | Supabase: *Site URL* = dirección nueva; *Redirect URLs*: agregar `https://inscripciones.gruposcout1losintrepidos.org/**` (se conserva la de `vercel.app` durante la transición) |
| F5 | Claude | `vercel.json` con la redirección, `NEXT_PUBLIC_APP_URL`, docs; merge a `main` con OK |
| F6 | Mauricio | Prueba en producción (A3–A6) |

**F1 hecha (2026-12-21):** dominio agregado al proyecto (verificado, sin reto TXT).
CNAME recomendado por Vercel: `inscripciones` → `0daf3f178233f665.vercel-dns-017.com`.

**F2–F4 hechas (2026-12-21):** CNAME publicado en NameSilo (tardó ~3 min tras
guardar); Vercel `misconfigured: false` (reto `http-01`); HTTPS 200 con
certificado válido; Supabase *Site URL* = dirección nueva y *Redirect URLs* con
ambas. `NEXT_PUBLIC_APP_URL` actualizada en Vercel.

## 6. Comportamiento esperado

**E1 — Entrar.** `https://inscripciones.gruposcout1losintrepidos.org` abre la
portada con certificado válido.

**E2 — Enlace viejo.** `https://web-platform-inscripcionesg1.vercel.app/login?x=1`
responde 308 a `https://inscripciones.gruposcout1losintrepidos.org/login?x=1`.

**E3 — Correos.** Los enlaces de *Confirma tu cuenta* y *Recupera tu
contraseña* apuntan a la dirección nueva (`{{ .SiteURL }}`).

**E4 — Enlace de correo viejo.** Un enlace de recuperación emitido antes del
cambio (a `vercel.app/auth/confirm?…`) se redirige con sus parámetros y
funciona en la dirección nueva, mientras no haya vencido.

**E5 — Sesiones.** Quien tenía sesión en `vercel.app` debe iniciar sesión una
vez en la dirección nueva (las cookies son por dominio). Hoy afecta solo a
los 2 admins.

## 7. Criterios de aceptación

- [x] **A1** El dominio figura *Valid Configuration* en Vercel y el certificado
      HTTPS está emitido.
- [x] **A2** El CNAME resuelve en los DNS públicos (8.8.8.8 y 1.1.1.1).
- [x] **A3** E1 y E2 verificados en producción (incluye ruta y parámetros).
- [x] **A4** E3: un correo de recuperación real enlaza a la dirección nueva.
- [x] **A5** E4: un enlace con `token_hash` en `vercel.app` termina en
      `/restablecer` en la dirección nueva.
- [x] **A6** Registro y confirmación de cuenta funcionan de punta a punta en la
      dirección nueva. *(2026-12-21 21:13, desde Outlook Android.)*
- [x] **A7** `AGENTS.md`, `RETOMAR.md` e inventario actualizados (C10).

## Cierre (2026-12-21)

- Merge a `main` `dc2d994`. Verificado con curl: `vercel.app/login?x=1` → 308 a
  la dirección nueva con ruta y parámetros; un `/auth/confirm?token_hash=…` viejo
  llega intacto a la dirección nueva.
- Mauricio: entró por la dirección nueva y probó la recuperación de contraseña
  de punta a punta (A4, A5).
- A6 verificado el mismo día (registro real, enlace abierto desde Outlook Android).

### Observación: aviso de Outlook

Outlook (app Android) mostró «Unable to verify this link» antes de abrir el
enlace de confirmación: el dominio es nuevo y aún no tiene reputación. Con
*Skip verification* la confirmación funcionó. No es un error de la plataforma.
Riesgo relacionado, **no observado**: revisores de enlaces que abren el enlace
antes que la persona consumirían el token. Mitigación posible (spec futura):
`/auth/confirm` con botón «Confirmar» que verifica al pulsarlo.
