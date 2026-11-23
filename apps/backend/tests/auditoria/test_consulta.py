from datetime import datetime, timezone

import pytest
from sqlalchemy import func, select

from app.modules.auditoria.models import AuditoriaEvento
from app.modules.auditoria.service import registrar_evento
from tests.conftest import cabecera


@pytest.mark.parametrize("rol", [None, "RECEPCION", "TECNICO_IA"])
def test_acceso_restringido_en_ambas_rutas(client, usuarios, rol):
    headers = cabecera(client, usuarios[rol]) if rol else {}
    for ruta in ("/auditoria", "/auditoria/1"):
        respuesta = client.get(ruta, headers=headers)
        assert respuesta.status_code == (403 if rol else 401)


def test_listado_filtra_jornada_de_lima_y_pagina_con_orden_estable(client, db, usuarios):
    admin = usuarios["ADMINISTRADOR"]
    headers = cabecera(client, admin)
    comun = dict(modulo="CITAS", accion="CAMBIO_ESTADO", entidad_afectada="citas",
                 direccion_ip="192.0.2.47", id_usuario=admin.id_usuario, id_entidad=37)
    eventos = [
        registrar_evento(db, momento=datetime.fromisoformat(fecha), **(comun | extras))
        for fecha, extras in (
            ("2026-11-23T04:59:59.999999+00:00", {}),
            ("2026-11-23T05:00:00+00:00", {}),
            ("2026-11-24T04:59:59.999999+00:00", {}),
            ("2026-11-24T04:59:59.999999+00:00", {}),
            ("2026-11-24T05:00:00+00:00", {}),
            ("2026-11-23T05:00:00+00:00", {"accion": "CREAR"}),
            ("2026-11-23T05:00:00+00:00", {"modulo": "OTRO"}),
            ("2026-11-23T05:00:00+00:00", {"id_usuario": None}),
            ("2026-11-23T05:00:00+00:00", {"id_entidad": 38}),
        )
    ]
    db.flush()
    params = {"desde": "2026-11-23", "hasta": "2026-11-23", "modulo": "CITAS",
              "accion": "CAMBIO_ESTADO", "id_usuario": admin.id_usuario, "id_cita": 37,
              "entidad_afectada": "citas", "id_entidad": 37, "limite": 2}
    for pagina, esperados in ((1, [eventos[3], eventos[2]]), (2, [eventos[1]]), (3, [])):
        respuesta = client.get("/auditoria", headers=headers, params=params | {"pagina": pagina})
        assert respuesta.status_code == 200, respuesta.text
        datos = respuesta.json()
        assert (datos["total"], datos["pagina"], datos["limite"]) == (3, pagina, 2)
        assert [fila["id_log"] for fila in datos["filas"]] == [evento.id_log for evento in esperados]
        assert all(set(fila) == {"id_log", "creado_en", "id_usuario", "modulo", "accion",
                                 "entidad_afectada", "id_entidad"} for fila in datos["filas"])
    vacia = client.get("/auditoria", headers=headers, params={"modulo": "SIN_COINCIDENCIAS"}).json()
    assert vacia == {"total": 0, "pagina": 1, "limite": 20, "filas": []}


def test_detalle_proyecta_campos_y_el_filtro_cita_usa_vinculos_registrados(client, db, usuarios):
    admin = usuarios["ADMINISTRADOR"]
    headers = cabecera(client, admin)
    evento = registrar_evento(
        db, modulo="LAB_AUDITORIA", accion="PREDICT", entidad_afectada="predicciones_ia",
        direccion_ip="2001:db8:abcd:1234::25", id_entidad=12, id_usuario=admin.id_usuario,
        datos_before={"estado_actual": "RECIBIDA", "observacion": "texto privado"},
        datos_after={"id_cita": 37, "version_modelo": "modelo-prueba", "token": "confidencial",
                     "resultado": {"dato_privado": "anidado"}},
        momento=datetime(2026, 11, 23, tzinfo=timezone.utc),
    )
    legado = registrar_evento(db, modulo="LAB_AUDITORIA", accion="LOGIN",
                             entidad_afectada="usuarios", direccion_ip="desconocida", id_entidad=37)
    oferta = registrar_evento(db, modulo="LAB_AUDITORIA", accion="OFERTAR",
                             entidad_afectada="cupos_liberados", direccion_ip="192.0.2.47", id_entidad=9)
    registrar_evento(db, modulo="REASIGNACION", accion="LIBERAR", entidad_afectada="cupos_liberados",
                     direccion_ip="192.0.2.47", id_entidad=9, datos_after={"id_cita_origen": 37})
    db.flush()
    cantidad = db.scalar(select(func.count()).select_from(AuditoriaEvento))
    lista = client.get("/auditoria", headers=headers, params={"id_cita": 37, "modulo": "LAB_AUDITORIA"})
    assert lista.status_code == 200, lista.text
    assert {fila["id_log"] for fila in lista.json()["filas"]} == {evento.id_log, oferta.id_log}
    assert client.get(f"/auditoria/{oferta.id_log}", headers=headers).json()["direccion_ip_enmascarada"] == "192.0.2.0/24"
    detalle = client.get(f"/auditoria/{evento.id_log}", headers=headers)
    assert detalle.status_code == 200, detalle.text
    datos = detalle.json()
    assert datos["rol_usuario_actual"] == "ADMINISTRADOR"
    assert datos["nombre_usuario_actual"] == admin.nombre_completo
    assert datos["direccion_ip_enmascarada"] == "2001:db8:abcd::/48"
    assert "direccion_ip" not in datos
    assert datos["datos_before"] == {"estado_actual": "RECIBIDA"}
    assert datos["datos_after"] == {"id_cita": 37, "version_modelo": "modelo-prueba"}
    datos_legado = client.get(f"/auditoria/{legado.id_log}", headers=headers).json()
    assert all(datos_legado[campo] is None for campo in ("id_usuario", "nombre_usuario_actual",
               "rol_usuario_actual", "direccion_ip_enmascarada", "datos_before", "datos_after"))
    assert db.scalar(select(func.count()).select_from(AuditoriaEvento)) == cantidad


def test_login_existente_es_visible_y_errores_siguen_el_contrato(client, usuarios):
    admin = usuarios["ADMINISTRADOR"]
    headers = cabecera(client, admin)
    lista = client.get("/auditoria", headers=headers, params={"id_usuario": admin.id_usuario,
                        "modulo": "AUTENTICACION", "accion": "LOGIN"})
    assert lista.status_code == 200, lista.text
    assert lista.json()["total"] == 1
    id_log = lista.json()["filas"][0]["id_log"]
    assert client.get(f"/auditoria/{id_log}", headers=headers).json()["datos_after"] == {"resultado": "EXITOSO"}

    invalidadas = (
        "/auditoria?desde=2026-11-24&hasta=2026-11-23", "/auditoria?hasta=9999-12-31",
        "/auditoria?limite=101", "/auditoria?pagina=0", "/auditoria?modulo=%20",
        "/auditoria?id_usuario=9223372036854775808", "/auditoria/0",
    )
    for ruta in invalidadas:
        respuesta = client.get(ruta, headers=headers)
        assert respuesta.status_code == 422, respuesta.text
        assert respuesta.json()["error"]["codigo"] == "VALIDACION"
    inexistente = client.get("/auditoria/9223372036854775807", headers=headers)
    assert inexistente.status_code == 404
    assert inexistente.json()["error"]["codigo"] == "NO_ENCONTRADO"
