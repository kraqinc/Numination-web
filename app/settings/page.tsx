"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  SlidersHorizontal,
  UserRound,
  Palette,
  Plug,
  Shield,
  CreditCard,
  ChevronDown,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import { supabase } from "@/app/shared/lib/supabase";
import styles from "./settings.module.css";

type Tab = "general" | "account" | "appearance" | "connectors" | "privacy" | "billing";
type Preferences = { language: string; theme: "dark" | "system"; streaming: boolean; memory: boolean };

const NAV: { id: Tab; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "account", label: "Cuenta", icon: UserRound },
  { id: "appearance", label: "Apariencia", icon: Palette },
  { id: "connectors", label: "Conectores", icon: Plug },
  { id: "privacy", label: "Privacidad y datos", icon: Shield },
  { id: "billing", label: "Facturación", icon: CreditCard },
];

const DEFAULTS: Preferences = { language: "es", theme: "dark", streaming: true, memory: true };

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("general");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULTS);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!alive) return;
      setEmail(data.user?.email ?? "");
      setDisplayName(String(data.user?.user_metadata?.display_name || data.user?.user_metadata?.full_name || ""));
      const stored = data.user?.user_metadata?.numination_preferences;
      if (stored && typeof stored === "object") {
        setPreferences({
          language: stored.language === "en" ? "en" : "es",
          theme: stored.theme === "system" ? "system" : "dark",
          streaming: stored.streaming !== false,
          memory: stored.memory !== false,
        });
      }
    })();
    return () => { alive = false; };
  }, []);

  async function savePreferences(next: Preferences) {
    setPreferences(next);
    setSaved(false);
    setError("");
    try {
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (data.user) {
        const { error: updateError } = await supabase.auth.updateUser({
          data: { ...(data.user.user_metadata || {}), numination_preferences: next },
        });
        if (updateError) throw updateError;
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron guardar tus preferencias.");
    }
  }

  async function saveProfile() {
    setSaving(true);
    setError("");
    try {
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!data.user) throw new Error("Tu sesión ha caducado.");
      const { error: updateError } = await supabase.auth.updateUser({
        data: { ...(data.user.user_metadata || {}), display_name: displayName.trim() },
      });
      if (updateError) throw updateError;
      setEditingProfile(false);
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el perfil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <WorkspaceShell active="settings" title="Configuración" actions={<Link className={styles.closeButton} href="/chat" aria-label="Cerrar configuración"><X size={17} /></Link>}>
      <div className={styles.settingsPage}>
        <p className={styles.description}>Gestiona tu cuenta, preferencias y configuración de Numination</p>
        <div className={styles.settingsLayout}>
          <nav className={styles.settingsNav} aria-label="Secciones de configuración">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} type="button" className={tab === item.id ? styles.navActive : styles.navItem} onClick={() => setTab(item.id)}>
                  <Icon size={16} /> {item.label}
                </button>
              );
            })}
          </nav>

          <div className={styles.settingsContent}>
            {tab === "general" ? (
              <>
                <section className={styles.panel}>
                  <h2>Perfil</h2>
                  <div className={styles.profileRow}>
                    <span className={styles.profileIcon}><UserRound size={19} /></span>
                    <div className={styles.profileText}>
                      {editingProfile ? (
                        <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Tu nombre" aria-label="Nombre de perfil" />
                      ) : (
                        <strong>{displayName || (email ? email.split("@")[0] : "Tu perfil")}</strong>
                      )}
                      <span>{email}</span>
                    </div>
                    {editingProfile ? (
                      <div className={styles.profileButtons}>
                        <button type="button" onClick={() => setEditingProfile(false)}>Cancelar</button>
                        <button type="button" onClick={() => void saveProfile()} disabled={saving}>{saving ? <Loader2 size={13} className={styles.spin} /> : <Check size={13} />} Guardar</button>
                      </div>
                    ) : (
                      <button type="button" className={styles.outlineButton} onClick={() => setEditingProfile(true)}>Editar</button>
                    )}
                  </div>
                </section>

                <section className={styles.panel}>
                  <h2>Preferencias generales</h2>
                  <p className={styles.panelSub}>Gestiona tu cuenta, preferencias y configuración de Numination</p>
                  <div className={styles.preferenceRow}>
                    <div><strong>Idioma de la interfaz</strong></div>
                    <label className={styles.selectWrap}>
                      <select value={preferences.language} onChange={(event) => void savePreferences({ ...preferences, language: event.target.value })}>
                        <option value="es">Español</option>
                        <option value="en">English</option>
                      </select>
                      <ChevronDown size={14} />
                    </label>
                  </div>
                  <div className={styles.preferenceRow}>
                    <div><strong>Tema visual</strong></div>
                    <div className={styles.segmented}>
                      <button type="button" className={preferences.theme === "dark" ? styles.segmentActive : ""} onClick={() => void savePreferences({ ...preferences, theme: "dark" })}>Oscuro</button>
                      <button type="button" className={preferences.theme === "system" ? styles.segmentActive : ""} onClick={() => void savePreferences({ ...preferences, theme: "system" })}>Sistema</button>
                    </div>
                  </div>
                  <div className={styles.preferenceRow}>
                    <div><strong>Respuesta en streaming</strong><span>Muestra la respuesta palabra por palabra</span></div>
                    <button type="button" role="switch" aria-checked={preferences.streaming} className={preferences.streaming ? styles.switchOn : styles.switchOff} onClick={() => void savePreferences({ ...preferences, streaming: !preferences.streaming })}><i /></button>
                  </div>
                </section>

                <section className={styles.panel}>
                  <h2>Memoria y contexto</h2>
                  <div className={styles.preferenceRow}>
                    <div><strong>Usar memoria entre chats</strong><span>Permite que Numination recuerde detalles clave entre conversaciones</span></div>
                    <button type="button" role="switch" aria-checked={preferences.memory} className={preferences.memory ? styles.switchOn : styles.switchOff} onClick={() => void savePreferences({ ...preferences, memory: !preferences.memory })}><i /></button>
                  </div>
                  <div className={styles.preferenceRow}>
                    <div><strong>Gestionar memoria guardada</strong><span>Revisa y elimina información recordada</span></div>
                    <Link className={styles.outlineButton} href="/chat">Abrir</Link>
                  </div>
                </section>
              </>
            ) : tab === "account" ? (
              <section className={styles.panel}>
                <h2>Cuenta</h2>
                <div className={styles.preferenceRow}><div><strong>Correo electrónico</strong><span>{email || "No disponible"}</span></div></div>
                <div className={styles.preferenceRow}><div><strong>Nombre visible</strong><span>{displayName || "Aún no has definido un nombre."}</span></div><button type="button" className={styles.outlineButton} onClick={() => setEditingProfile(true)}>Editar</button></div>
              </section>
            ) : tab === "appearance" ? (
              <section className={styles.panel}>
                <h2>Apariencia</h2>
                <p className={styles.panelSub}>Personaliza cómo se ve Numination.</p>
                <div className={styles.preferenceRow}><div><strong>Tema visual</strong><span>Elige un tema oscuro o el del sistema.</span></div><div className={styles.segmented}><button type="button" className={preferences.theme === "dark" ? styles.segmentActive : ""} onClick={() => void savePreferences({ ...preferences, theme: "dark" })}>Oscuro</button><button type="button" className={preferences.theme === "system" ? styles.segmentActive : ""} onClick={() => void savePreferences({ ...preferences, theme: "system" })}>Sistema</button></div></div>
              </section>
            ) : tab === "connectors" ? (
              <section className={styles.panel}><h2>Conectores</h2><p className={styles.panelSub}>Gestiona el acceso de herramientas externas.</p><Link className={styles.outlineButton} href="/connectors">Abrir conectores</Link></section>
            ) : tab === "privacy" ? (
              <section className={styles.panel}><h2>Privacidad y datos</h2><p className={styles.panelSub}>Gestiona tus datos y las preferencias de memoria.</p><div className={styles.preferenceRow}><div><strong>Memoria entre conversaciones</strong><span>Controla si Numination conserva contexto entre chats.</span></div><button type="button" role="switch" aria-checked={preferences.memory} className={preferences.memory ? styles.switchOn : styles.switchOff} onClick={() => void savePreferences({ ...preferences, memory: !preferences.memory })}><i /></button></div><Link className={styles.outlineButton} href="/legal/privacy">Política de privacidad</Link></section>
            ) : (
              <section className={styles.panel}><h2>Facturación</h2><p className={styles.panelSub}>Consulta los planes y métodos de pago disponibles para tu cuenta.</p><Link className={styles.lightButton} href="/plans">Ver planes y precios</Link></section>
            )}
            {saved ? <p className={styles.saved} role="status"><Check size={14} /> Preferencias guardadas</p> : null}
            {error ? <p className={styles.error} role="alert">{error}</p> : null}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
