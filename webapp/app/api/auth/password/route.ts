import { cookies } from "next/headers";
import { getAccessToken, jsonResponse, sameOriginRequest, supabaseConfig } from "../../../../lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return jsonResponse({ error: "Solicitud no permitida." }, 403);
  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Solicitud no válida." }, 400);
  }
  const password = String(body.password || "");
  if (password.length < 8 || password.length > 1024) {
    return jsonResponse({ error: "La contraseña debe tener al menos 8 caracteres." }, 400);
  }

  const store = await cookies();
  const accessToken = await getAccessToken(store);
  if (!accessToken) return jsonResponse({ error: "La sesión de recuperación caducó. Solicita otro enlace." }, 401);
  const { url, key } = supabaseConfig();
  const response = await fetch(`${url}/auth/v1/user`, {
    method: "PUT",
    headers: {
      apikey: key,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password }),
    cache: "no-store",
  });
  if (!response.ok) return jsonResponse({ error: "No se pudo actualizar la contraseña." }, 400);
  return jsonResponse({ ok: true });
}
