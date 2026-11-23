# ToDo del backend

Archivo de tareas, decisiones y cambios pendientes del backend de PrediCitas CRP. Cuando una tarea se completa, se registra en changelog y se retira de este archivo, conservando la especificación vigente cuando corresponde.

## EDT 3.3.4.12 · REP-05 · Consulta administrativa de auditoría

La consulta de solo lectura y el detalle están implementados para `ADMINISTRADOR`. El [contrato de REP-05](rep-05.md) documenta filtros, campos visibles y permisos para integrar el [visor del frontend](../../frontend/spec/ToDo.md).

### Actividad 5 · Validar la consulta y su integración

- [ ] Ejecutar la prueba en navegador una vez integrado el frontend. Generar un evento mediante un flujo existente y comprobar que el visor muestra el mismo evento que devuelve la API.

### Actividad adicional · Exportación cifrada de REP-05

El documento *Diseño de base de datos y reportes*, p. 22, especifica PDF y Excel cifrados. La exportación se implementará como actividad propia antes de validar el alcance completo de REP-05.

- [ ] Definir el cifrado y el mecanismo de entrega de claves o contraseñas a los destinatarios autorizados. Acordar los límites de filas y el rol del Responsable de Calidad si necesita acceso propio.
- [ ] Implementar la descarga para `ADMINISTRADOR` con los filtros de REP-05 y la misma proyección de datos autorizada. Mantener la IP enmascarada y evitar exportar datos crudos de la bitácora.
- [ ] Verificar ambos formatos con archivos que requieran la clave acordada para abrirse y con pruebas de permisos, filtros y exclusión de datos restringidos.
