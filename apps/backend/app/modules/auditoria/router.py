from datetime import date, datetime, time, timedelta
from ipaddress import ip_address, ip_network
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errores import NoEncontrado, Validacion
from app.core.reloj import LIMA
from app.modules.auditoria import consultas
from app.modules.auditoria.schemas import AuditoriaDetalleOut, AuditoriaPaginaOut, FiltrosAuditoria
from app.modules.auth.public import requiere_roles
from app.modules.usuarios.public import por_id


router = APIRouter(prefix="/auditoria", tags=["auditoria"],
                   dependencies=[Depends(requiere_roles("ADMINISTRADOR"))])

# Proyectar únicamente valores escalares de campos de trazabilidad conocidos.
_CAMPOS_VISIBLES = {
    "activo", "rol", "resultado", "estado_actual", "estado_cita", "estado_cupo",
    "estado_intervencion", "target_no_show", "id_cita", "id_cita_origen", "id_intervencion",
    "id_cupo_liberado", "id_prediccion", "id_reasignacion", "id_oferta", "id_candidato",
    "id_usuario", "version_modelo", "version_dataset", "nivel_riesgo", "formato",
    "consentimiento_optout", "confirmacion_humana", "medio_confirmacion", "canal_contacto",
}


def _datos_visibles(datos):
    if not isinstance(datos, dict):
        return None
    return {campo: valor for campo, valor in datos.items()
            if campo in _CAMPOS_VISIBLES and type(valor) in (str, int, float, bool)}


def _ip_enmascarada(direccion: str) -> str | None:
    try:
        ip = ip_address(direccion)
    except ValueError:
        return None
    if ip.version == 6 and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    prefijo = 24 if ip.version == 4 else 48
    return str(ip_network(f"{ip}/{prefijo}", strict=False))


@router.get("", response_model=AuditoriaPaginaOut)
def listar(filtros: Annotated[FiltrosAuditoria, Query()], db: Session = Depends(get_db)):
    desde, hasta = filtros.desde, filtros.hasta
    if hasta == date.max or (desde is not None and hasta is not None and desde > hasta):
        mensaje = "El límite debe ser válido e igual o posterior a desde."
        raise Validacion(mensaje, campos={"hasta": mensaje})
    inicio = datetime.combine(desde, time.min, tzinfo=LIMA) if desde is not None else None
    fin = datetime.combine(hasta + timedelta(days=1), time.min, tzinfo=LIMA) if hasta is not None else None
    total, filas = consultas.listar_eventos(db, inicio=inicio, fin=fin,
                                           **filtros.model_dump(exclude={"desde", "hasta"}))
    return AuditoriaPaginaOut(total=total, pagina=filtros.pagina, limite=filtros.limite, filas=filas)


@router.get("/{id_log}", response_model=AuditoriaDetalleOut)
def detalle(id_log: Annotated[int, Path(gt=0, le=2**63 - 1)], db: Session = Depends(get_db)):
    fila = consultas.detalle_evento(db, id_log)
    if fila is None:
        raise NoEncontrado("No existe el evento de auditoría solicitado")
    datos = dict(fila)
    id_usuario = datos["id_usuario"]
    usuario = por_id(db, id_usuario) if id_usuario is not None else None
    direccion = datos.pop("direccion_ip")
    datos["datos_before"] = _datos_visibles(datos["datos_before"])
    datos["datos_after"] = _datos_visibles(datos["datos_after"])
    return AuditoriaDetalleOut(
        **datos, nombre_usuario_actual=usuario.nombre_completo if usuario else None,
        rol_usuario_actual=usuario.rol if usuario else None,
        direccion_ip_enmascarada=_ip_enmascarada(direccion),
    )
