import type { LinkPauta } from "@/panel/datos";
import { consultar } from "./db";

export const listarLinks = () =>
  consultar<LinkPauta>(
    `select codigo, ref, destino, plataforma, campana, anuncio, archivado
     from links order by archivado, creado desc`,
  );
