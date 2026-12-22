import type { Acceso } from "@/panel/datos";
import { consultar } from "./db";

export const listarAccesos = () =>
  consultar<Acceso>("select correo, nivel from accesos order by creado, correo");
