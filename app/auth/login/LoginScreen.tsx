"use client";

import { Loader2, Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "../components/AuthShell";
import { GoogleIcon, GithubIcon } from "../components/OAuthIcons";
import {
  EMAIL_RE,
  fetchMe,
  oauthRedirectTo,
  passwordResetRedirectTo,
  reportLoginEvent,
  sanitizeNext,
} from "../lib/auth";
import { supabase } from "../../shared/lib/supabase";
import { urls } from "../../shared/lib/urls";
import styles from "../auth.module.css";

type Step = "options" | "password";

function oauthErrorMessage(code: string | null): string {
  switch (code) {
    case "sin_codigo": return "No se recibió el código de acceso. Intenta de nuevo.";
    case "proveedor_rechazado": return "El inicio de sesión fue cancelado o no autorizado.";
    default: return "No se pudo completar el inicio de sesión. Intenta de nuevo.";
  }
}

export function LoginScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("options");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    if (code) {
      setError(oauthErrorMessage(code));
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const destinationAfterLogin = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    return sanitizeNext(params.get("next"), urls.chat);
  }, []);

  const handleOAuth = useCallback(async (provider: "google" | "github") => {
    setError("");
    setIsLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: oauthRedirectTo() },
      });
      if (oauthError) throw oauthError;
    } catch {
      setIsLoading(false);
      setError("No se pudo iniciar sesión con el proveedor. Intenta de nuevo.");
    }
  }, []);

  function onEmailContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!EMAIL_RE.test(email.trim())) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }
    setStep("password");
  }

  async function onPasswordContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!password) {
      setError("Ingresa tu contraseña.");
      return;
    }
    setIsLoading(true);
    try {
      const { error: signError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signError) throw signError;
      await reportLoginEvent("email");
      const profile = await fetchMe();
      router.replace(profile && profile.user.ageVerified !== true ? "/auth/verify-age" : destinationAfterLogin());
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos iniciar sesión. Inténtalo de nuevo.");
    } finally {
      setIsLoading(false);
    }
  }

  async function requestPasswordReset() {
    setError("");
    setStatus("");
    if (!EMAIL_RE.test(email.trim())) {
      setError("Escribe primero el correo de tu cuenta.");
      return;
    }
    setIsLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: passwordResetRedirectTo() },
      );
      if (resetError) throw resetError;
      setStatus("Enviamos un enlace para restablecer tu contraseña.");
    } catch {
      setError("No se pudo enviar el enlace de recuperación.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthShell image="Login.webp" title="Inicio de sesión">
      {step === "options" ? (
        <>
          <h1 className={styles.title}>¿Qué vas a crear hoy?</h1>
          <p className={styles.subtitle}>Inicia sesión para volver a tu espacio de trabajo.</p>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <div className={styles.stack}>
            <button type="button" className={styles.btnSecondary} disabled={isLoading} onClick={() => void handleOAuth("google")}>
              {isLoading ? <Loader2 size={17} className={styles.spin} /> : <GoogleIcon />}
              Continuar con Google
            </button>
            <button type="button" className={styles.btnSecondary} disabled={isLoading} onClick={() => void handleOAuth("github")}>
              <GithubIcon /> Continuar con GitHub
            </button>
          </div>
          <div className={styles.divider}>o</div>
          <form onSubmit={onEmailContinue} className={styles.stack} noValidate>
            <label className={styles.field}>
              <input
                type="email"
                autoComplete="email"
                placeholder="Introduce tu correo electrónico"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoFocus
                aria-label="Correo electrónico"
              />
            </label>
            <button type="submit" className={styles.btnPrimary}>Continuar con correo electrónico</button>
          </form>
        </>
      ) : (
        <>
          <h1 className={styles.title}>Te damos la bienvenida</h1>
          <p className={styles.emailHint}>{email}</p>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          {status ? <p className={styles.success} role="status">{status}</p> : null}
          <form onSubmit={onPasswordContinue} className={styles.stack} noValidate>
            <label className={styles.field}>
              <Lock size={17} className={styles.fieldIcon} />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Contraseña"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoFocus
              />
              <button type="button" className={styles.eyeBtn} onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </label>
            <button type="submit" className={styles.btnPrimary} disabled={isLoading}>
              {isLoading ? <Loader2 size={17} className={styles.spin} /> : null}
              Iniciar sesión
            </button>
          </form>
          <button type="button" className={styles.linkMuted} onClick={() => void requestPasswordReset()}>¿Olvidaste tu contraseña?</button>
          <button type="button" className={styles.backRow} onClick={() => { setPassword(""); setError(""); setStatus(""); setStep("options"); }}>
            <ArrowLeft size={15} /> Usar otro correo
          </button>
        </>
      )}
      <p className={styles.footer}>
        ¿Primera vez en Numination?{" "}
        <Link href="/auth/register" className={styles.link}>Crea una cuenta</Link>
      </p>
      <p className={styles.legal}>
        Al continuar, aceptas los <Link href="/legal/terms">Términos de uso</Link> y la{" "}
        <Link href="/legal/privacy">Política de privacidad</Link> de Numination.
      </p>
    </AuthShell>
  );
}
