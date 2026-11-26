# Changelog — IncrementoNisky

Todos los cambios relevantes de la evolución incremental hacia el MVP de **IncrementoNisky** se documentan en este archivo siguiendo [Versionado Semántico](https://semver.org/lang/es/).

## [v1.0.1] - 2026-11-26

### Relación con historias de usuario
- **NISKY-16** (`NISKY-55`, `NISKY-57`): Corrección detectada en pruebas end-to-end en vivo sobre invitaciones sin Web Push configurado en local.

### Corregido
- [projects.service.ts](apps/backend/src/modules/projects/projects.service.ts): extracción de `sendOptionalPush` en `inviteMember` y `acceptInvitation` para que la ausencia de claves VAPID (`Las notificaciones no están configuradas`) no interrumpa el envío ni la aceptación de invitaciones en entorno local.

## [v1.0.0] - 2026-11-26

### Hito MVP — IncrementoNisky
Versión final del MVP local con las **13 historias de usuario** implementadas, verificadas y restringidas al aula virtual **ITLA**.

### Relación con historias de usuario
- **NISKY-26** (`NISKY-61`, `NISKY-62`, `NISKY-63`): Conexión de aula virtual Moodle exclusiva para **ITLA** (`aulavirtual.itla.edu.do`), validación previa contra la plataforma, cifrado AES-256-GCM de credenciales/token y creación automática del proyecto `ITLA`.
- **NISKY-27** (`NISKY-64`, `NISKY-65`, `NISKY-66`): Sincronización automática cada 3 horas (`integration.worker.ts`) y manual desde el botón **Sincronizar** en el proyecto `ITLA`, actualización idempotente sin duplicados, conservación de estados `COMPLETED`/`CANCELLED`/archivado, cierre automático de entregas retiradas, prioridad por cercanía y notificaciones.
- **NISKY-24** (`NISKY-67`, `NISKY-68`, `NISKY-69`): Vista consolidada **Inicio** (`/`) con bloque/evento en curso o próxima actividad, lanzamiento de Pomodoro, lista **Por hacer** (atrasadas, hoy y prioridad `HIGH`/`URGENT` sin fecha), hábitos, capturas rápidas, próximos 2 días y manejo de error con botón **Reintentar**.

### Agregado
- Botón **Sincronizar** en la cabecera del proyecto ITLA ([ProjectHeader.tsx](apps/frontend/src/features/projects/components/ProjectHeader.tsx) y [page.tsx](apps/frontend/src/app/(app)/projects/[id]/page.tsx)) conectado a `POST /api/v1/integrations/:provider/:id/sync`.
- Pruebas automatizadas para integración ITLA y vista Inicio en [integration.service.test.ts](apps/backend/src/modules/integrations/integration.service.test.ts), [home.service.test.ts](apps/backend/src/modules/home/home.service.test.ts) y [TodayTasksPanel.test.ts](apps/frontend/src/components/home/TodayTasksPanel.test.ts).

### Corregido / Mejorado
- [integration.service.ts](apps/backend/src/modules/integrations/integration.service.ts) y [entities.ts](apps/frontend/src/types/entities.ts): expone `projectId` en las cuentas de integración para vincular directamente el proyecto `ITLA`, y registra `completedAt` al completar entregas retiradas de Moodle.
- [home.service.ts](apps/backend/src/modules/home/home.service.ts) y [TodayTasksPanel.tsx](apps/frontend/src/components/home/TodayTasksPanel.tsx): incluye tanto `HIGH` como `URGENT` sin fecha dentro de la lista **Por hacer** de Inicio.

## [v0.5.0] - 2026-11-26

### Relación con historias de usuario
- **NISKY-15** (`NISKY-52`, `NISKY-53`, `NISKY-54`): Crear y editar proyectos con nombre único (máx. 100 caracteres), límite de 20 proyectos, protección del proyecto `Personal` y migración de tareas/agenda al eliminar.
- **NISKY-16** (`NISKY-55`, `NISKY-56`, `NISKY-57`): Invitar colaboradores por correo o `@usuario`, validaciones de usuario inexistente/autoinvitación/miembro/duplicado, notificaciones al invitar/aceptar, cancelación pendiente y sección de invitaciones visibles en `/projects`.
- **NISKY-17** (`NISKY-58`, `NISKY-59`, `NISKY-60`): Asignación de responsable restringida a miembros/propietario del proyecto, tareas `"Sin asignar"` por defecto, limpieza automática de responsable al mover a un proyecto externo, acceso colaborativo entre miembros y paginación uniforme de 50 tareas en `/projects/[id]?tab=tasks`.

### Agregado
- Sección **Invitaciones pendientes** directamente en [/projects](apps/frontend/src/app/(app)/projects/page.tsx) para aceptar o rechazar invitaciones desde la pantalla de Proyectos.
- Pruebas automatizadas en [projects.service.test.ts](apps/backend/src/modules/projects/projects.service.test.ts) y ampliación de [tasks.service.test.ts](apps/backend/src/modules/tasks/tasks.service.test.ts).

### Corregido / Mejorado
- [projects.service.ts](apps/backend/src/modules/projects/projects.service.ts): validación explícita de nombre de proyecto duplicado (`409 CONFLICT`), mensaje uniforme `"El usuario no existe en Nisky"` en correo y `@usuario`, y desvinculación explícita de tareas de colaboradores al eliminar un proyecto.
- [page.tsx](apps/frontend/src/app/(app)/projects/[id]/page.tsx): advertencia explícita sobre tareas y bloques de Agenda al eliminar un proyecto, visualización de `error.message` al guardar cambios y `pageSize: 50` en la pestaña de tareas.
- [MembersPanel.tsx](apps/frontend/src/features/projects/components/MembersPanel.tsx): `maxLength={120}` en el campo de invitación y textos actualizados al alcance MVP.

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
