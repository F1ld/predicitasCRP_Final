export const CAMPOS = [
  { nombre: "desde", etiqueta: "Desde", tipo: "date" },
  { nombre: "hasta", etiqueta: "Hasta", tipo: "date" },
  { nombre: "id_usuario", etiqueta: "ID de usuario", tipo: "id" },
  { nombre: "modulo", etiqueta: "Módulo", tipo: "text" },
  { nombre: "accion", etiqueta: "Acción", tipo: "text" },
  { nombre: "id_cita", etiqueta: "ID de cita", tipo: "id" },
  { nombre: "entidad_afectada", etiqueta: "Entidad afectada", tipo: "text" },
  { nombre: "id_entidad", etiqueta: "ID de entidad", tipo: "id" },
] as const;

export function idValido(valor: string): boolean {
  return /^[1-9]\d{0,18}$/.test(valor) && BigInt(valor) <= 9223372036854775807n;
}

export function leerFiltros(origen: Pick<URLSearchParams, "get"> | FormData): URLSearchParams {
  const filtros = new URLSearchParams();
  for (const campo of CAMPOS) {
    const valor = String(origen.get(campo.nombre) ?? "").trim();
    if (valor) filtros.set(campo.nombre, valor);
  }
  return filtros;
}

export function validarFiltros(filtros: URLSearchParams): string {
  for (const campo of CAMPOS) {
    const valor = filtros.get(campo.nombre);
    if (!valor) continue;
    if (campo.tipo === "id" && !idValido(valor)) return `${campo.etiqueta} debe ser un entero positivo válido.`;
    if (campo.tipo === "text" && Array.from(valor).length > 50) return `${campo.etiqueta} admite hasta 50 caracteres.`;
    if (campo.tipo === "date") {
      const fecha = new Date(`${valor}T00:00:00Z`);
      if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(fecha.getTime())
          || fecha.toISOString().slice(0, 10) !== valor || (campo.nombre === "hasta" && valor === "9999-12-31")) {
        return `${campo.etiqueta} debe ser una fecha válida.`;
      }
    }
  }
  const desde = filtros.get("desde");
  const hasta = filtros.get("hasta");
  return desde && hasta && desde > hasta ? "Hasta debe ser igual o posterior a Desde." : "";
}

export function rutaListado(filtros: URLSearchParams, pagina: number): string {
  const consulta = new URLSearchParams(filtros);
  if (pagina > 1) consulta.set("pagina", String(pagina));
  return consulta.size ? `/auditoria?${consulta}` : "/auditoria";
}

const fechaLima = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "America/Lima", hourCycle: "h23",
});

export function fechaEvento(valor: string): string {
  const fecha = new Date(valor);
  return Number.isFinite(fecha.getTime()) ? fechaLima.format(fecha) : "Fecha no disponible";
}
