import type { RutaModulo } from "../../nucleo/layout/ranuras";
import Auditoria from "./Auditoria";
import DetalleEvento from "./DetalleEvento";

const rutas: RutaModulo[] = [
  { ruta: "/auditoria", elemento: <Auditoria />, roles: ["ADMINISTRADOR"] },
  { ruta: "/auditoria/:idLog", elemento: <DetalleEvento />, roles: ["ADMINISTRADOR"] },
];

export default rutas;
