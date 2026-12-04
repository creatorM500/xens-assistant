import { cookies } from "next/headers";
import { createAuthClient, jsonResponse, sameOriginRequest, setAuthCookies } from "../../../../lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return jsonResponse({ error: "Solicitud no permitida." }, 403);
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Solicitud no válida." }, 400);
  }
  const email = String(body.email || "").trim().slice(0, 320);
  const password = String(body.password || "");
  if (!email || password.length < 8 || password.length > 1024) {
    return jsonResponse({ error: "Correo o contraseña no válidos." }, 400);
  }

  const origin = new URL(request.url).origin;
  const { data, error } = await createAuthClient().auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/login` },
  });
  if (error) return jsonResponse({ error: error.message }, 400);
  if (data.session) setAuthCookies(await cookies(), data.session);
  return jsonResponse({
    user: data.user ? { id: data.user.id, email: data.user.email } : null,
    requiresEmailConfirmation: !data.session,
  });
}
