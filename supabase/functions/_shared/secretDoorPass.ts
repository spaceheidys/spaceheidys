// A pass proves the visitor entered the right code. It is signed with a server-only key and
// bound to the stored code hash, so replacing the code cancels every pass already issued.
export const PASS_TTL_MS = 60 * 60 * 1000;

const encoder = new TextEncoder();

const hmacKey = (secret: string) =>
  crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

const message = (expires: number, codeHash: string) => encoder.encode(`secret-door-pass|${expires}|${codeHash}`);

export async function createPass(secret: string, codeHash: string, now = Date.now()): Promise<string> {
  const expires = now + PASS_TTL_MS;
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret), message(expires, codeHash)));
  return `${expires}.${Array.from(signature, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export async function isPassValid(pass: string | undefined, secret: string, codeHash: string | null, now = Date.now()): Promise<boolean> {
  const match = /^(\d{1,16})\.([0-9a-f]{64})$/.exec(pass ?? "");
  if (!match || !secret || !codeHash) return false;
  const expires = Number(match[1]);
  if (expires <= now) return false;
  const signature = new Uint8Array(match[2].match(/../g)!.map((h) => parseInt(h, 16)));
  return crypto.subtle.verify("HMAC", await hmacKey(secret), signature, message(expires, codeHash));
}
