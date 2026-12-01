# REP-05 · Visor de auditoría

Administración abre **Auditoría** desde el menú o por la ruta `/auditoria`. El listado y el detalle están protegidos por el rol `ADMINISTRADOR`. El visor usa las consultas de solo lectura del [contrato REP-05](../../backend/spec/rep-05.md).

- Los filtros por fechas, actor, módulo, acción, cita y entidad se pueden combinar. Las fechas se interpretan en Lima. Módulo, acción y entidad usan los valores exactos de la bitácora.
- Los filtros aplicados y la página se guardan en la URL. Aplicar un filtro vuelve a la primera página. La consulta y el total provienen del servidor.
- El detalle se solicita al abrir `/auditoria/:idLog`. El enlace de regreso conserva la página y los filtros. La hora se muestra en Lima y los valores de la bitácora se presentan como texto.
- La interfaz distingue ausencia de actor, datos ausentes y datos sin campos visibles según el contrato. El nombre y rol del actor se rotulan como actuales y la IP que se muestra ya está enmascarada por el backend.

La exportación cifrada a PDF y Excel se especifica por separado en el [ToDo del frontend](ToDo.md).

## Validación

La ejecución focalizada registró 23 pruebas aprobadas entre Auditoría y el registro de rutas de la aplicación. Pasaron la revisión de tipos, ESLint y la compilación de producción.

La suite completa, ejecutada con la zona horaria de Lima tras actualizar las expectativas de prueba de `MiCuenta.test.tsx` (ruta `/mi-cuenta` fuera del menú lateral) y `componentes.test.tsx` (dimensiones de `Marca`), registra 608 pruebas aprobadas y 0 fallos en las 38 suites del frontend.

Chromium probó la compilación contra el backend y PostgreSQL 16 desechables. Un inicio de sesión de Administración generó un evento que se localizó por módulo y acción. Se verificaron el detalle, la vuelta a la misma página con los filtros aplicados, la conversión a hora de Lima y la IP enmascarada. A 390 px se comprobó el desplazamiento horizontal dentro de la tabla y la navegación por teclado. Recepción y Técnico IA quedaron bloqueados tanto en el menú como en las URL directas del listado y el detalle.
