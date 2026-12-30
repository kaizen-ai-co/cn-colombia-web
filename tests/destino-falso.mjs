// Destino falso para las pruebas: guarda lo que recibe y responde según `modo`.
import { createServer } from "node:http";

export async function destinoFalso() {
  const estado = { modo: 201, recibidas: [], url: "", cerrar: () => {} };
  const servidor = createServer(async (req, res) => {
    let texto = "";
    for await (const parte of req) texto += parte;
    estado.recibidas.push({
      autorizacion: req.headers.authorization,
      cuerpo: texto ? JSON.parse(texto) : null,
    });
    if (estado.modo === "colgado") return;
    if (estado.modo === 302) res.setHeader("location", "/otro");
    res.writeHead(estado.modo, { "content-type": "application/json" }).end("{}");
  });
  await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));
  estado.url = `http://127.0.0.1:${servidor.address().port}/solicitudes`;
  estado.cerrar = () => {
    servidor.closeAllConnections();
    return new Promise((listo) => servidor.close(listo));
  };
  return estado;
}
