# REP-05 · Consulta administrativa de auditoría

El backend ofrece dos lecturas de la bitácora existente, reservadas al rol `ADMINISTRADOR`. Las respuestas no generan eventos ni alteran registros. El sistema mantiene sus tres roles vigentes. El Responsable de Calidad mencionado en el diseño requiere una decisión de acceso si debe consultar REP-05 con un rol propio.

## Listado

`GET /auditoria` devuelve `total`, `pagina`, `limite` y `filas`. La página inicial es 1 y el límite predeterminado es 20, con un máximo de 100. El total y la página salen de la misma sentencia SQL. Los resultados se ordenan por `creado_en` e `id_log` descendentes. Una página sin resultados devuelve `200` con `filas` vacío y conserva el total filtrado.

| Parámetro | Criterio |
| --- | --- |
| `desde`, `hasta` | Fechas de calendario de Lima. Los extremos son inclusivos. Pueden enviarse juntos o por separado. |
| `id_usuario` | ID interno del actor. |
| `modulo`, `accion`, `entidad_afectada` | Coincidencia exacta con el valor registrado. |
| `id_entidad` | ID interno de la entidad afectada. Se puede combinar con `entidad_afectada`. |
| `id_cita` | ID interno de cita. Coincide con la cita, con eventos que guardan su ID y con eventos de la misma intervención, cupo o predicción si existe un vínculo explícito en la bitácora. Los eventos históricos sin un vínculo verificable quedan fuera del filtro. |
| `pagina`, `limite` | Paginación del servidor. |

Los filtros se combinan entre sí. Cada fila trae `id_log`, `creado_en`, `id_usuario`, `modulo`, `accion`, `entidad_afectada` e `id_entidad`. Ambos IDs asociados pueden ser nulos. La fecha y hora se entrega con zona u offset para que el visor pueda mostrarla en Lima.

## Detalle

`GET /auditoria/{id_log}` incluye los campos del listado y añade `nombre_usuario_actual`, `rol_usuario_actual`, `direccion_ip_enmascarada`, `datos_before` y `datos_after`. El nombre y el rol se resuelven al consultar. El rol histórico del actor carece de un campo propio en la bitácora.

Los datos anteriores y posteriores se limitan a campos escalares de trazabilidad permitidos por el backend. Los textos libres, objetos anidados, credenciales y correos quedan fuera de la respuesta. La IP se proyecta como red IPv4 `/24` o IPv6 `/48` y queda nula cuando la entrada histórica es inválida. Una sesión ausente recibe `401`, un rol denegado `403`, un detalle inexistente `404` y parámetros inválidos `422`, con el formato de errores común.

## Validación

En PostgreSQL 16 desechable, con las migraciones vigentes y el rol operativo, pasaron 325 pruebas de Auditoría, Autenticación, Usuarios, Sistema, Reportes y Panel. La prueba de auditoría verificó que un inicio de sesión registrado por el flujo existente aparece en la consulta.

Con 50.000 eventos sintéticos, la mediana de diez consultas posteriores al calentamiento fue de 22,29 ms para la primera página sin filtros, 17,06 ms con filtros combinados y 56,62 ms para la trazabilidad por cita. Se midió la consulta desde el backend de laboratorio, sin concurrencia.

## Entregas relacionadas

El documento *Diseño de base de datos y reportes*, p. 22, requiere exportación cifrada a PDF y Excel. Se conserva como actividad separada en el [ToDo del backend](ToDo.md). La prueba del visor en navegador corresponde a la integración con el [frontend](../../frontend/spec/ToDo.md).
