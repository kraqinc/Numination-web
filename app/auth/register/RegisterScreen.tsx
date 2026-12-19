"use client";

import { Loader2, Eye, EyeOff } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "../components/AuthShell";
import { GoogleIcon, GithubIcon } from "../components/OAuthIcons";
import { EMAIL_RE, MIN_PASSWORD_LENGTH, oauthRedirectTo } from "../lib/auth";
import { supabase } from "../../shared/lib/supabase";
import styles from "../auth.module.css";

export function RegisterScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const address = email.trim().toLowerCase();
    if (!EMAIL_RE.test(address)) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError("La contraseña debe tener al menos " + MIN_PASSWORD_LENGTH + " caracteres.");
      return;
    }
    setIsLoading(true);
    try {
      const { data, error: signError } = await supabase.auth.signUp({
        email: address,
        password,
        options: { emailRedirectTo: window.location.origin + "/auth/callback" },
      });
      if (signError) throw signError;
      router.replace(data.session
        ? "/auth/verify-age"
        : "/auth/verify-email?email=" + encodeURIComponent(address));
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo crear la cuenta. Inténtalo de nuevo.");
    } finally {
      setIsLoading(false);
    }
  }, [email, password, router]);

  async function handleOAuth(provider: "google" | "github") {
    setIsLoading(true);
    setError("");
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: oauthRedirectTo() },
      });
      if (oauthError) throw oauthError;
    } catch {
      setIsLoading(false);
      setError("No se pudo continuar con el proveedor. Inténtalo de nuevo.");
    }
  }

  return (
    <AuthShell title="Crear cuenta">
      <h1 className={styles.title}>Crea una cuenta de Numination</h1>
      <p className={styles.subtitle}>Tu espacio para convertir dudas en ideas.</p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <form onSubmit={handleSubmit} className={styles.stack} noValidate>
        <label className={styles.field}>
          <input type="email" autoComplete="email" placeholder="Correo electrónico" value={email} onChange={(event) => setEmail(event.target.value)} aria-label="Correo electrónico" />
        </label>
        <label className={styles.field}>
          <input type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Contraseña" value={password} onChange={(event) => setPassword(event.target.value)} aria-label="Contraseña" />
          <button type="button" className={styles.eyeBtn} onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}>
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </label>
        <button type="submit" className={styles.btnPrimary} disabled={isLoading}>
          {isLoading ? <Loader2 size={17} className={styles.spin} /> : null}
          Crear cuenta
        </button>
      </form>
      <div className={styles.divider}>o</div>
      <div className={styles.stack}>
        <button type="button" className={styles.btnSecondary} onClick={() => void handleOAuth("google")} disabled={isLoading}>
          <GoogleIcon /> Continuar con Google
        </button>
        <button type="button" className={styles.btnSecondary} onClick={() => void handleOAuth("github")} disabled={isLoading}>
          <GithubIcon /> Continuar con GitHub
        </button>
      </div>
      <p className={styles.footer}>
        ¿Ya tienes una cuenta? <Link href="/auth/login" className={styles.link}>Inicia sesión</Link>
      </p>
      <p className={styles.legal}>
        Al crear tu cuenta, aceptas los <Link href="/legal/terms">Términos de uso</Link> y la{" "}
        <Link href="/legal/privacy">Política de privacidad</Link> de Numination.
      </p>
    </AuthShell>
  );
}
