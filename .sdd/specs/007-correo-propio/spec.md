---
id: 007
slug: correo-propio
titulo: Correo propio con Resend y confirmación de cuenta
estado: cerrada
prioridad: alta
creada: 2026-12-19
aprobada: 2026-12-19
constitucion: [C2, C5, C6, C7, C10, C11]
depende: [006]
bloquea: [apertura a familias]
---

# 007 — Correo propio con Resend y confirmación de cuenta

## 1. Problema

Hoy los correos de la plataforma salen del servidor de prueba de Supabase:
solo llegan a los miembros del equipo del proyecto (en la práctica, a
Mauricio), como máximo 2 por hora, en inglés y sin la identidad del grupo.
Por eso:

- Una familia que olvida su contraseña **no recibe** el enlace (spec 006, A5).
- La confirmación de cuenta está **apagada**: cualquiera puede registrarse con
  un correo que no es suyo, y luego no hay forma de contactarlo.
- El aviso «Inscripción registrada» sale de `onboarding@resend.dev`
  (`RESEND_FROM_EMAIL` no está definida en Vercel).

## 2. Resultado esperado

Todos los correos salen de `inscripciones@gruposcout1losintrepidos.org`, en
español y con la identidad del grupo, y llegan a cualquier familia. Para usar
la plataforma, primero hay que confirmar el correo con un enlace que funciona
aunque se abra en otro navegador.

## 3. Alcance

### Incluye

- **Dominio en Resend:** verificación por DNS en BanaHosting (SPF, DKIM y DMARC).
- **SMTP propio en Supabase Auth** (producción) a través de Resend.
- **Plantillas en español** para *Confirmar cuenta* y *Recuperar contraseña*
  (esta ya existe: `supabase/templates/recuperar.html`).
- **`/auth/confirm` acepta `type=signup`**, además de `recovery`, con `token_hash`.
- **Reenviar el correo de confirmación** desde el registro y desde el ingreso
  cuando la cuenta no está confirmada.
- **Reactivar *Confirm email*** en producción.
- **Aviso «Inscripción registrada»** con el remitente propio
  (`RESEND_FROM_EMAIL`) y con los datos escapados en el HTML.
- E2E en local con Mailpit (confirmación activa en `config.toml`).

### No incluye

- **Subdominio `inscripciones.` para la app en Vercel.** Cambia la Site URL y
  los enlaces de todos los correos. Va en una spec aparte (ver Q3).
- Cambiar el correo de una cuenta ya creada.
- Plantillas de invitación, enlace mágico y cambio de correo: la app no los usa.
- Correo de la Responsable del grupo o buzones del dominio (eso es el
  reenvío de email de BanaHosting).

## 4. Actores

| Actor | Qué puede hacer con esto |
|---|---|
| Familia / voluntario | Recibe la confirmación y la recuperación; reenvía la confirmación |
| Admin | Nada nuevo; sus cuentas ya están confirmadas |
| Mauricio | DNS en BanaHosting, cuenta y API key de Resend, ajustes del dashboard de Supabase |
| Sistema | Envía por Resend; verifica `token_hash` en `/auth/confirm` |

## 5. Decisión técnica

### 5.1 Dos canales de envío, un solo proveedor

| Correo | Lo envía | Cómo |
|---|---|---|
| Confirmar cuenta, recuperar contraseña | Supabase Auth | SMTP de Resend (`smtp.resend.com:465`, usuario `resend`) |
| Inscripción registrada | La app (`/api/inscriptions`) | API de Resend (`RESEND_API_KEY`, ya en uso) |

Una sola cuenta de Resend y un solo dominio verificado. Se recomiendan **dos
API keys con permiso solo de envío** (una para Supabase y otra para Vercel),
para poder revocar una sin cortar la otra.

### 5.2 Confirmación con `token_hash` (igual que la 006)

La plantilla de confirmación apunta a
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/dashboard`.
El enlace por defecto (`{{ .ConfirmationURL }}`) con PKCE fallaría al abrirse
en otro navegador o desde la app de Gmail, que es el caso más común.

### 5.3 Límites

- **Resend, plan gratuito:** 3.000 correos al mes y **100 al día** (se
  reinicia a medianoche UTC; los correos recibidos también cuentan). Al
  llegar al límite, los envíos se pausan. **Riesgo en marzo (ordinaria):** cada
  familia nueva gasta al menos 2 correos (confirmación + aviso por ficha); un
  día con más de ~40 familias nuevas puede agotar el cupo. Se revisa el
  volumen esperado antes de marzo; la alternativa es el plan Pro.
- **Dominios en el plan gratuito:** cupo limitado. Mauricio compra 3 dominios;
  si los otros también necesitan Resend, revisar el cupo antes de agregarlos.
- **Supabase con SMTP propio:** límite configurable en *Rate Limits*
  (correos por hora). Se propone **60/h**.

## 6. Comportamiento esperado

**E1 — Registro.** Dado un correo y una contraseña válidos, cuando se crea la
cuenta, entonces se muestra «Te enviamos un correo para confirmar tu cuenta»
y **no** se inicia sesión.

**E2 — Confirmar.** Dado el enlace de confirmación vigente, cuando se abre en
cualquier navegador, entonces la cuenta queda confirmada, se inicia sesión y
se llega a `/dashboard` (o a `/admin` si es admin).

**E3 — Enlace vencido o usado.** Dado un enlace de confirmación vencido o ya
usado, cuando se abre, entonces se llega a `/login` con el mensaje «El enlace
venció o ya fue usado» y la opción de reenviar el correo.

**E4 — Ingreso sin confirmar.** Dada una cuenta sin confirmar, cuando intenta
iniciar sesión, entonces se explica que falta confirmar el correo y se ofrece
**Reenviar correo**.

**E5 — Reenviar.** Cuando se pulsa *Reenviar correo*, entonces se muestra
siempre el mismo mensaje neutro (no revela si la cuenta existe ni si ya
estaba confirmada) y el botón queda deshabilitado 60 s.

**E6 — Recuperar contraseña.** Con la plantilla propia, el enlace va a
`/auth/confirm?type=recovery` (spec 006, §4) y llega a un correo que **no** es
del equipo (cierra A5 y A4 de la 006).

**E7 — Inscripción registrada.** Cuando una familia envía una ficha, el aviso
sale de `inscripciones@gruposcout1losintrepidos.org`. Si el nombre trae
caracteres como `<` o `&`, se ven como texto, no como HTML.

## 7. Reglas

- **R1** `/auth/confirm` solo acepta `type` en `{signup, recovery}`. Cualquier
  otro valor lleva a `/login?enlace=vencido`.
- **R2** La cookie de recuperación (spec 006) solo se crea con `type=recovery`.
- **R3** E5 nunca revela si un correo tiene cuenta (igual que R1 de la 006).
- **R4** Las API keys y la contraseña SMTP no se escriben en el repo, en logs
  ni en el chat. Las pega Mauricio en Supabase y en Vercel (C2).
- **R5** Textos en español e identidad del Grupo Scout No. 1 (C7).
- **R6** *Confirm email* se reactiva **solo después** de verificar E2 y E6 en
  producción con un correo que no sea del equipo.
- **R7** Las cuentas existentes (creadas con la confirmación apagada) ya
  figuran como confirmadas y no se tocan.

## 8. DNS (BanaHosting, Gestión de DNS del dominio)

Registros que pide Resend (2026-12-19). En el panel, TXT figura como «SPF (txt)».

| Tipo | Host | Valor | Para qué |
|---|---|---|---|
| TXT | `resend._domainkey` | `p=MIGfMA…wIDAQAB` (clave pública DKIM, completa) | Firma DKIM |
| CNAME | `rsend` | `rsend.forge.rmta.net` | Envío (SPF / rebotes) |
| CNAME | `send` | `send.forge.rmta.net` | Envío (SPF / rebotes) |
| TXT | `_dmarc` | `v=DMARC1; p=none;` | DMARC (recomendado) |

*Enable receiving* queda apagado. No chocan con el **reenvío de email** de
BanaHosting, que usa el MX de la raíz del dominio.

**Nameservers:** `ns1/ns2/ns3.dnsowl.com` (NameSilo). La Gestión de DNS del panel de
BanaHosting publica ahí; la delegación inicial a `net-ns*.banahosting.com` no
publicaba nada y se cambió el 2026-12-19. Dominio verificado en Resend a las 15:33.

## 9. Fases

| Fase | Quién | Qué |
|---|---|---|
| F1 | Mauricio | Dominio activo, alta en Resend, registros DNS, verificación verde |
| F2 | Claude | Código y E2E en local (Mailpit): `/auth/confirm` con `signup`, reenviar, plantilla, aviso con remitente propio |
| F3 | Mauricio (guiado) | Supabase: SMTP, plantillas, rate limit. Vercel: `RESEND_FROM_EMAIL` y API key |
| F4 | Mauricio | Merge a `main` (con su OK) y prueba E2/E6 con un correo externo |
| F5 | Mauricio | Reactivar *Confirm email* (R6) |

## 10. Preguntas abiertas

| # | Pregunta | Opciones |
|---|---|---|
| Q1 | ¿Remitente y nombre visible? | Propuesta: `Grupo Scout No. 1 Los Intrépidos <inscripciones@gruposcout1losintrepidos.org>` |
| Q2 | ¿Se verifica en Resend la raíz del dominio o un subdominio de envío (p. ej. `mail.`)? | **Raíz** (más simple; Resend ya usa `send.` para los rebotes) o **subdominio** (aísla la reputación de envío si el dominio se usa para otras cosas) |
| Q3 | ¿Subdominio `inscripciones.` para la app ahora o después? | **Después** (spec aparte; los enlaces siguen funcionando con la URL de Vercel) o **en esta spec** (la Site URL cambia una sola vez) |
| Q4 | ¿Se deja el modo transitorio de la 006 (`/auth/recuperacion`) como respaldo o se retira? | **Dejarlo** (no estorba y cubre un rollback del SMTP) o **retirarlo** (menos código) |

### Resueltas 2026-12-19 (Mauricio aprueba las propuestas)

- **Q1** Remitente: `Grupo Scout No. 1 Los Intrépidos <inscripciones@gruposcout1losintrepidos.org>`.
- **Q2** Se verifica la **raíz** del dominio en Resend.
- **Q3** Subdominio `inscripciones.` **después**, en spec aparte.
- **Q4** `/auth/recuperacion` **se mantiene** como respaldo.

## 11. Criterios de aceptación

- [x] **A1** Dominio verificado en Resend (SPF y DKIM en verde). *(2026-12-19 15:33)*
- [x] **A2** E1–E5 cubiertos por E2E en local con Mailpit y la confirmación activa.
- [x] **A3** El enlace de confirmación funciona abierto en otro contexto de navegador.
- [x] **A4** En producción, confirmación y recuperación llegan a un correo externo
      al equipo, desde el remitente propio y en español (cierra 006-A4 y 006-A5).
- [x] **A5** El aviso «Inscripción registrada» sale del remitente propio y
      escapa el HTML (E7).
- [x] **A6** *Confirm email* reactivado en producción después de A4 (R6).
- [x] **A7** Ningún secreto en el repo ni en los logs (R4).
- [x] **A8** `AGENTS.md`, inventario y `RETOMAR.md` actualizados (C10).

## 12. Cierre (2026-12-21)

- F3: SMTP de Resend en Supabase, plantillas en español, rate limit 60/h,
  `RESEND_API_KEY` y `RESEND_FROM_EMAIL` en Vercel.
- F4: merge a `main` `11e7dea`.
- Pruebas de Mauricio en producción con buzones externos (Yopmail):
  recuperación (E6), aviso de inscripción (E7) y confirmación de cuenta en
  otro navegador, con enlace reusado → aviso de vencido (E1–E3).
- F5: *Confirm email* **activado** en producción.
- Limpieza: respaldo `respaldos/prod-2026-12-21.json` (fuera de git) y borrado
  de cuentas de prueba, fichas y auditoría. Quedan 2 cuentas, ambas admin.
