import { cookies } from "next/headers";
import { getAccessToken, jsonResponse, sameOriginRequest, supabaseConfig } from "../../../lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return jsonResponse({ error: "Solicitud no permitida." }, 403);
  const accessToken = await getAccessToken(await cookies());
  if (!accessToken) return jsonResponse({ error: "Inicia sesión para continuar." }, 401);

  const { url, key } = supabaseConfig();
  let upstream: Response;
  try {
    upstream = await fetch(`${url}/functions/v1/license/chat`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": request.headers.get("content-type") || "application/json",
        Accept: request.headers.get("accept") || "application/json",
      },
      body: await request.arrayBuffer(),
      cache: "no-store",
    });
  } catch {
    return jsonResponse({ error: "No se pudo conectar con AINSLUP." }, 502);
  }

  const headers = new Headers({
    "Cache-Control": "no-store, no-transform",
    "X-Content-Type-Options": "nosniff",
  });
  const contentType = upstream.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
