import { createAuthClient, jsonResponse, sameOriginRequest } from "../../../../lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return jsonResponse({ error: "Solicitud no permitida." }, 403);
  let body: { email?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Solicitud no válida." }, 400);
  }
  const email = String(body.email || "").trim().slice(0, 320);
  if (!email) return jsonResponse({ error: "Escribe un correo válido." }, 400);

  const origin = new URL(request.url).origin;
  const { error } = await createAuthClient().auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/login`,
  });
  if (error) return jsonResponse({ error: error.message }, 400);
  return jsonResponse({ ok: true });
}
