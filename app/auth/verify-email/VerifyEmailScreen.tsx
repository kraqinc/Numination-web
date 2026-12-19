"use client";

import { RefreshCw } from "lucide-react";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AuthCard, AuthShell } from "../components/AuthShell";
import PremiumSkeleton from "../components/PremiumSkeleton";
import { EMAIL_RE, fetchMe } from "../lib/auth";
import { supabase } from "../../shared/lib/supabase";
import { urls } from "../../shared/lib/urls";
import styles from "../auth.module.css";

function VerifyEmailContent() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const finishVerification = useCallback(async () => {
    const profile = await fetchMe();
    router.replace(profile?.user.ageVerified ? urls.chat : "/auth/verify-age");
    router.refresh();
  }, [router]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        if (alive && data.user?.email_confirmed_at) {
          await finishVerification();
          return;
        }
      } catch {
        // Signup sessions are normally absent until the verification code is accepted.
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [finishVerification]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStatus("");
    const token = code.replace(/\D/g, "");
    if (!EMAIL_RE.test(email)) {
      setError("No encontramos el correo del registro. Usa otra cuenta e inténtalo de nuevo.");
      return;
    }
    if (token.length !== 6) {
      setError("Introduce el código de verificación de 6 dígitos.");
      return;
    }
    setChecking(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token,
        type: "signup",
      });
      if (verifyError) throw verifyError;
      setStatus("Correo verificado correctamente.");
      await finishVerification();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo verificar el código.");
    } finally {
      setChecking(false);
    }
  }

  async function resend() {
    if (!EMAIL_RE.test(email) || resending) return;
    setResending(true);
    setError("");
    setStatus("");
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
      });
      if (resendError) throw resendError;
      setStatus("Enviamos un nuevo código de verificación. Revisa también la carpeta de spam.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo reenviar el código.");
    } finally {
      setResending(false);
    }
  }

  if (loading) return <main className={styles.loadingPage}><PremiumSkeleton /></main>;

  return (
    <AuthShell title="Verifica tu correo" wide>
      <h1 className={styles.displayTitle}>Imagina lo que está por nacer</h1>
      <p className={styles.displaySubtitle}>Tu espacio para convertir dudas en ideas</p>
      <AuthCard>
        <h2 className={styles.cardTitle}>Confirma tu bandeja de entrada</h2>
        <p className={styles.otpHint}>Abre el enlace o introduce el código que enviamos a</p>
        <p className={styles.emailAddress}>{EMAIL_RE.test(email) ? email : "tu correo registrado"}</p>
        <form onSubmit={submit} className={styles.stack} noValidate>
          <label className={styles.otpHint} htmlFor="verification-code">¿Recibiste un código en lugar del enlace? Escríbelo aquí.</label>
          <input
            id="verification-code"
            className={styles.otpInput}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Código de verificación"
            aria-label="Código de verificación de seis dígitos"
          />
          <button type="submit" className={styles.btnPrimary} disabled={checking || code.length !== 6}>
            {checking ? <RefreshCw size={15} className={styles.spin} /> : null}
            Confirmar correo
          </button>
        </form>
        <p className={styles.resendLine}>
          ¿No te llegó el mail? <button type="button" onClick={() => void resend()} disabled={resending || !EMAIL_RE.test(email)}>
            {resending ? "Enviando…" : "Enviar de nuevo"}
          </button>
        </p>
        {status ? <p role="status" className={styles.success}>{status}</p> : null}
        {error ? <p role="alert" className={styles.error}>{error}</p> : null}
      </AuthCard>
      <p className={styles.switchAccount}>¿Correo incorrecto? <Link href="/auth/login">Usar otra cuenta</Link></p>
    </AuthShell>
  );
}

export function VerifyEmailScreen() {
  return (
    <Suspense fallback={<main className={styles.loadingPage}><PremiumSkeleton /></main>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
