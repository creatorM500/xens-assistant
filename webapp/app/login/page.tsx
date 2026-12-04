"use client";

import { FormEvent, useEffect, useState } from "react";

type Mode = "login" | "signup" | "reset" | "password";

async function postJson(path: string, body: Record<string, string>) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo completar la operación.");
  return data;
}

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function restoreLinkSession() {
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const accessToken = fragment.get("access_token");
      const refreshToken = fragment.get("refresh_token");
      const type = fragment.get("type");
      if (accessToken && refreshToken) {
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
        setBusy(true);
        try {
          await postJson("/api/auth/establish", {
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (cancelled) return;
          if (type === "recovery") {
            setMode("password");
            setMessage("Elige una contraseña nueva para tu cuenta.");
          } else {
            window.location.replace("/app");
          }
        } catch (error) {
          if (!cancelled) setMessage(error instanceof Error ? error.message : "El enlace ya no es válido.");
        } finally {
          if (!cancelled) setBusy(false);
        }
        return;
      }

      try {
        const response = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
        const session = await response.json().catch(() => ({}));
        if (!cancelled && session.user) window.location.replace("/app");
      } catch {
        // The login form remains available if checking the existing session fails.
      }
    }
    void restoreLinkSession();
    return () => { cancelled = true; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      if (mode === "reset") {
        await postJson("/api/auth/reset", { email });
        setMessage("Si hay una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.");
      } else if (mode === "signup") {
        const result = await postJson("/api/auth/signup", { email, password });
        if (result.user && !result.requiresEmailConfirmation) window.location.replace("/app");
        else setMessage("Cuenta creada. Revisa tu correo para confirmar la dirección.");
      } else if (mode === "password") {
        await postJson("/api/auth/password", { password });
        window.location.replace("/app");
      } else {
        await postJson("/api/auth/login", { email, password });
        window.location.replace("/app");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo completar la operación.");
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "signup"
    ? "Crear cuenta"
    : mode === "reset"
      ? "Restablecer contraseña"
      : mode === "password"
        ? "Nueva contraseña"
        : "Iniciar sesión";

  return (
    <main className="auth">
      <a href="/">← AINSLUP</a>
      <h1>{title}</h1>
      <p>La misma cuenta funciona en AINSLUP Web y Desktop.</p>
      <form onSubmit={submit} className="auth-form">
        {mode !== "password" && (
          <label>
            Correo
            <input
              type="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
              autoComplete="email"
            />
          </label>
        )}
        {(mode === "login" || mode === "signup" || mode === "password") && (
          <label>
            {mode === "password" ? "Contraseña nueva" : "Contraseña"}
            <input
              type="password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
              minLength={8}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </label>
        )}
        <button className="button" disabled={busy}>
          {busy ? "Procesando…" : title}
        </button>
      </form>
      {message && <p className="auth-message" role="status">{message}</p>}
      <div className="auth-links">
        {mode === "login" && (
          <>
            <button onClick={() => { setMessage(""); setMode("signup"); }}>Crear cuenta</button>
            <button onClick={() => { setMessage(""); setMode("reset"); }}>Olvidé mi contraseña</button>
          </>
        )}
        {mode !== "login" && mode !== "password" && (
          <button onClick={() => { setMessage(""); setMode("login"); }}>Volver a iniciar sesión</button>
        )}
      </div>
    </main>
  );
}
