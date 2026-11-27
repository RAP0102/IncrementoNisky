# IncrementoNisky (MVP)

Evolución incremental hacia un **Producto Mínimo Viable (MVP)** basado en [Nisky](https://github.com/LAS-Technologies/nisky), adaptado a ejecución local y enfocado exclusivamente en las **13 historias de usuario** definidas para el proyecto e integración con el aula virtual del **ITLA**.

## Funcionalidades del MVP

- **Autenticación y Administración (`NISKY-8`, `NISKY-9`, `NISKY-10`):** registro de cuentas con aprovisionamiento automático del proyecto `Personal`, inicio de sesión con correo o `@usuario`, JWT en memoria + refresh token `httpOnly` de 7 días y panel de administración paginado (10 en 10).
- **Tareas y Recordatorios (`NISKY-11`, `NISKY-12`, `NISKY-13`, `NISKY-25`):** creación, edición, subtareas, filtrado multicriterio (incluyendo responsable y `"Sin asignar"`), paginación de 50 en 50 y recordatorios con validación de fecha futura, repetición y posponer (`America/Santo_Domingo`).
- **Proyectos colaborativos (`NISKY-15`, `NISKY-16`, `NISKY-17`):** CRUD con límite de 20 proyectos, protección del proyecto `Personal`, invitaciones por correo o `@usuario` con aceptación/rechazo desde `/projects`, asignación de responsables y permisos colaborativos.
- **Integración ITLA (`NISKY-26`, `NISKY-27`):** conexión cifrada a `aulavirtual.itla.edu.do` (Moodle), proyecto automático `ITLA`, sincronización automática cada 3 horas y botón manual **Sincronizar** en el proyecto con idempotencia y prioridad por cercanía de entrega.
- **Vista de Inicio "Ver mi día" (`NISKY-24`):** resumen consolidado con bloque o evento activo/próximo, acceso a Pomodoro, lista **Por hacer** (atrasadas, hoy y prioridad alta/urgente sin fecha), hábitos de hoy, capturas rápidas y vista de los próximos 2 días.

## Stack tecnológico

- **Backend:** Bun `1.3.x+`, Express 5, TypeScript estricto, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL 18, Redis 8.
- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui, TanStack Query.

## Cómo ejecutarlo en otro equipo (Inicio rápido)

Consulta la guía completa paso a paso en **[LOCAL_SETUP.md](LOCAL_SETUP.md)**. Resumen rápido:

```bash
# 1. Clonar e iniciar PostgreSQL y Redis (Docker Desktop abierto)
git clone https://github.com/RonniRosario/IncrementoNisky.git
cd IncrementoNisky
docker compose up -d postgres redis

# 2. Copiar variables de entorno (ver detalles de secretos en LOCAL_SETUP.md)
cp apps/backend/.env.example apps/backend/.env
cp apps/frontend/.env.example apps/frontend/.env

# 3. Terminal 1: Backend (puerto 4000)
cd apps/backend
bun install
bun --bun x prisma generate
bun --bun x prisma db push
bun run db:seed
bun run dev

# 4. Terminal 2: Frontend (puerto 3000)
cd apps/frontend
bun install
bun run dev
# En Windows/OneDrive, si Turbopack falla: bun x next dev --webpack -p 3000
```

## Historial de versiones

El detalle de cada incremento (`v0.1.0` a `v1.0.1`) y su relación con las historias de usuario está documentado en **[CHANGELOG.md](CHANGELOG.md)**. Para reglas técnicas y convenciones internas, consulta **[AGENTS.md](AGENTS.md)**.
