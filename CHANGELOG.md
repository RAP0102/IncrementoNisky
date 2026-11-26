# Changelog — IncrementoNisky

Todos los cambios relevantes de la evolución incremental hacia el MVP de **IncrementoNisky** se documentan en este archivo siguiendo [Versionado Semántico](https://semver.org/lang/es/).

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
