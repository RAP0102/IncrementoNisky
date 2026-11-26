# Changelog — IncrementoNisky

Todos los cambios relevantes de la evolución incremental hacia el MVP de **IncrementoNisky** se documentan en este archivo siguiendo [Versionado Semántico](https://semver.org/lang/es/).

## [v0.3.0] - 2026-11-26

### Relación con historias de usuario
- **NISKY-8** (`NISKY-31`, `NISKY-32`, `NISKY-33`): Registro con correo, contraseña y creación de proyecto `Personal`.
- **NISKY-9** (`NISKY-34`, `NISKY-35`, `NISKY-36`): Inicio de sesión con correo o `@usuario`, rate limit, cuenta deshabilitada y sesiones de 7 días.
- **NISKY-10** (`NISKY-37`, `NISKY-38`, `NISKY-39`): Administración de usuarios paginada (10 en 10), protecciones de administrador y control de acceso `403`.

### Agregado
- Pruebas automatizadas de seguridad y control de acceso en [auth.security.test.ts](apps/backend/src/modules/auth/auth.security.test.ts), [auth.validator.test.ts](apps/backend/src/modules/auth/auth.validator.test.ts) y [admin.access.test.ts](apps/backend/src/modules/admin/admin.access.test.ts).

### Corregido / Mejorado
- [auth.service.ts](apps/backend/src/modules/auth/auth.service.ts) y [auth.validator.ts](apps/backend/src/modules/auth/auth.validator.ts): validación explícita de `username` duplicado en registro (`409 CONFLICT`), normalización de `@` opcional en registro y retorno uniforme de `"Credenciales inválidas"` en `login`.
- [admin.service.ts](apps/backend/src/modules/admin/admin.service.ts) y [admin.validator.ts](apps/backend/src/modules/admin/admin.validator.ts): búsqueda de usuarios insensible a mayúsculas/minúsculas, paginación por defecto de 10 en 10 y creación automática del proyecto `Personal` al crear usuarios desde Administración.

## [v0.2.0] - 2026-11-26

### Relación con historias de usuario
- Preparación y recorte de alcance guiado por las **13 historias de usuario del MVP** (`NISKY-8`, `NISKY-9`, `NISKY-10`, `NISKY-11`, `NISKY-12`, `NISKY-13`, `NISKY-15`, `NISKY-16`, `NISKY-17`, `NISKY-24`, `NISKY-25`, `NISKY-26`, `NISKY-27`), dejando fuera funcionalidades ajenas al MVP y restringiendo integraciones a **ITLA**.

### Eliminado
- **Módulos fuera del alcance MVP:** `journal`, `knowledge`, `feedback` (`/support`), `oauth`, Personal Access Tokens (`pat`), `uploads`, `comments` (chat/comentarios) y `apps/mcp`.
- **Colaboración extra en proyectos:** pestañas de notas, recursos, actividad y conversación en `/projects/[id]`, junto con enlaces de invitación (`ProjectInviteLink`, `/invite/[token]`).
- **Integraciones universitarias ajenas a ITLA:** estrategias/modelos/rutas/UI de `UASD` (worker, cola y scraper), `Canvas`, el resto de universidades del catálogo y `"Otra institución"`.
- Modelos y relaciones correspondientes en [schema.prisma](apps/backend/src/infra/prisma/schema.prisma), desacoplando `journal` de `auth.service.ts` y `pat`/`oauth` de `auth.middleware.ts`.

### Modificado
- **Integraciones (`NISKY-26`):** catálogo y validación restringidos únicamente al aula virtual del **ITLA** (`https://aulavirtual.itla.edu.do`, Moodle).
- **Navegación y guardas:** actualización de `navigation.ts`, `Sidebar.tsx`, `MobileBottomNav.tsx`, `TopAppBar.tsx`, `manifest.ts`, `settings/page.tsx` y `proxy.ts` para exponer solo las rutas activas del MVP (conservando `timeblocks`, `events`, `habits`, `quicknotes` y `pomodoro` por su dependencia directa en `NISKY-24`).

## [v0.1.0] - 2026-11-26

### Relación con historias de usuario
- **NISKY-8 / NISKY-33** *(adaptado a entorno local)*: preparación de la línea base del proyecto y documentación reproducible para ejecución en local.

### Agregado
- [CHANGELOG.md](CHANGELOG.md) para registrar cada incremento, versión y relación con las historias de usuario del MVP.
- [LOCAL_SETUP.md](LOCAL_SETUP.md) con la guía paso a paso para levantar la infraestructura local (PostgreSQL, Redis, MinIO con Docker Compose), configurar `.env` en backend y frontend, ejecutar migraciones/seed de Prisma y verificar el entorno en Windows/local.

### Notas de línea base
- Punto de partida sobre la copia del repositorio Nisky en `RonniRosario/IncrementoNisky` (commit base `f066e83`).
- Sin cambios funcionales ni eliminación de módulos todavía; el recorte de alcance al MVP se planifica para `v0.2.0`.
