export interface EventoAuditoria {
  id_log: number;
  creado_en: string;
  id_usuario: number | null;
  modulo: string;
  accion: string;
  entidad_afectada: string;
  id_entidad: number | null;
}

export interface PaginaAuditoria {
  total: number;
  pagina: number;
  limite: number;
  filas: EventoAuditoria[];
}

export type DatosEvento = Record<string, string | number | boolean>;

export interface DetalleAuditoria extends EventoAuditoria {
  nombre_usuario_actual: string | null;
  rol_usuario_actual: string | null;
  direccion_ip_enmascarada: string | null;
  datos_before: DatosEvento | null;
  datos_after: DatosEvento | null;
}
