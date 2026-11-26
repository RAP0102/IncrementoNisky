# Changelog — IncrementoNisky

Todos los cambios relevantes de la evolución incremental hacia el MVP de **IncrementoNisky** se documentan en este archivo siguiendo [Versionado Semántico](https://semver.org/lang/es/).

## [v0.1.0] - 2026-11-26

### Relación con historias de usuario
- **NISKY-8 / NISKY-33** *(adaptado a entorno local)*: preparación de la línea base del proyecto y documentación reproducible para ejecución en local.

### Agregado
- [CHANGELOG.md](CHANGELOG.md) para registrar cada incremento, versión y relación con las historias de usuario del MVP.
- [LOCAL_SETUP.md](LOCAL_SETUP.md) con la guía paso a paso para levantar la infraestructura local (PostgreSQL, Redis, MinIO con Docker Compose), configurar `.env` en backend y frontend, ejecutar migraciones/seed de Prisma y verificar el entorno en Windows/local.

### Notas de línea base
- Punto de partida sobre la copia del repositorio Nisky en `RonniRosario/IncrementoNisky` (commit base `f066e83`).
- Sin cambios funcionales ni eliminación de módulos todavía; el recorte de alcance al MVP se planifica para `v0.2.0`.
