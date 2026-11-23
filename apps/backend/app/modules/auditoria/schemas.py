from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints


IdAuditoria = Annotated[int, Field(gt=0, le=2**63 - 1)]
TextoFiltro = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]


class FiltrosAuditoria(BaseModel):
    desde: date | None = None
    hasta: date | None = None
    id_usuario: IdAuditoria | None = None
    modulo: TextoFiltro | None = None
    accion: TextoFiltro | None = None
    entidad_afectada: TextoFiltro | None = None
    id_entidad: IdAuditoria | None = None
    id_cita: IdAuditoria | None = None
    pagina: int = Field(default=1, ge=1, le=2**31 - 1)
    limite: int = Field(default=20, ge=1, le=100)


class EventoAuditoriaOut(BaseModel):
    id_log: int
    creado_en: datetime
    id_usuario: int | None
    modulo: str
    accion: str
    entidad_afectada: str
    id_entidad: int | None


class AuditoriaPaginaOut(BaseModel):
    total: int
    pagina: int
    limite: int
    filas: list[EventoAuditoriaOut]


class AuditoriaDetalleOut(EventoAuditoriaOut):
    nombre_usuario_actual: str | None
    rol_usuario_actual: str | None
    direccion_ip_enmascarada: str | None
    datos_before: dict[str, str | int | float | bool] | None
    datos_after: dict[str, str | int | float | bool] | None
