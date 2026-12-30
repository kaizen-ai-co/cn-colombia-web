import { createPublicKey, verify, type webcrypto } from "node:crypto";

/**
 * Entrada con Google (OpenID Connect con `id_token`). Solo pide el correo.
 * No usa el secreto del cliente: Google firma la ficha y aquí se comprueba esa firma,
 * así que no hay ninguna clave de Google que guardar.
 */
export const hayGoogle = () => Boolean(process.env.GOOGLE_CLIENT_ID);

export const urlEntrada = (origen: string, estado: string, nonce: string) =>
  `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: `${origen}/api/auth/callback`,
    response_type: "id_token",
    scope: "openid email",
    state: estado,
    nonce,
    prompt: "select_account",
  })}`;

type Ficha = {
  iss?: string;
  aud?: string;
  exp?: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean;
  /** Dominio de la empresa. Google solo lo manda en cuentas de Workspace. */
  hd?: string;
};

const leer = <T>(parte: string) => JSON.parse(Buffer.from(parte, "base64url").toString()) as T;

export type Cuenta = { correo: string; empresa: string | null };

/** Cuenta verificada de una ficha firmada por Google, o null si algo no cuadra. */
export async function cuentaDe(ficha: string, nonce: string): Promise<Cuenta | null> {
  const [cabecera, datos, firma] = ficha.split(".");
  if (!cabecera || !datos || !firma || !nonce) return null;
  const { alg, kid } = leer<{ alg?: string; kid?: string }>(cabecera);
  if (alg !== "RS256") return null;

  const r = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`Google no entregó sus llaves: ${r.status}`);
  const { keys } = (await r.json()) as { keys: (webcrypto.JsonWebKey & { kid?: string })[] };
  const llave = keys.find((k) => k.kid === kid);
  if (!llave) return null;
  const firmada = verify(
    "RSA-SHA256",
    Buffer.from(`${cabecera}.${datos}`),
    createPublicKey({ key: llave, format: "jwk" }),
    Buffer.from(firma, "base64url"),
  );
  if (!firmada) return null;

  const f = leer<Ficha>(datos);
  const valida =
    ["https://accounts.google.com", "accounts.google.com"].includes(f.iss ?? "") &&
    f.aud === process.env.GOOGLE_CLIENT_ID &&
    (f.exp ?? 0) * 1000 > Date.now() &&
    f.nonce === nonce &&
    f.email_verified === true;
  return valida && f.email
    ? { correo: f.email.toLowerCase(), empresa: f.hd?.toLowerCase() ?? null }
    : null;
}
