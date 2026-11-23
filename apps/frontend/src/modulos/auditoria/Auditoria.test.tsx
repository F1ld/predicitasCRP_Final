import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { it, expect, vi } from "vitest";
import App from "../../App";
import { ContextoSesion } from "../../nucleo/auth/contexto";
import type { Rol } from "../../nucleo/api/tipos";

const evento = {
  id_log: 42, creado_en: "2026-11-23T04:30:00Z", id_usuario: null,
  modulo: "AUTENTICACION", accion: "LOGIN", entidad_afectada: "usuarios", id_entidad: null,
};
const detalle = {
  ...evento, nombre_usuario_actual: null, rol_usuario_actual: null,
  direccion_ip_enmascarada: "192.0.2.0/24", datos_before: null,
  datos_after: { resultado: "EXITOSO", activo: false, texto: "<b>texto literal</b>" },
};
const respuesta = (datos: unknown, status = 200) => new Response(JSON.stringify(datos), { status });

function mostrar(ruta: string, atender: (url: URL) => Response, rol: Rol = "ADMINISTRADOR") {
  const fetch = vi.fn(async (url: URL) => atender(url));
  vi.stubGlobal("fetch", fetch);
  render(<ContextoSesion.Provider value={{
    usuario: { id_usuario: 1, nombre_completo: "Operador de prueba", correo_institucional: "demo@predicitas.crp",
      rol, activo: true, creado_en: "", actualizado_en: null },
    cargando: false, mensajeSesion: "", iniciarSesion: vi.fn(), cerrarSesion: vi.fn(),
    tieneRol: (...roles) => roles.includes(rol),
  }}><MemoryRouter initialEntries={[ruta]}><App /></MemoryRouter></ContextoSesion.Provider>);
  return fetch;
}

it("pagina con los filtros vigentes, carga el detalle al abrirlo y vuelve a la misma página", async () => {
  const fetch = mostrar("/auditoria?accion=LOGIN", url => {
    if (url.pathname === "/auditoria/42") return respuesta(detalle);
    return respuesta({ total: 21, pagina: Number(url.searchParams.get("pagina") ?? 1), limite: 20, filas: [evento] });
  });
  expect(within(screen.getByRole("navigation", { name: "Principal" })).getByRole("link", { name: "Auditoría" })).toBeVisible();
  const siguiente = await screen.findByRole("link", { name: "Siguiente" });
  expect(screen.getByText(/22 nov\. 2026.*23:30/)).toBeInTheDocument();
  expect(fetch.mock.calls.map(([url]) => url.pathname)).toEqual(["/auditoria"]);
  await userEvent.click(siguiente);
  await userEvent.click(await screen.findByRole("link", { name: "Ver evento 42" }));
  expect(await screen.findByText("192.0.2.0/24")).toBeInTheDocument();
  expect(screen.getByText("Sin datos registrados.")).toBeInTheDocument();
  expect(screen.getByText("<b>texto literal</b>")).toBeInTheDocument();
  expect(screen.getByText("No")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Volver a auditoría" }));
  expect(await screen.findByText("Página 2 de 2")).toBeInTheDocument();
  expect(screen.getByLabelText("Acción")).toHaveValue("LOGIN");
  fireEvent.change(screen.getByLabelText("Acción"), { target: { value: "LOGOUT" } });
  await userEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
  expect(await screen.findByText("Página 1 de 2")).toBeInTheDocument();
  expect(fetch.mock.lastCall?.[0].search).toBe("?accion=LOGOUT");
});

it("valida los filtros y reintenta con los mismos parámetros", async () => {
  let fallar = true;
  const fetch = mostrar("/auditoria?id_cita=37", () => fallar
    ? respuesta({ error: { codigo: "ERROR", mensaje: "Fallo temporal" } }, 500)
    : respuesta({ total: 0, pagina: 1, limite: 20, filas: [] }));
  expect(await screen.findByText("Fallo temporal")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("ID de cita"), { target: { value: "0" } });
  await userEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
  expect(screen.getByText(/ID de cita debe ser/)).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(1);
  fallar = false;
  await userEvent.click(screen.getByRole("button", { name: "Reintentar consulta" }));
  expect(await screen.findByText(/No hay eventos/)).toBeInTheDocument();
  expect(fetch.mock.lastCall?.[0].search).toBe("?id_cita=37");
  await userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
  expect(screen.getByLabelText("ID de cita")).toHaveValue("");
  expect(fetch.mock.lastCall?.[0].search).toBe("");
});

it.each([
  ["/auditoria", "RECEPCION"], ["/auditoria/42", "RECEPCION"],
  ["/auditoria", "TECNICO_IA"], ["/auditoria/42", "TECNICO_IA"],
] as const)("restringe el acceso directo a %s para %s", (ruta, rol) => {
  const fetch = mostrar(ruta, () => respuesta(null), rol);
  expect(screen.getByRole("heading", { name: "No tienes permiso para esta sección" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Auditoría" })).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

it("muestra el error de detalle inexistente y permite volver", async () => {
  mostrar("/auditoria/42", () => respuesta({ error: { codigo: "NO_ENCONTRADO", mensaje: "El evento no existe" } }, 404));
  expect(await screen.findByRole("alert")).toHaveTextContent("El evento no existe");
  expect(screen.getByRole("link", { name: "Volver a auditoría" })).toHaveAttribute("href", "/auditoria");
});
