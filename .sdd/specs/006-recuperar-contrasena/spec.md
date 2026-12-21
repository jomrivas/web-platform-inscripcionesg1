---
id: 006
slug: recuperar-contrasena
titulo: Recuperar la contraseña por correo
estado: cerrada
aprobada: 2026-12-07
prioridad: alta
creada: 2026-12-07
constitucion: [C2, C5, C7, C10, C11]
depende: [002, 005]
bloquea: [merge de mauricio_dev a main, apertura a familias]
---

# 006 — Recuperar la contraseña por correo

## 1. Problema

Quien olvida su contraseña no tiene cómo volver a entrar. Le pasó al propio
admin el 2026-12-01 y se resolvió con un script; las familias no tienen esa
opción. Sin esto no se puede abrir la plataforma.

## 2. Resultado esperado

Desde el ingreso, cualquier persona con cuenta pide un enlace a su correo,
lo abre (en el mismo teléfono o en otro equipo), escribe una contraseña nueva
y queda con sesión iniciada en su inicio.

## 3. Alcance

### Incluye

- Enlace **«¿Olvidaste tu contraseña?»** en el ingreso.
- Pantalla **pedir enlace** (`/recuperar`): un campo de correo y botón.
- Ruta que **verifica el enlace** del correo y abre la sesión de recuperación.
- Pantalla **contraseña nueva** (`/restablecer`): contraseña y confirmación.
- Plantilla del correo de recuperación en español, con la identidad del grupo.
- Mensajes de error en español (reutiliza `lib/authErrors.ts`).
- Pruebas E2E en local, leyendo el correo en el buzón de prueba (Mailpit).

### No incluye

- Cambiar la contraseña con sesión iniciada (desde "Cuenta"). Spec aparte.
- Recuperación por SMS o preguntas de seguridad.

## 4. Decisión técnica: enlace con `token_hash`, no con `code`

| Opción | Cómo funciona | Problema |
|---|---|---|
| **`token_hash` + `verifyOtp`** (elegida) | El correo apunta a `/auth/confirm?token_hash=…&type=recovery`; el servidor verifica y crea la sesión | Requiere cambiar la plantilla del correo en Supabase |
| `code` + `exchangeCodeForSession` (PKCE) | El enlace trae un código que se canjea con un verificador guardado en el navegador donde se pidió | **Falla si se abre en otro navegador**: pedirlo en la laptop y abrirlo en el celular, o abrirlo desde la app de Gmail, que usa su propio navegador |

Las familias van a abrir el correo desde el celular: la opción PKCE fallaría
justo en el caso más común.

## 4.1 Modo transitorio: plantilla por defecto de Supabase (2026-12-07)

Supabase no permite editar las plantillas de correo sin SMTP propio. Hasta
tener Resend con el dominio (Mauricio está comprando 3 dominios en
BanaHosting), producción usa la plantilla por defecto, cuyo enlace es
`{{ .ConfirmationURL }}` → `/auth/v1/verify` de Supabase → `redirect_to`.

Para que siga funcionando en otro navegador (A3), la solicitud usa **flujo
implícito** (no PKCE): Supabase redirige a `/auth/recuperacion` con la sesión
en el fragmento (`#access_token…&type=recovery`). Esa página:

1. Si el fragmento trae error (`otp_expired`, `access_denied`) → `/recuperar?enlace=vencido` (E3).
2. Si trae sesión de tipo `recovery` → la guarda (`setSession`), borra el
   fragmento de la URL y llama a la acción `marcarRecuperacion`, que solo crea
   la cookie de recuperación si el token tiene `amr` = `recovery` (una sesión
   normal no puede marcarse).
3. Lleva a `/restablecer`. De ahí en adelante el flujo es igual (E4, R7).

**Ambos caminos conviven.** `/auth/confirm` (token_hash) queda intacto. El
cambio al tener Resend es solo de configuración: pegar
`supabase/templates/recuperar.html` en el dashboard. Ver §7.1.

Requisito en producción: `https://web-platform-inscripcionesg1.vercel.app/**`
en *Authentication → URL Configuration → Redirect URLs*.

## 5. Comportamiento esperado

**E1 — Pedir enlace.** Dado un correo, cuando se envía el formulario,
entonces se muestra siempre el mismo mensaje («Si existe una cuenta con ese
correo, te enviamos un enlace»), **exista o no la cuenta**: no se revela qué
correos están registrados.

**E2 — Enlace válido.** Dado un enlace vigente, cuando se abre en cualquier
navegador, entonces lleva a `/restablecer` con sesión de recuperación.

**E3 — Enlace vencido o usado.** Dado un enlace vencido (1 hora) o ya usado,
cuando se abre, entonces se explica que venció y se ofrece pedir otro.

**E4 — Contraseña nueva.** Dadas dos contraseñas iguales de al menos 8
caracteres, cuando se pulsa «Guardar», entonces se muestra un **modal
informativo**: «Al cambiar tu contraseña, se cerrarán las demás sesiones
abiertas.» con un único botón **OK**. Al pulsar OK se cambia la contraseña,
se cierran las demás sesiones (`signOut({ scope: 'others' })`) y se entra al
inicio. El modal no ofrece cancelar: es solo para conocimiento del usuario.
Si no coinciden o son cortas, no se envía ni se abre el modal, y se dice por qué.

**E5 — Sin sesión de recuperación.** Dado que alguien abre `/restablecer`
sin venir de un enlace, entonces se le lleva a `/recuperar`.

## 6. Reglas

- **R1** E1 nunca revela si un correo tiene cuenta.
- **R2** La contraseña nueva se valida en el servidor de Supabase Auth
  (mínimo configurado) y en el cliente (8 caracteres, coinciden) (C5).
- **R3** `/recuperar`, `/auth/confirm` y `/restablecer` quedan fuera de la
  protección de rutas para usuarios sin sesión; un usuario con sesión normal
  que entra a `/recuperar` va a su inicio.
- **R4** Textos en español; identidad del Grupo Scout No. 1 (C7).
- **R5** Mínimo de 8 caracteres también en Supabase Auth: `config.toml` local
  (`minimum_password_length = 8`) y dashboard de producción.
- **R6** El enlace vence a la hora (`otp_expiry = 3600`) y sirve una sola vez.
- **R7** Al cambiar la contraseña se cierran las demás sesiones del usuario.

## 6.1 Correo de recuperación

- Asunto: «Recupera tu contraseña – Grupo Scout No. 1».
- Texto breve, botón con los colores del grupo, firma «¡Siempre listos para servir!».
- Enlace: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/restablecer`.

## 7. Producción: dependencia de SMTP

Sin SMTP propio, Supabase **solo entrega correos a los miembros del equipo
del proyecto** y como máximo 2 por hora. En producción la recuperación solo
funciona para todos cuando esté configurado Resend con el dominio
`gruposcout1losintrepidos.com` (registros DNS en el hosting de Mauricio).

**Decisión 2026-12-07:** la función se sube a producción sin SMTP propio; la
prueba en producción la hace Mauricio con su correo (miembro del equipo).
Resend se configura después y cierra A5.

### 7.1 Pasos al tener Resend y el dominio activos

1. Resend: verificar el dominio (registros DNS en BanaHosting) y crear la API key.
2. Supabase → *Authentication → Emails → SMTP Settings*: host `smtp.resend.com`,
   puerto 465, usuario `resend`, contraseña = API key, remitente del dominio.
3. *Email Templates → Reset Password*: asunto
   «Recupera tu contraseña – Grupo Scout No. 1» y el HTML de
   `supabase/templates/recuperar.html`. A partir de ahí el enlace usa `/auth/confirm`.
4. Probar con un correo que no sea del equipo (A5) y marcar A4.

## 8. Criterios de aceptación

- [x] **A1** Enlace «¿Olvidaste tu contraseña?» visible en el ingreso.
- [x] **A2** E1–E5 cubiertos por E2E en local, leyendo el correo en Mailpit.
- [x] **A3** El enlace funciona abierto en un contexto de navegador distinto
      del que lo pidió.
- [x] **A4** Plantilla de recuperación en español en local (`config.toml`) y
      en producción (dashboard).
- [x] **A5** Tras configurar SMTP en producción, una recuperación real llega a
      un correo que no es del equipo.
- [x] **A8** Modal informativo antes de guardar y cierre de las demás sesiones
      verificado por E2E (una segunda sesión queda inválida).
- [x] **A9** Con la plantilla por defecto, el enlace funciona en otro navegador
      y un enlace vencido o usado lleva a `/recuperar?enlace=vencido` (E2E local).
- [x] **A6** Mensajes de error en español; sin texto en inglés.
- [x] **A7** `AGENTS.md` e inventario actualizados (C10).


**Cierre 2026-12-21:** A4 y A5 cerrados con la spec 007 (SMTP de Resend y
plantilla propia en producción; prueba con un buzón externo).
