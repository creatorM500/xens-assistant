import { cookies } from "next/headers";
import { createAuthClient, jsonResponse, sameOriginRequest, setAuthCookies } from "../../../../lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return jsonResponse({ error: "Solicitud no permitida." }, 403);
  let body: { access_token?: unknown; refresh_token?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Sesión no válida." }, 400);
  }
  const accessToken = String(body.access_token || "");
  const refreshToken = String(body.refresh_token || "");
  if (!accessToken || !refreshToken || accessToken.length > 8192 || refreshToken.length > 8192) {
    return jsonResponse({ error: "Sesión no válida." }, 400);
  }

  const { data, error } = await createAuthClient().auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (error || !data.session || !data.user) {
    return jsonResponse({ error: "El enlace de acceso ha caducado. Solicita uno nuevo." }, 401);
  }
  setAuthCookies(await cookies(), data.session);
  return jsonResponse({ user: { id: data.user.id, email: data.user.email } });
}
