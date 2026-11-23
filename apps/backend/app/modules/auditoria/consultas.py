"""Consultas de sesión sobre la bitácora propia, sin writes ni commit."""
from datetime import datetime
from copy import deepcopy
from dataclasses import dataclass

from sqlalchemy import and_, func, or_, select, true, tuple_
from sqlalchemy.orm import Session

from app.modules.auditoria.models import AuditoriaEvento


_COLUMNAS_LISTADO = (
    AuditoriaEvento.id_log, AuditoriaEvento.creado_en, AuditoriaEvento.id_usuario,
    AuditoriaEvento.modulo, AuditoriaEvento.accion, AuditoriaEvento.entidad_afectada,
    AuditoriaEvento.id_entidad,
)


def _vinculo_cita(columnas, id_cita):
    return or_(*(columna[campo].astext == str(id_cita)
                 for columna in (columnas.datos_before, columnas.datos_after)
                 for campo in ("id_cita", "id_cita_origen")))


def listar_eventos(db: Session, *, inicio, fin, id_usuario, modulo, accion,
                   entidad_afectada, id_entidad, id_cita, pagina, limite):
    filtros = [columna == valor for columna, valor in (
        (AuditoriaEvento.id_usuario, id_usuario), (AuditoriaEvento.modulo, modulo),
        (AuditoriaEvento.accion, accion), (AuditoriaEvento.entidad_afectada, entidad_afectada),
        (AuditoriaEvento.id_entidad, id_entidad),
    ) if valor is not None]
    if inicio is not None:
        filtros.append(AuditoriaEvento.creado_en >= inicio)
    if fin is not None:
        filtros.append(AuditoriaEvento.creado_en < fin)
    if id_cita is not None:
        # Ofertas y cambios de estado pueden conservar el ID de la entidad y omitir el de la cita.
        relacionados = AuditoriaEvento.__table__.alias("eventos_origen")
        entidades = select(relacionados.c.entidad_afectada, relacionados.c.id_entidad).where(
            relacionados.c.entidad_afectada.in_(("intervenciones", "cupos_liberados", "predicciones_ia")),
            relacionados.c.id_entidad.is_not(None), _vinculo_cita(relacionados.c, id_cita),
        )
        filtros.append(or_(
            and_(AuditoriaEvento.entidad_afectada == "citas", AuditoriaEvento.id_entidad == id_cita),
            _vinculo_cita(AuditoriaEvento, id_cita),
            tuple_(AuditoriaEvento.entidad_afectada, AuditoriaEvento.id_entidad).in_(entidades),
        ))

    # Mantener una sola sentencia para que el total y la página compartan snapshot.
    total = select(func.count().label("total")).select_from(AuditoriaEvento).where(*filtros).subquery()
    items = (select(*_COLUMNAS_LISTADO).where(*filtros)
             .order_by(AuditoriaEvento.creado_en.desc(), AuditoriaEvento.id_log.desc())
             .offset((pagina - 1) * limite).limit(limite).subquery())
    consulta = (select(total.c.total, items).select_from(total.outerjoin(items, true()))
                .order_by(items.c.creado_en.desc(), items.c.id_log.desc()))
    filas = db.execute(consulta).mappings().all()
    return filas[0]["total"], [fila for fila in filas if fila["id_log"] is not None]


def detalle_evento(db: Session, id_log: int):
    return db.execute(select(
        *_COLUMNAS_LISTADO, AuditoriaEvento.datos_before, AuditoriaEvento.datos_after,
        AuditoriaEvento.direccion_ip,
    ).where(AuditoriaEvento.id_log == id_log)).mappings().one_or_none()


@dataclass(frozen=True)
class EventoEntidad:
    id_log: int
    accion: str
    id_usuario: int | None
    creado_en: datetime
    datos_after: dict


def eventos_entidad(db: Session, *, modulo: str, entidad: str, id_entidad: int,
                    acciones: tuple[str, ...]) -> list[EventoEntidad]:
    """Proyección de bitácora: orden causal por ID, sin entregar ORM mutable."""
    rows = db.scalars(select(AuditoriaEvento).where(
        AuditoriaEvento.modulo == modulo, AuditoriaEvento.entidad_afectada == entidad,
        AuditoriaEvento.id_entidad == id_entidad, AuditoriaEvento.accion.in_(acciones),
    ).order_by(AuditoriaEvento.id_log))
    return [EventoEntidad(r.id_log, r.accion, r.id_usuario, r.creado_en, deepcopy(r.datos_after or {})) for r in rows]


def _logins(id_usuario: int):
    return (AuditoriaEvento.id_usuario == id_usuario) & (AuditoriaEvento.accion == "LOGIN")


def fallos_recientes(db: Session, id_usuario: int, desde: datetime, limite: int) -> list[datetime]:
    """Fallos posteriores al último éxito, desde el más reciente (D-009)."""
    ultimo_exito = db.scalar(
        select(func.max(AuditoriaEvento.creado_en))
        .where(_logins(id_usuario), AuditoriaEvento.datos_after["resultado"].astext == "EXITOSO")
    )
    consulta = (
        select(AuditoriaEvento.creado_en)
        .where(_logins(id_usuario), AuditoriaEvento.creado_en >= desde,
               AuditoriaEvento.datos_after["resultado"].astext == "FALLIDO")
        .order_by(AuditoriaEvento.creado_en.desc())
        .limit(limite)
    )
    if ultimo_exito is not None:
        consulta = consulta.where(AuditoriaEvento.creado_en > ultimo_exito)
    return list(db.scalars(consulta))


def hay_logout_desde(db: Session, id_usuario: int, momento: datetime) -> bool:
    return db.scalar(
        select(AuditoriaEvento.id_log)
        .where(AuditoriaEvento.id_usuario == id_usuario, AuditoriaEvento.accion == "LOGOUT",
               AuditoriaEvento.creado_en >= momento)
        .limit(1)
    ) is not None
