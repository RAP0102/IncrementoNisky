# Guía de instalación y ejecución local — IncrementoNisky

Esta guía explica paso a paso cómo clonar, configurar y ejecutar **IncrementoNisky (MVP)** desde cero en otra computadora (Windows, macOS o Linux) sin depender de hosting externo.

---

## 1. Requisitos previos

1. **Git**
2. **Docker Desktop** (iniciado y con el motor de contenedores activo)
3. **Bun** (`>= 1.3.x`):
   - **Windows (PowerShell):**
     ```powershell
     powershell -c "irm bun.sh/install.ps1 | iex"
     ```
   - **macOS / Linux:**
     ```bash
     curl -fsSL https://bun.sh/install | bash
     ```
4. **Python 3** *(opcional)*: solo si el cliente primario `wreq-js` falla al conectarse al aula virtual del ITLA y se necesita el fallback `curl_cffi` (`cd apps/backend && bash scripts/setup_moodle.sh`).

---

## 2. Clonar el repositorio

```bash
git clone https://github.com/RonniRosario/IncrementoNisky.git
cd IncrementoNisky
```

---

## 3. Levantar PostgreSQL y Redis con Docker

Desde la raíz del repositorio:

```bash
docker compose up -d postgres redis
```

Esto inicia:
- **PostgreSQL 18** en `localhost:5433` (base `nisky`, usuario `admin`, contraseña `password`).
- **Redis 8** en `localhost:6379`.

> **Importante:** No ejecutes `docker compose up -d` sin indicar los servicios, porque `docker-compose.yml` incluye `minio/minio` cuya imagen pública en Docker Hub puede devolver `pull access denied`. MinIO es **opcional** (solo se usa para subir avatares a S3) y todo el MVP funciona sin él.

Para comprobar que ambos contenedores están activos:

```bash
docker ps
```

---

## 4. Configurar las variables de entorno (`.env`)

Los archivos `.env` no se suben a Git. Debes crearlos a partir de los `.env.example`.

### 4.1 Backend (`apps/backend/.env`)

- **Windows (PowerShell):**
  ```powershell
  Copy-Item apps/backend/.env.example apps/backend/.env
  ```
- **macOS / Linux:**
  ```bash
  cp apps/backend/.env.example apps/backend/.env
  ```

Abre `apps/backend/.env` y **cambia obligatoriamente** estas dos variables (deben tener al menos 32 caracteres y ser distintas entre sí; si dejas los textos placeholder, fallará la autenticación o el cifrado del aula virtual ITLA):

- `JWT_ACCESS_SECRET`
- `APP_ENCRYPTION_KEY`

Puedes generar dos claves seguras con:

```bash
bun -e "const c = require('crypto'); console.log('JWT_ACCESS_SECRET=' + c.randomBytes(32).toString('base64')); console.log('APP_ENCRYPTION_KEY=' + c.randomBytes(32).toString('base64'));"
```

> **Nota sobre Web Push (opcional):** `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` pueden dejarse vacías en local. Si deseas probar notificaciones push en el navegador, genéralas con `bunx web-push generate-vapid-keys` y colócalas en `apps/backend/.env` y en `NEXT_PUBLIC_VAPID_PUBLIC_KEY` dentro de `apps/frontend/.env`.

### 4.2 Frontend (`apps/frontend/.env`)

- **Windows (PowerShell):**
  ```powershell
  Copy-Item apps/frontend/.env.example apps/frontend/.env
  ```
- **macOS / Linux:**
  ```bash
  cp apps/frontend/.env.example apps/frontend/.env
  ```

Los valores de `apps/frontend/.env.example` ya apuntan por defecto al backend local (`http://localhost:4000` y proxy `/api/v1`).

---

## 5. Instalar dependencias, sincronizar la base de datos y arrancar

Necesitarás **dos terminales**.

### Terminal 1 — Backend (`http://localhost:4000`)

```bash
cd apps/backend
bun install
bun --bun x prisma generate
bun --bun x prisma db push
bun run db:seed
bun run dev
```

> **Por qué usar `prisma db push` y `bun --bun`:**
> - Se usa `bun --bun x prisma ...` porque Prisma 7 requiere Node.js `20.19+` / `22.12+` y con `--bun` evita fallos si el sistema tiene una versión anterior de Node.
> - Se usa `prisma db push` (en lugar de `prisma migrate dev`) porque en `v0.2.0` se eliminaron modelos fuera del alcance MVP de `schema.prisma`, y `db push` sincroniza directamente el esquema MVP limpio sobre PostgreSQL.

El comando `bun run db:seed` crea por defecto (cuando `NODE_ENV=development`):
- **Administrador inicial:** `admin@nisky.local` / `admin123456`
- **Registro público habilitado:** `publicSignup = true`

Puedes comprobar que el backend responde abriendo `http://localhost:4000/health` (debe devolver `{"status":"ok",...}`).

### Terminal 2 — Frontend (`http://localhost:3000`)

```bash
cd apps/frontend
bun install
bun run dev
```

> **Nota para Windows (OneDrive / rutas con espacios):** Si `bun run dev` o `bun run build` falla con error de Turbopack/PostCSS, usa Webpack explícitamente:
> ```powershell
> bun x next dev --webpack -p 3000
> ```
> Y para build de producción:
> ```powershell
> bun x next build --webpack
> ```

---

## 6. Abrir y usar la aplicación

1. Entra en **`http://localhost:3000`** desde tu navegador.
2. Puedes:
   - Crear un usuario nuevo en **`http://localhost:3000/register`** (crea automáticamente su proyecto **Personal**).
   - O iniciar sesión como administrador en **`http://localhost:3000/login`** con `admin@nisky.local` / `admin123456`.
3. Para conectar tu aula virtual del **ITLA**, ve a **Ajustes** (`/settings`), sección de integraciones universitarias, elige usuario/contraseña o token de `aulavirtual.itla.edu.do`, y luego sincroniza desde allí o usando el botón **Sincronizar** dentro del proyecto **ITLA**.

---

## 7. Verificación y pruebas automatizadas

```bash
# Backend
cd apps/backend
bun run typecheck
bun run test

# Frontend
cd ../frontend
bun run lint
bun run test
bun x next build --webpack
```

---

## 8. Detener el entorno al terminar

1. Detén ambas terminales con `Ctrl + C`.
2. Para apagar los contenedores sin perder tus datos de la base de datos:
   ```bash
   docker compose stop
   ```
   *(Para volver a encenderlos luego, solo ejecuta `docker compose start postgres redis` o `docker compose up -d postgres redis`).*
