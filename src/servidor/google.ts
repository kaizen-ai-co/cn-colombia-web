import { createHash } from "node:crypto";

/** Entrada con Google (OpenID Connect con código y PKCE). Solo pide el correo. */
export const hayGoogle = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const vuelta = (origen: string) => `${origen}/api/auth/callback`;

export const urlEntrada = (origen: string, estado: string, nonce: string, verificador: string) =>
  `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: vuelta(origen),
    response_type: "code",
    scope: "openid email",
    state: estado,
    nonce,
    code_challenge: createHash("sha256").update(verificador).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  })}`;

type Ficha = {
  iss?: string;
  aud?: string;
  exp?: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean;
};

/**
 * Cambia el código por el correo verificado. La ficha llega directo de Google por HTTPS,
 * así que se validan emisor, destinatario, vencimiento y nonce, sin repetir la firma.
 */
export async function correoDe(
  codigo: string,
  origen: string,
  nonce: string,
  verificador: string,
): Promise<string | null> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      code: codigo,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: vuelta(origen),
      grant_type: "authorization_code",
      code_verifier: verificador,
    }),
  });
  if (!r.ok) {
    console.error("Google rechazó el código:", r.status);
    return null;
  }
  const { id_token } = (await r.json()) as { id_token?: string };
  const parte = id_token?.split(".")[1];
  if (!parte) return null;
  const f = JSON.parse(Buffer.from(parte, "base64url").toString()) as Ficha;
  const valida =
    ["https://accounts.google.com", "accounts.google.com"].includes(f.iss ?? "") &&
    f.aud === process.env.GOOGLE_CLIENT_ID &&
    (f.exp ?? 0) * 1000 > Date.now() &&
    f.nonce === nonce &&
    f.email_verified === true;
  return valida && f.email ? f.email.toLowerCase() : null;
}
