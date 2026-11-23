import { useEffect, useRef } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useConsulta } from "../../nucleo/api/useConsulta";
import Cargando from "../../nucleo/componentes/Cargando";
import Mensaje from "../../nucleo/componentes/Mensaje";
import { etiqueta } from "../../nucleo/formato/formato";
import { fechaEvento, idValido } from "./consulta";
import type { DatosEvento, DetalleAuditoria } from "./tipos";

export default function DetalleEvento() {
  const { idLog = "" } = useParams();
  const { search } = useLocation();
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => { titulo.current?.focus(); }, [idLog]);

  const valido = idValido(idLog);
  return <div className="min-w-0 space-y-5">
    <div className="pagina-titulo">
      <h1 ref={titulo} tabIndex={-1}>{valido ? `Evento #${idLog}` : "Evento de auditoría"}</h1>
      <Link className="boton-secundario" to={`/auditoria${search}`}>Volver a auditoría</Link>
    </div>
    {valido ? <Contenido idLog={idLog} /> : <Mensaje>El identificador del evento no es válido.</Mensaje>}
  </div>;
}

function Contenido({ idLog }: { idLog: string }) {
  const { datos, cargando, error, reintentar } = useConsulta<DetalleAuditoria>(`/auditoria/${idLog}`);
  if (cargando) return <Cargando texto="Cargando detalle del evento…" />;
  if (error || !datos) return <div className="space-y-3">
    <Mensaje>{error || "No se pudo leer el detalle del evento."}</Mensaje>
    <button className="boton-secundario" type="button" onClick={reintentar}>Reintentar detalle</button>
  </div>;

  const campos = [
    ["Fecha y hora (Lima)", fechaEvento(datos.creado_en)],
    ["Actor", datos.id_usuario === null ? "Sin actor identificado" : `Usuario #${datos.id_usuario}`],
    ["Nombre actual", datos.nombre_usuario_actual ?? "No disponible"],
    ["Rol actual", datos.rol_usuario_actual ? etiqueta(datos.rol_usuario_actual) : "No disponible"],
    ["Módulo", datos.modulo], ["Acción", datos.accion],
    ["Entidad afectada", datos.entidad_afectada],
    ["ID de entidad", datos.id_entidad ?? "Sin ID registrado"],
    ["Red IP enmascarada", datos.direccion_ip_enmascarada ?? "No disponible"],
  ];
  return <>
    <dl className="tarjeta grid gap-4 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
      {campos.map(([nombre, valor]) => <div key={nombre} className="min-w-0 wrap-anywhere">
        <dt className="font-semibold">{nombre}</dt><dd>{valor}</dd>
      </div>)}
    </dl>
    <div className="grid gap-4 lg:grid-cols-2">
      <Valores titulo="Datos anteriores" datos={datos.datos_before} />
      <Valores titulo="Datos posteriores" datos={datos.datos_after} />
    </div>
  </>;
}

function Valores({ titulo, datos }: { titulo: string; datos: DatosEvento | null }) {
  const entradas = Object.entries(datos ?? {});
  return <section className="tarjeta min-w-0 space-y-3 p-4">
    <h2 className="text-base font-semibold">{titulo}</h2>
    {entradas.length ? <dl className="space-y-2 wrap-anywhere text-sm">
      {entradas.map(([clave, valor]) => <div key={clave}>
        <dt className="font-medium">{clave.replaceAll("_", " ")}</dt>
        <dd>{typeof valor === "boolean" ? (valor ? "Sí" : "No") : valor}</dd>
      </div>)}
    </dl> : <p>{datos === null ? "Sin datos registrados." : "Sin campos visibles."}</p>}
  </section>;
}
