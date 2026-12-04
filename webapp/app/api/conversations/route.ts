import { cookies } from "next/headers";
import { getAccessToken, jsonResponse, sameOriginRequest, supabaseConfig } from "../../../lib/auth-server";

export const dynamic = "force-dynamic";

async function proxy(request: Request, method: "GET" | "POST" | "DELETE") {
  if (method !== "GET" && !sameOriginRequest(request)) {
    return jsonResponse({ error: "Solicitud no permitida." }, 403);
  }
  const accessToken = await getAccessToken(await cookies());
  if (!accessToken) return jsonResponse({ error: "Inicia sesión para continuar." }, 401);
  const { url, key } = supabaseConfig();
  const upstreamUrl = new URL(`${url}/rest/v1/conversations`);
  let body: string | undefined;
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${accessToken}`,
  };

  if (method === "GET") {
    upstreamUrl.search = "select=id,title,data,created_at,updated_at&order=updated_at.desc";
  } else if (method === "POST") {
    let rows: unknown;
    try {
      rows = await request.json();
    } catch {
      return jsonResponse({ error: "Datos de conversación no válidos." }, 400);
    }
    if (!Array.isArray(rows) || rows.length > 500) {
      return jsonResponse({ error: "Límite de conversaciones excedido." }, 400);
    }
    headers["Content-Type"] = "application/json";
    headers.Prefer = "resolution=merge-duplicates,return=minimal";
    upstreamUrl.searchParams.set("on_conflict", "uid,id");
    body = JSON.stringify(rows);
  } else {
    const id = new URL(request.url).searchParams.get("id");
    if (!id || id.length > 200) return jsonResponse({ error: "Identificador de conversación no válido." }, 400);
    upstreamUrl.searchParams.set("id", `eq.${id}`);
    headers.Prefer = "return=minimal";
  }

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method,
      headers,
      body,
      cache: "no-store",
    });
  } catch {
    return jsonResponse({ error: "No se pudo conectar con el historial." }, 502);
  }
  const responseBody = method === "GET" || !upstream.ok ? await upstream.text() : null;
  return new Response(responseBody, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "application/json",
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request: Request) {
  return proxy(request, "GET");
}

export async function POST(request: Request) {
  return proxy(request, "POST");
}

export async function DELETE(request: Request) {
  return proxy(request, "DELETE");
}
