import type { AuthRequest, ClientInfo } from "@cloudflare/workers-oauth-provider";

export class OAuthError extends Error {
  constructor(
    public code: string,
    public description: string,
    public statusCode = 400,
  ) {
    super(description);
    this.name = "OAuthError";
  }

  toResponse(): Response {
    return new Response(
      JSON.stringify({ error: this.code, error_description: this.description }),
      { status: this.statusCode, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface OAuthStateResult { stateToken: string }
export interface ValidateStateResult { oauthReqInfo: AuthRequest; clearCookie: string }
export interface BindStateResult { setCookie: string }
export interface CSRFProtectionResult { token: string; setCookie: string }
export interface ValidateCSRFResult { clearCookie: string }

export function sanitizeText(text: string): string {
  return text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

export function sanitizeUrl(url: string): string {
  const normalized = url.trim();
  if (!normalized) return "";
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if ((code >= 0x00 && code <= 0x1f) || (code >= 0x7f && code <= 0x9f)) return "";
  }
  let parsed: URL;
  try { parsed = new URL(normalized); } catch { return ""; }
  if (!["https", "http"].includes(parsed.protocol.slice(0, -1).toLowerCase())) return "";
  return normalized;
}

export function generateCSRFProtection(): CSRFProtectionResult {
  const token = crypto.randomUUID();
  return {
    token,
    setCookie: `__Host-CSRF_TOKEN=${token}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=600`,
  };
}

export function validateCSRFToken(formData: FormData, request: Request): ValidateCSRFResult {
  const tokenFromForm = formData.get("csrf_token");
  if (!tokenFromForm || typeof tokenFromForm !== "string") {
    throw new OAuthError("invalid_request", "Missing CSRF token in form data");
  }
  const cookieHeader = request.headers.get("Cookie") ?? "";
  const csrfCookie = cookieHeader.split(";").map((c) => c.trim()).find((c) => c.startsWith("__Host-CSRF_TOKEN="));
  const tokenFromCookie = csrfCookie ? csrfCookie.substring("__Host-CSRF_TOKEN=".length) : null;
  if (!tokenFromCookie) throw new OAuthError("invalid_request", "Missing CSRF token cookie");
  if (tokenFromForm !== tokenFromCookie) throw new OAuthError("invalid_request", "CSRF token mismatch");
  return { clearCookie: "__Host-CSRF_TOKEN=; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=0" };
}

export async function createOAuthState(
  oauthReqInfo: AuthRequest,
  kv: KVNamespace,
  stateTTL = 600,
): Promise<OAuthStateResult> {
  const stateToken = crypto.randomUUID();
  await kv.put(`oauth:state:${stateToken}`, JSON.stringify(oauthReqInfo), { expirationTtl: stateTTL });
  return { stateToken };
}

export async function bindStateToSession(stateToken: string): Promise<BindStateResult> {
  const data = new TextEncoder().encode(stateToken);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashHex = Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return { setCookie: `__Host-CONSENTED_STATE=${hashHex}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=600` };
}

export async function validateOAuthState(request: Request, kv: KVNamespace): Promise<ValidateStateResult> {
  const url = new URL(request.url);
  const stateFromQuery = url.searchParams.get("state");
  if (!stateFromQuery) throw new OAuthError("invalid_request", "Missing state parameter");

  const storedDataJson = await kv.get(`oauth:state:${stateFromQuery}`);
  if (!storedDataJson) throw new OAuthError("invalid_request", "Invalid or expired state");

  const cookieHeader = request.headers.get("Cookie") ?? "";
  const consentedStateCookie = cookieHeader.split(";").map((c) => c.trim()).find((c) => c.startsWith("__Host-CONSENTED_STATE="));
  const consentedStateHash = consentedStateCookie ? consentedStateCookie.substring("__Host-CONSENTED_STATE=".length) : null;
  if (!consentedStateHash) throw new OAuthError("invalid_request", "Missing session binding cookie");

  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(stateFromQuery));
  const stateHash = Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
  if (stateHash !== consentedStateHash) throw new OAuthError("invalid_request", "State token does not match session");

  let oauthReqInfo: AuthRequest;
  try { oauthReqInfo = JSON.parse(storedDataJson) as AuthRequest; }
  catch { throw new OAuthError("server_error", "Invalid state data", 500); }

  await kv.delete(`oauth:state:${stateFromQuery}`);
  return { oauthReqInfo, clearCookie: "__Host-CONSENTED_STATE=; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=0" };
}

export async function isClientApproved(request: Request, clientId: string, cookieSecret: string): Promise<boolean> {
  const approvedClients = await getApprovedClientsFromCookie(request, cookieSecret);
  return approvedClients?.includes(clientId) ?? false;
}

export async function addApprovedClient(request: Request, clientId: string, cookieSecret: string): Promise<string> {
  const existing = (await getApprovedClientsFromCookie(request, cookieSecret)) ?? [];
  const updated = Array.from(new Set([...existing, clientId]));
  const payload = JSON.stringify(updated);
  const signature = await signData(payload, cookieSecret);
  return `__Host-APPROVED_CLIENTS=${signature}.${btoa(payload)}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=2592000`;
}

export interface ApprovalDialogOptions {
  client: ClientInfo | null;
  server: { name: string; logo?: string; description?: string };
  state: Record<string, unknown>;
  csrfToken: string;
  setCookie: string;
}

export function renderApprovalDialog(request: Request, options: ApprovalDialogOptions): Response {
  const { client, server, state, csrfToken, setCookie } = options;
  const encodedState = btoa(JSON.stringify(state));
  const serverName = sanitizeText(server.name);
  const clientName = client?.clientName ? sanitizeText(client.clientName) : "Unknown MCP Client";
  const serverDescription = server.description ? sanitizeText(server.description) : "";
  const logoUrl = server.logo ? sanitizeText(sanitizeUrl(server.logo)) : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${clientName} | Autorisation</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f9fafb; margin: 0; padding: 0; color: #333; }
    .container { max-width: 520px; margin: 3rem auto; padding: 1rem; }
    .card { background: #fff; border-radius: 12px; box-shadow: 0 8px 36px rgba(0,0,0,.1); padding: 2rem; }
    .header { text-align: center; margin-bottom: 1.5rem; }
    .logo { width: 56px; height: 56px; border-radius: 8px; object-fit: contain; }
    h1 { font-size: 1.25rem; font-weight: 600; margin: .75rem 0 0; }
    .desc { color: #666; font-size: .9rem; margin-top: .25rem; }
    .alert { font-size: 1.1rem; text-align: center; margin: 1.25rem 0; }
    .actions { display: flex; gap: 1rem; justify-content: flex-end; margin-top: 1.5rem; }
    button { padding: .65rem 1.5rem; border-radius: 8px; font-size: 1rem; font-weight: 500; cursor: pointer; border: none; }
    .btn-primary { background: #0055d4; color: #fff; }
    .btn-secondary { background: transparent; border: 1px solid #e5e7eb; color: #333; }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <div class="header">
        ${logoUrl ? `<img src="${logoUrl}" alt="${serverName}" class="logo">` : ""}
        <h1>${serverName}</h1>
        ${serverDescription ? `<p class="desc">${serverDescription}</p>` : ""}
      </div>
      <p class="alert"><strong>${clientName}</strong> demande l'accès à votre compte Qonto.</p>
      <form method="post" action="${new URL(request.url).pathname}">
        <input type="hidden" name="state" value="${encodedState}">
        <input type="hidden" name="csrf_token" value="${csrfToken}">
        <div class="actions">
          <button type="button" class="btn-secondary" onclick="window.history.back()">Annuler</button>
          <button type="submit" class="btn-primary">Autoriser</button>
        </div>
      </form>
    </div>
  </div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "frame-ancestors 'none'",
      "X-Frame-Options": "DENY",
      "Set-Cookie": setCookie,
    },
  });
}

async function getApprovedClientsFromCookie(request: Request, cookieSecret: string): Promise<string[] | null> {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) return null;
  const targetCookie = cookieHeader.split(";").map((c) => c.trim()).find((c) => c.startsWith("__Host-APPROVED_CLIENTS="));
  if (!targetCookie) return null;
  const cookieValue = targetCookie.substring("__Host-APPROVED_CLIENTS=".length);
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [signatureHex, base64Payload] = parts;
  const payload = atob(base64Payload);
  if (!(await verifySignature(signatureHex, payload, cookieSecret))) return null;
  try {
    const parsed = JSON.parse(payload);
    if (!Array.isArray(parsed) || !parsed.every((i) => typeof i === "string")) return null;
    return parsed as string[];
  } catch { return null; }
}

async function signData(data: string, secret: string): Promise<string> {
  const key = await importKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifySignature(signatureHex: string, data: string, secret: string): Promise<boolean> {
  const key = await importKey(secret);
  try {
    const sigBytes = new Uint8Array(signatureHex.match(/.{1,2}/g)!.map((b) => parseInt(b, 16)));
    return await crypto.subtle.verify("HMAC", key, sigBytes.buffer, new TextEncoder().encode(data));
  } catch { return false; }
}

async function importKey(secret: string): Promise<CryptoKey> {
  if (!secret) throw new Error("cookieSecret is required");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
