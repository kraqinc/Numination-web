"use client";

import { useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, Bell, Brain, Camera, Check, ChevronRight, Code2, Coins,
  CreditCard, Folder, Loader2, LogOut, Mail, Palette, Plug,
  ShieldCheck, Sun, Moon, Trash2, UserRound, X, FileText,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import { apiFetch } from "@/app/chat/lib/api";
import { supabase } from "@/app/shared/lib/supabase";
import styles from "./settings.module.css";

type CategoryId =
  | "account" | "billing" | "appearance" | "memory"
  | "notifications" | "privacy" | "connectors" | "coder";
type Account = {
  id: string;
  email: string;
  displayName: string;
  pronouns: string;
  avatarUrl: string;
  tier: string;
  balance: number | null;
  resetAt: string | null;
};
type RowItem = {
  title: string;
  description?: string;
  icon: LucideIcon;
  href?: string;
  action?: "profile" | "delete-chats";
  danger?: boolean;
};
type Category = { id: CategoryId; title: string; icon: LucideIcon; rows: RowItem[] };

const CATEGORY_GROUPS: { label: string; ids: CategoryId[] }[] = [
  { label: "GENERAL", ids: ["appearance", "memory", "notifications", "connectors", "coder"] },
  { label: "CUENTA Y SEGURIDAD", ids: ["account", "billing", "privacy"] },
];

const CATEGORIES: Category[] = [
  {
    id: "account", title: "Cuenta", icon: UserRound,
    rows: [{ title: "Perfil", description: "Nombre, pronombres y foto de perfil", icon: UserRound, action: "profile" }],
  },
  {
    id: "billing", title: "Facturación", icon: CreditCard,
    rows: [
      { title: "Créditos", description: "Consulta tu saldo y próxima renovación", icon: Coins, href: "/credits" },
      { title: "Suscripciones", description: "Planes y beneficios disponibles", icon: CreditCard, href: "/plans" },
    ],
  },
  {
    id: "appearance", title: "Apariencia", icon: Palette, rows: [],
  },
  {
    id: "memory", title: "Memoria", icon: Brain,
    rows: [{ title: "Memoria guardada", description: "Revisa y administra lo que Numination recuerda", icon: Brain, href: "/memory" }],
  },
  {
    id: "notifications", title: "Notificaciones", icon: Bell,
    rows: [
      { title: "Centro de notificaciones", description: "Avisos de tu cuenta y tus proyectos", icon: Bell, href: "/notifications" },
      { title: "Preferencias de correo", description: "Controla los correos que recibes", icon: Mail, href: "/settings/emails" },
    ],
  },
  {
    id: "privacy", title: "Privacidad", icon: ShieldCheck,
    rows: [
      { title: "Eliminar todos mis chats", description: "Borra permanentemente tus conversaciones", icon: Trash2, action: "delete-chats", danger: true },
      { title: "Términos de uso", description: "Condiciones del servicio Numination", icon: FileText, href: "/legal/terms" },
      { title: "Política de privacidad", description: "Cómo se manejan tus datos", icon: ShieldCheck, href: "/legal/privacy" },
    ],
  },
  {
    id: "connectors", title: "Conectores", icon: Plug,
    rows: [{ title: "Administrar conectores", description: "Conecta tus herramientas externas", icon: Plug, href: "/connectors" }],
  },
  {
    id: "coder", title: "Coder", icon: Code2,
    rows: [{ title: "Proyectos", description: "Abre tus proyectos de Coder", icon: Folder, href: "/projects" }],
  },
];

const DEFAULT_ACCOUNT: Account = {
  id: "", email: "", displayName: "", pronouns: "", avatarUrl: "",
  tier: "BASIC", balance: null, resetAt: null,
};

function normalizedTier(value: unknown) {
  const tier = String(value || "BASIC").toUpperCase();
  if (tier === "FREE") return "Basic";
  if (tier === "BASIC" || tier === "PRO" || tier === "MAX" || tier === "BUSINESS") {
    return tier[0] + tier.slice(1).toLowerCase();
  }
  return tier;
}
function formatCredits(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("es-CO").format(value);
}
function formatReset(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return "Se renuevan el " + new Intl.DateTimeFormat("es-CO", {
    day: "numeric", month: "short",
  }).format(date);
}

export default function SettingsPage() {
  const router = useRouter();
  const [selected, setSelected] = useState<CategoryId>("account");
  const [account, setAccount] = useState<Account>(DEFAULT_ACCOUNT);
  const [loadingAccount, setLoadingAccount] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [name, setName] = useState("");
  const [pronouns, setPronouns] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [savingTheme, setSavingTheme] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function loadAccount() {
    setLoadingAccount(true);
    try {
      const [{ data: authData }, meResult, creditsResult] = await Promise.all([
        supabase.auth.getUser(),
        apiFetch<{ user?: Record<string, unknown> }>("/auth/me").catch(() => ({ user: undefined })),
        apiFetch<{ balance?: number; nextResetAt?: string; creditsResetAt?: string; tier?: string }>("/credits").catch((): { balance?: number; nextResetAt?: string; creditsResetAt?: string; tier?: string } => ({})),
      ]);
      const user: Record<string, unknown> = meResult.user || {};
      const metadata: Record<string, any> = authData.user?.user_metadata || {};
      const displayName = String(user.displayName || metadata.display_name || metadata.full_name || "");
      const email = String(user.email || authData.user?.email || "");
      const avatar = String(user.avatarUrl || metadata.avatarUrl || metadata.avatar_url || "");
      const currentTheme = metadata.numination_preferences?.theme === "light" ? "light" : "dark";
      setAccount({
        id: String(user.id || authData.user?.id || ""),
        email,
        displayName,
        pronouns: String(user.pronouns || metadata.pronouns || ""),
        avatarUrl: avatar,
        tier: normalizedTier(user.tier || creditsResult.tier || "BASIC"),
        balance: typeof creditsResult.balance === "number"
          ? creditsResult.balance
          : typeof user.balance === "number" ? user.balance : null,
        resetAt: String(creditsResult.nextResetAt || creditsResult.creditsResetAt || "") || null,
      });
      setName(displayName);
      setPronouns(String(user.pronouns || metadata.pronouns || ""));
      setTheme(currentTheme);
      document.documentElement.dataset.theme = currentTheme;
      localStorage.setItem("numination-theme", currentTheme);
    } catch {
      setError("No se pudo cargar toda la información de tu cuenta.");
    } finally {
      setLoadingAccount(false);
    }
  }

  useEffect(() => {
    void loadAccount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    setProfileError("");
    try {
      await apiFetch("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ displayName: name.trim(), pronouns: pronouns.trim() }),
      });
      await loadAccount();
      setProfileOpen(false);
      setStatus("Perfil actualizado.");
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : "No se pudo guardar el perfil.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setProfileError("");
    if (!file.type.startsWith("image/") || file.size > 3 * 1024 * 1024) {
      setProfileError("Elige una imagen de hasta 3 MB.");
      event.target.value = "";
      return;
    }
    setUploadingAvatar(true);
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Tu sesión ha caducado.");
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = data.user.id + "/avatar." + extension;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, {
        upsert: true, contentType: file.type, cacheControl: "3600",
      });
      if (uploadError) throw uploadError;
      const publicUrl = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      await apiFetch("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ avatarUrl: publicUrl }),
      });
      await supabase.auth.updateUser({ data: { avatarUrl: publicUrl, avatar_url: publicUrl } });
      setAccount((current) => ({ ...current, avatarUrl: publicUrl + "?t=" + Date.now() }));
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : "No se pudo subir la foto.");
    } finally {
      setUploadingAvatar(false);
      event.target.value = "";
    }
  }

  async function saveTheme(next: "dark" | "light") {
    if (savingTheme || next === theme) return;
    setSavingTheme(true);
    setError("");
    try {
      const { data } = await supabase.auth.getUser();
      const current = data.user?.user_metadata || {};
      const preferences = current.numination_preferences && typeof current.numination_preferences === "object"
        ? current.numination_preferences as Record<string, unknown>
        : {};
      const { error: updateError } = await supabase.auth.updateUser({
        data: { ...current, numination_preferences: { ...preferences, theme: next } },
      });
      if (updateError) throw updateError;
      setTheme(next);
      document.documentElement.dataset.theme = next;
      localStorage.setItem("numination-theme", next);
      setStatus("Apariencia guardada.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la apariencia.");
    } finally {
      setSavingTheme(false);
    }
  }

  async function deleteAllChats() {
    if (busyAction) return;
    const confirmed = window.confirm(
      "Se eliminarán permanentemente todos tus chats normales y sus mensajes. Esta acción no se puede deshacer.",
    );
    if (!confirmed) return;
    setBusyAction("delete-chats");
    setError("");
    try {
      await apiFetch("/chats", { method: "DELETE" });
      setStatus("Se eliminaron todos tus chats.");
      window.dispatchEvent(new Event("numination:chats-updated"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron eliminar tus chats.");
    } finally {
      setBusyAction("");
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/auth/login");
    router.refresh();
  }

  function renderRow(row: RowItem, index: number) {
    const Icon = row.icon;
    const content = (
      <>
        <span className={styles.rowIcon}><Icon size={18} /></span>
        <span className={styles.rowCopy}>
          <strong className={row.danger ? styles.dangerText : ""}>{row.title}</strong>
          {row.description ? <small>{row.description}</small> : null}
        </span>
        {row.action === "delete-chats" && busyAction ? (
          <Loader2 size={16} className={styles.spin} />
        ) : row.href ? <ChevronRight size={17} className={styles.rowChevron} /> :
          row.danger ? <Trash2 size={16} className={styles.dangerText} /> :
          <ChevronRight size={17} className={styles.rowChevron} />}
      </>
    );
    if (row.href) {
      return <Link className={styles.settingRow} href={row.href} key={row.title}>{content}</Link>;
    }
    return (
      <button
        className={styles.settingRow}
        type="button"
        key={row.title}
        disabled={Boolean(busyAction)}
        onClick={() => {
          if (row.action === "profile") {
            setName(account.displayName);
            setPronouns(account.pronouns);
            setProfileError("");
            setProfileOpen(true);
          }
          if (row.action === "delete-chats") void deleteAllChats();
        }}
      >
        {content}
      </button>
    );
  }

  function renderCategoryContent(id: CategoryId) {
    if (id === "appearance") {
      return (
        <div className={styles.appearanceOptions}>
          {(["dark", "light"] as const).map((mode) => {
            const active = theme === mode;
            const Icon = mode === "dark" ? Moon : Sun;
            return (
              <button
                key={mode}
                type="button"
                className={active ? styles.themeOptionActive : styles.themeOption}
                onClick={() => void saveTheme(mode)}
                disabled={savingTheme}
                aria-pressed={active}
              >
                <Icon size={18} />
                <span>{mode === "dark" ? "Oscuro" : "Claro"}</span>
                {active ? <Check size={16} /> : null}
              </button>
            );
          })}
          <p className={styles.helper}>La selección se guarda como preferencia visual de tu cuenta.</p>
        </div>
      );
    }

    const category = CATEGORIES.find((item) => item.id === id);
    if (!category) return null;
    return <div className={styles.rows}>{category.rows.map(renderRow)}</div>;
  }

  const displayName = account.displayName || (account.email ? account.email.split("@")[0] : "Usuario");
  const selectedCategory = CATEGORIES.find((category) => category.id === selected)!;

  return (
    <WorkspaceShell active="settings" title="Configuración">
      <div className={styles.settingsPage}>
        <div className={styles.settingsLayout}>
          <aside className={styles.mobileSummary}>
            <section className={styles.accountCard}>
              <div className={styles.accountTop}>
                <span className={styles.avatar}>
                  {account.avatarUrl ? <img src={account.avatarUrl} alt="" /> : displayName.slice(0, 1).toUpperCase()}
                </span>
                <span className={styles.accountIdentity}>
                  <strong>{loadingAccount ? "Cargando cuenta…" : displayName}</strong>
                  <small>{account.email}</small>
                </span>
                <span className={styles.planBadge}>Plan {account.tier}</span>
              </div>
              <div className={styles.accountDivider} />
              <div className={styles.creditLine}>
                <span>Créditos restantes</span>
                <strong>{loadingAccount ? "…" : formatCredits(account.balance)}</strong>
              </div>
              <div className={styles.accountBottom}>
                <small>{formatReset(account.resetAt)}</small>
                <Link href="/plans">Mejorar plan <ArrowRight size={14} /></Link>
              </div>
            </section>
          </aside>

          <nav className={styles.settingsNav} aria-label="Categorías de configuración">
            {CATEGORIES.map((category) => {
              const Icon = category.icon;
              return (
                <button
                  key={category.id}
                  type="button"
                  className={selected === category.id ? styles.navActive : styles.navItem}
                  onClick={() => setSelected(category.id)}
                >
                  <Icon size={17} />
                  <span>{category.title}</span>
                  <ChevronRight size={15} />
                </button>
              );
            })}
          </nav>

          <section className={styles.settingsContent}>
            <header className={styles.categoryHeader}>
              <span className={styles.categoryIcon}><selectedCategory.icon size={18} /></span>
              <div>
                <h2>{selectedCategory.title}</h2>
                <p>{selectedCategory.id === "account" ? "Gestiona los datos de tu perfil." :
                  selectedCategory.id === "billing" ? "Consulta tus créditos y suscripciones." :
                  selectedCategory.id === "appearance" ? "Personaliza cómo se ve Numination." :
                  selectedCategory.id === "memory" ? "Administra los recuerdos guardados." :
                  selectedCategory.id === "notifications" ? "Controla los avisos y correos que recibes." :
                  selectedCategory.id === "privacy" ? "Controla tus datos y conversaciones." :
                  selectedCategory.id === "connectors" ? "Gestiona las herramientas conectadas." :
                  "Accede a tus proyectos de Coder."}</p>
              </div>
            </header>
            <div className={styles.categoryPanel}>
              {renderCategoryContent(selected)}
            </div>
            {status ? <p className={styles.status} role="status"><Check size={14} />{status}</p> : null}
            {error ? <p className={styles.error} role="alert">{error}</p> : null}
          </section>

          <div className={styles.mobileGroups}>
            {CATEGORY_GROUPS.map((group) => (
              <section className={styles.mobileGroup} key={group.label}>
                <h2>{group.label}</h2>
                {group.ids.map((id) => {
                  const category = CATEGORIES.find((item) => item.id === id)!;
                  const Icon = category.icon;
                  return (
                    <article className={styles.mobileCategory} key={id}>
                      <header><Icon size={17} /><strong>{category.title}</strong></header>
                      {renderCategoryContent(id)}
                    </article>
                  );
                })}
              </section>
            ))}
          </div>
        </div>

        <footer className={styles.logoutFooter}>
          <button type="button" onClick={() => void logout()}>
            <LogOut size={16} /> Cerrar sesión
          </button>
        </footer>
      </div>

      {profileOpen ? (
        <div className={styles.modalBackdrop} onMouseDown={(event) => {
          if (event.target === event.currentTarget && !savingProfile && !uploadingAvatar) setProfileOpen(false);
        }}>
          <form className={styles.profileModal} onSubmit={saveProfile} role="dialog" aria-modal="true" aria-labelledby="profile-title">
            <header>
              <div><h2 id="profile-title">Perfil</h2><p>Actualiza la información de tu cuenta.</p></div>
              <button type="button" onClick={() => setProfileOpen(false)} disabled={savingProfile || uploadingAvatar} aria-label="Cerrar"><X size={18} /></button>
            </header>
            <div className={styles.profileForm}>
              <label className={styles.avatarEditor}>
                <span className={styles.avatarLarge}>
                  {account.avatarUrl ? <img src={account.avatarUrl} alt="" /> : displayName.slice(0, 1).toUpperCase()}
                  {uploadingAvatar ? <span className={styles.avatarBusy}><Loader2 size={18} className={styles.spin} /></span> : null}
                </span>
                <span><Camera size={15} /> Cambiar foto</span>
                <input type="file" accept="image/*" onChange={(event) => void uploadAvatar(event)} disabled={uploadingAvatar} />
              </label>
              <div className={styles.emailField}><small>Correo electrónico</small><strong>{account.email}</strong></div>
              <label className={styles.fieldLabel}>Nombre
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Tu nombre" />
              </label>
              <label className={styles.fieldLabel}>Pronombres
                <input value={pronouns} onChange={(event) => setPronouns(event.target.value)} maxLength={40} placeholder="ej. él/ella/elle" />
              </label>
              {profileError ? <p className={styles.error} role="alert">{profileError}</p> : null}
            </div>
            <footer>
              <button type="button" className={styles.cancelButton} onClick={() => setProfileOpen(false)} disabled={savingProfile || uploadingAvatar}>Cancelar</button>
              <button type="submit" className={styles.saveButton} disabled={savingProfile || uploadingAvatar}>
                {savingProfile ? <Loader2 size={15} className={styles.spin} /> : <Check size={15} />} Guardar
              </button>
            </footer>
          </form>
        </div>
      ) : null}
    </WorkspaceShell>
  );
}
