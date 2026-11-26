# Configuración local — IncrementoNisky

Guía para ejecutar **IncrementoNisky** completamente en local (pensado para desarrollo y demostración directa sin hosting externo).

## 1. Requisitos previos

- **Docker Desktop** (para PostgreSQL 18, Redis 8 y MinIO).
- **Bun** (`>= 1.3.x`). En Windows PowerShell:
  ```powershell
  powershell -c "irm bun.sh/install.ps1 | iex"
  ```
- **Python 3** *(opcional)*: solo si el cliente primario `wreq-js` falla al conectar con Moodle del ITLA y se requiere el fallback `curl_cffi`.

## 2. Levantar servicios de infraestructura

Desde la raíz del repositorio:

```powershell
docker compose up -d
```

Esto inicia:
- PostgreSQL en `localhost:5433` (base de datos `nisky`, usuario `admin`, contraseña `password`).
- Redis en `localhost:6379`.
- MinIO en `localhost:9000` (consola en `http://localhost:9001`).

## 3. Configurar variables de entorno (`.env`)

### Backend (`apps/backend/.env`)

Copia el archivo de ejemplo:

```powershell
Copy-Item apps/backend/.env.example apps/backend/.env
```

Asegúrate de definir valores reales y distintos para:
- `JWT_ACCESS_SECRET` (mínimo 32 caracteres).
- `APP_ENCRYPTION_KEY` (mínimo 32 caracteres, **distinto** de `JWT_ACCESS_SECRET` y del valor placeholder).
- Puedes generar ambos secretos en PowerShell con Node:
  ```powershell
  node -e "console.log('JWT=' + require('crypto').randomBytes(32).toString('base64')); console.log('ENC=' + require('crypto').randomBytes(32).toString('base64'));"
  ```
- *(Opcional, para pruebas de Web Push de recordatorios)* Genera llaves VAPID con:
  ```powershell
  bunx web-push generate-vapid-keys
  ```
  Y coloca `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` en `apps/backend/.env`, y `NEXT_PUBLIC_VAPID_PUBLIC_KEY` en `apps/frontend/.env`.

### Frontend (`apps/frontend/.env`)

```powershell
Copy-Item apps/frontend/.env.example apps/frontend/.env
```

Los valores por defecto de `.env.example` ya apuntan al entorno local (`http://localhost:4000` y proxy `/api/v1`).

## 4. Instalar dependencias, migrar y poblar la base de datos

### Backend

```powershell
cd apps/backend
bun install
bun run db:generate
bun run db:migrate
bun run db:seed
bun run dev
```

El seed crea por defecto (en `NODE_ENV=development`):
- Usuario administrador: `admin@nisky.local` / `admin123456`
- Configuración `publicSignup = true`

El backend queda disponible en `http://localhost:4000` (`GET /health`).

### Frontend

En otra terminal:

```powershell
cd apps/frontend
bun install
bun run dev
```

La aplicación web queda disponible en `http://localhost:3000`.

## 5. Verificación de línea base

```powershell
# Backend
cd apps/backend
bun run typecheck
bun run test

# Frontend
cd ../frontend
bun run lint
bun run test
bun run build
```

## 6. Notas para Windows

- **Prisma 7 y versión de Node.js:** Prisma 7 requiere Node.js `20.19+`, `22.12+` o `24.0+`. Si el equipo tiene Node `20.17` o anterior, usa `bun --bun x prisma generate` / `bun --bun x prisma migrate dev`, o instala dependencies con `bun install --ignore-scripts` (o actualiza Node.js a LTS).
- **Build de Next.js en Windows:** Si `bun run build` con Turbopack falla al procesar CSS en rutas con espacios/OneDrive, ejecuta `bun x next build --webpack`.
- **Docker Desktop:** Asegúrate de que el motor Linux de Docker Desktop esté iniciado antes de ejecutar `docker compose up -d`.

