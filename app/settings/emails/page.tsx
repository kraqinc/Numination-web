"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, Loader2, Mail, ShieldCheck, Check } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import { apiFetch } from "@/app/chat/lib/api";
import styles from "./emails.module.css";

type PreferenceKey = "login_alerts_enabled" | "product_updates_enabled" | "newsletter_enabled";
type Preferences = Record<PreferenceKey, boolean>;
const DEFAULTS: Preferences = {
  login_alerts_enabled: true,
  product_updates_enabled: false,
  newsletter_enabled: false,
};
const OPTIONS: { key: PreferenceKey; title: string; description: string; icon: typeof Bell }[] = [
  { key: "login_alerts_enabled", title: "Nuevo inicio de sesión detectado", description: "Avisos de seguridad cuando se detecte un inicio de sesión nuevo.", icon: ShieldCheck },
  { key: "product_updates_enabled", title: "Nuevas actualizaciones", description: "Novedades de Numination, funciones nuevas y cambios importantes.", icon: Bell },
  { key: "newsletter_enabled", title: "Newsletter", description: "Resúmenes de novedades y anuncios de producto por correo.", icon: Mail },
];

export default function EmailPreferencesPage() {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<PreferenceKey | "">("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<Partial<Preferences>>("/email-preferences");
      setPreferences({
        login_alerts_enabled: typeof data.login_alerts_enabled === "boolean" ? data.login_alerts_enabled : true,
        product_updates_enabled: typeof data.product_updates_enabled === "boolean" ? data.product_updates_enabled : false,
        newsletter_enabled: typeof data.newsletter_enabled === "boolean" ? data.newsletter_enabled : false,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar las preferencias.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  async function change(key: PreferenceKey, value: boolean) {
    if (saving) return;
    const previous = preferences[key];
    setPreferences((current) => ({ ...current, [key]: value }));
    setSaving(key);
    setError("");
    try {
      const updated = await apiFetch<Partial<Preferences>>("/email-preferences", {
        method: "PATCH",
        body: JSON.stringify({ [key]: value }),
      });
      setPreferences((current) => ({
        login_alerts_enabled: typeof updated.login_alerts_enabled === "boolean" ? updated.login_alerts_enabled : current.login_alerts_enabled,
        product_updates_enabled: typeof updated.product_updates_enabled === "boolean" ? updated.product_updates_enabled : current.product_updates_enabled,
        newsletter_enabled: typeof updated.newsletter_enabled === "boolean" ? updated.newsletter_enabled : current.newsletter_enabled,
      }));
    } catch (cause) {
      setPreferences((current) => ({ ...current, [key]: previous }));
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la preferencia.");
    } finally {
      setSaving("");
    }
  }

  return (
    <WorkspaceShell active="settings" title="Correos de Numination" actions={<Link className={styles.back} href="/settings"><ArrowLeft size={15} /> Ajustes</Link>}>
      <div className={styles.page}>
        <p className={styles.intro}>Elige qué correos quieres recibir. Las novedades y la newsletter son opcionales.</p>
        {error ? <p className={styles.error} role="alert">{error}<button type="button" onClick={() => void load()}>Reintentar</button></p> : null}
        {loading ? <div className={styles.loading}><Loader2 size={18} className={styles.spin} /> Cargando preferencias…</div> : (
          <div className={styles.list}>
            {OPTIONS.map((option) => {
              const Icon = option.icon;
              const checked = preferences[option.key];
              return (
                <section className={styles.preference} key={option.key}>
                  <span className={styles.icon}><Icon size={18} /></span>
                  <span className={styles.copy}><strong>{option.title}</strong><small>{option.description}</small></span>
                  {saving === option.key ? <Loader2 size={17} className={styles.spin} /> : null}
                  <button type="button" role="switch" aria-checked={checked} className={checked ? styles.switchOn : styles.switchOff} onClick={() => void change(option.key, !checked)} disabled={Boolean(saving)}>
                    <i />
                  </button>
                </section>
              );
            })}
          </div>
        )}
        <p className={styles.note}>Los correos se envían cuando el servicio de correo de Numination está configurado. Puedes cambiar estas preferencias aquí.</p>
      </div>
    </WorkspaceShell>
  );
}
