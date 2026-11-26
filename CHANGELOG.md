# Changelog — IncrementoNisky

Todos los cambios relevantes de la evolución incremental hacia el MVP de **IncrementoNisky** se documentan en este archivo siguiendo [Versionado Semántico](https://semver.org/lang/es/).

## [v0.4.0] - 2026-11-26

### Relación con historias de usuario
- **NISKY-11** (`NISKY-40`, `NISKY-41`, `NISKY-42`): Creación de tareas personales (título max 200, descripción max 2000, prioridad por defecto `NORMAL`, proyecto `Personal` por defecto y fecha opcional/con hora).
- **NISKY-12** (`NISKY-43`, `NISKY-44`, `NISKY-45`): Gestión de tareas (completar/reabrir con `completedAt`, editar título/descripción/prioridad/fecha/quitar fecha y progreso de subtareas `completedSubtasks`/`subtaskCount`).
- **NISKY-13** (`NISKY-46`, `NISKY-47`, `NISKY-48`): Filtrado y paginación uniforme de 50 tareas en 50 (`list`, `backlog`, API y validador), búsqueda insensible a mayúsculas/minúsculas y filtro por responsable (`Sin asignar` o miembro).
- **NISKY-25** (`NISKY-79`, `NISKY-80`, `NISKY-81`): Recordatorios con validación de fecha futura, repetición `DAILY`/`WEEKLY`/`MONTHLY`, posponer (presets y minutos 1..1440), resolver (`accept`/`snooze`) y zona horaria por defecto `America/Santo_Domingo`.

### Agregado
- Filtro por responsable (`Todos`, `Sin asignar` y miembros) en escritorio y móvil dentro de [/tasks](apps/frontend/src/app/(app)/tasks/page.tsx).
- Pruebas automatizadas en [tasks.validator.test.ts](apps/backend/src/modules/tasks/tasks.validator.test.ts), [tasks.service.test.ts](apps/backend/src/modules/tasks/tasks.service.test.ts) y [reminders.service.test.ts](apps/backend/src/modules/reminders/reminders.service.test.ts).

### Corregido / Mejorado
- [tasks.validator.ts](apps/backend/src/modules/tasks/tasks.validator.ts), [tasks.service.ts](apps/backend/src/modules/tasks/tasks.service.ts), [tasks.ts](apps/frontend/src/features/tasks/api/tasks.ts) y [page.tsx](apps/frontend/src/app/(app)/tasks/page.tsx): paginación uniforme por defecto de 50 tareas en backend y frontend, más búsqueda por texto insensible a mayúsculas/minúsculas.
- [reminders.validator.ts](apps/backend/src/modules/reminders/reminders.validator.ts) y [schema.prisma](apps/backend/src/infra/prisma/schema.prisma): zona horaria por defecto actualizada a `America/Santo_Domingo`.
- [CaptureComposer.tsx](apps/frontend/src/features/quicknotes/components/CaptureComposer.tsx), [page.tsx](apps/frontend/src/app/(app)/reminders/page.tsx) y [PendingRemindersGate.tsx](apps/frontend/src/features/reminders/components/PendingRemindersGate.tsx): límites `maxLength` alineados al backend (`200`, `2000`, `500`) y mensajes de error detallados al fallar validación de fecha futura.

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
