import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useConsulta } from "../../nucleo/api/useConsulta";
import Cargando from "../../nucleo/componentes/Cargando";
import Mensaje from "../../nucleo/componentes/Mensaje";
import { CAMPOS, fechaEvento, leerFiltros, rutaListado, validarFiltros } from "./consulta";
import type { PaginaAuditoria } from "./tipos";

export default function Auditoria() {
  const [parametros] = useSearchParams();
  const navegar = useNavigate();
  const filtros = leerFiltros(parametros);
  const pagina = Number(parametros.get("pagina") ?? "1");
  const error = validarFiltros(filtros)
    || (!Number.isInteger(pagina) || pagina < 1 || pagina > 2147483647 ? "La página solicitada no es válida." : "");

  return <div className="min-w-0 space-y-5">
    <div className="pagina-titulo">
      <div><h1>Auditoría</h1><p>Consulta los eventos de la bitácora. Fechas y horas de Lima.</p></div>
    </div>
    <Formulario key={filtros.toString()} filtros={filtros} aplicar={valores => navegar(rutaListado(valores, 1))} />
    {error ? <Mensaje>{error} <Link className="enlace-detalle" to="/auditoria">Ver todos los eventos</Link></Mensaje>
      : <Resultados filtros={filtros} pagina={pagina} />}
  </div>;
}

function Formulario({ filtros, aplicar }: { filtros: URLSearchParams; aplicar: (filtros: URLSearchParams) => void }) {
  const [error, setError] = useState("");
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const valores = leerFiltros(new FormData(evento.currentTarget));
    const mensaje = validarFiltros(valores);
    setError(mensaje);
    if (!mensaje) aplicar(valores);
  }
  return <form className="tarjeta space-y-4 p-4" aria-label="Filtrar eventos de auditoría" onSubmit={enviar}>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {CAMPOS.map(({ nombre, etiqueta, tipo }) => <div key={nombre}>
        <label className="mb-1 block text-sm font-medium" htmlFor={`audit-${nombre}`}>{etiqueta}</label>
        <input className="w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 py-2" id={`audit-${nombre}`}
          name={nombre} type={tipo === "date" ? "date" : "text"} inputMode={tipo === "id" ? "numeric" : undefined}
          maxLength={tipo === "text" ? 50 : tipo === "id" ? 19 : undefined} defaultValue={filtros.get(nombre) ?? ""} />
      </div>)}
    </div>
    <p className="text-sm text-slate-600">Módulo, acción y entidad se buscan por su valor exacto, por ejemplo AUTENTICACION o LOGIN.</p>
    {error && <Mensaje>{error}</Mensaje>}
    <div className="flex flex-wrap gap-2">
      <button className="boton" type="submit">Aplicar filtros</button>
      <button className="boton-secundario" type="button" onClick={evento => {
        const formulario = evento.currentTarget.form;
        if (formulario) for (const campo of CAMPOS) {
          const entrada = formulario.elements.namedItem(campo.nombre);
          if (entrada instanceof HTMLInputElement) entrada.value = "";
        }
        setError("");
        aplicar(new URLSearchParams());
      }}>Limpiar filtros</button>
    </div>
  </form>;
}

function Resultados({ filtros, pagina }: { filtros: URLSearchParams; pagina: number }) {
  const ruta = rutaListado(filtros, pagina);
  const { datos, cargando, error, reintentar } = useConsulta<PaginaAuditoria>(ruta);
  if (cargando) return <Cargando texto="Cargando eventos de auditoría…" />;
  if (error || !datos || !Array.isArray(datos.filas)) return <div className="space-y-3">
    <Mensaje>{error || "La respuesta de auditoría no tiene el formato esperado."}</Mensaje>
    <button className="boton-secundario" type="button" onClick={reintentar}>Reintentar consulta</button>
  </div>;

  const { filas, total, limite } = datos;
  const paginas = Math.max(1, Math.ceil(total / limite));
  const busqueda = ruta.slice("/auditoria".length);

  return <section className="min-w-0 space-y-3" aria-label="Resultados de auditoría">
    <p role="status"><strong>Eventos encontrados: {total}</strong></p>
    {filas.length ? <div className="tarjeta overflow-x-auto" role="region" aria-label="Tabla de eventos de auditoría" tabIndex={0}>
      <table className="w-full min-w-max text-left text-sm">
        <thead><tr>{["Evento", "Fecha y hora (Lima)", "Actor", "Módulo", "Acción", "Entidad afectada"].map(columna =>
          <th className="px-4 py-3" scope="col" key={columna}>{columna}</th>)}</tr></thead>
        <tbody>{filas.map(fila => <tr className="border-t border-slate-200" key={fila.id_log}>
          <th className="px-4 py-3" scope="row"><Link className="enlace-detalle" to={`/auditoria/${fila.id_log}${busqueda}`} aria-label={`Ver evento ${fila.id_log}`}>#{fila.id_log}</Link></th>
          <td className="px-4 py-3"><time dateTime={fila.creado_en}>{fechaEvento(fila.creado_en)}</time></td>
          <td className="px-4 py-3">{fila.id_usuario === null ? "Sin actor identificado" : `Usuario #${fila.id_usuario}`}</td>
          <td className="px-4 py-3">{fila.modulo}</td><td className="px-4 py-3">{fila.accion}</td>
          <td className="px-4 py-3">{fila.entidad_afectada}{fila.id_entidad === null ? "" : ` #${fila.id_entidad}`}</td>
        </tr>)}</tbody>
      </table>
    </div> : <Mensaje tipo="info">{total ? "Esta página no contiene eventos." : "No hay eventos para los filtros aplicados."}</Mensaje>}
    {(pagina > 1 || paginas > 1) && <nav className="flex flex-wrap items-center gap-3" aria-label="Paginación de auditoría">
      {pagina > paginas ? <Link className="boton-secundario" to={rutaListado(filtros, paginas)}>Ir a la última página disponible</Link>
        : <>
          {pagina > 1 && <Link className="boton-secundario" to={rutaListado(filtros, pagina - 1)}>Anterior</Link>}
          <span>Página {pagina} de {paginas}</span>
          {pagina < paginas && <Link className="boton-secundario" to={rutaListado(filtros, pagina + 1)}>Siguiente</Link>}
        </>}
    </nav>}
  </section>;
}
