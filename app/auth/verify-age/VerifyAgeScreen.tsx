"use client";

import { ArrowRight, LockKeyhole } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthCard, AuthShell } from "../components/AuthShell";
import PremiumSkeleton from "../components/PremiumSkeleton";
import { declareAge, fetchMe, getSessionUser } from "../lib/auth";
import { supabase } from "../../shared/lib/supabase";
import { urls } from "../../shared/lib/urls";
import styles from "../auth.module.css";

export function VerifyAgeScreen() {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const checkState = useCallback(async () => {
    try {
      const user = await getSessionUser();
      if (!user) {
        router.replace("/auth/login");
        return;
      }
      const profile = await fetchMe();
      if (profile?.user.ageVerified) {
        router.replace(urls.chat);
        router.refresh();
      }
    } catch (cause) {
      if (cause instanceof Error && /caducado|sesión/i.test(cause.message)) router.replace("/auth/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { void checkState(); }, [checkState]);

  async function confirmAge() {
    if (!confirmed || saving) return;
    setSaving(true);
    setError("");
    try {
      const verified = await declareAge(true);
      if (verified !== true) throw new Error("El servidor no confirmó la verificación.");
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const { error: updateError } = await supabase.auth.updateUser({
          data: {
            ...(data.user.user_metadata ?? {}),
            age_14_plus: true,
            banned_underage: false,
            numination_email_pending: false,
          },
        });
        if (updateError) throw updateError;
      }
      router.replace(urls.chat);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo verificar la edad.");
    } finally {
      setSaving(false);
    }
  }

  async function under14() {
    setSaving(true);
    setError("");
    try {
      await declareAge(false);
    } catch {
      // The backend blocks this account intentionally.
    } finally {
      await supabase.auth.signOut();
      router.replace("/auth/blocked");
      setSaving(false);
    }
  }

  if (loading) return <main className={styles.loadingPage}><PremiumSkeleton /></main>;

  return (
    <AuthShell title="Antes de empezar" wide>
      <h1 className={styles.displayTitle}>Antes de empezar</h1>
      <p className={styles.displaySubtitle}>Confirma este requisito para continuar a tu cuenta</p>
      <AuthCard>
        <label className={styles.ageConsent}>
          <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
          <span>
            Confirmo que tengo 14 años o más y acepto las{" "}
            <Link href="/legal/terms">condiciones de uso</Link> y la{" "}
            <Link href="/legal/privacy">política de privacidad</Link> de Numination.
          </span>
        </label>
        {error ? <p role="alert" className={styles.error}>{error}</p> : null}
        <button type="button" onClick={() => void confirmAge()} disabled={!confirmed || saving} className={styles.btnPrimary}>
          {saving ? "Verificando…" : "Confirmar y continuar"}
          <ArrowRight size={15} />
        </button>
      </AuthCard>
      <button type="button" className={styles.underAge} onClick={() => void under14()} disabled={saving}>
        <LockKeyhole size={13} /> Tengo menos de 14 años
      </button>
    </AuthShell>
  );
}
