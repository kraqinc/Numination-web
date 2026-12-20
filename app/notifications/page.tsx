"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, Folder, ShieldCheck, Coins, PackageCheck, MessageSquare, Check, Loader2 } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type WorkspaceNotification,
} from "@/app/workspace/api";
import styles from "./notifications.module.css";

type Filter = "all" | "unread" | "system";

function timeLabel(value?: string) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
  const elapsed = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return "Ahora";
  if (minutes < 60) return "Hace " + minutes + " min";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return "Hace " + hours + " h";
  const days = Math.floor(hours / 24);
  if (days < 7) return "Hace " + days + " días";
  return date.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

function iconFor(type?: string) {
  const normalized = (type || "").toUpperCase();
  if (normalized.includes("PROJECT")) return Folder;
  if (normalized.includes("SECURITY") || normalized.includes("AUTH")) return ShieldCheck;
  if (normalized.includes("CREDIT") || normalized.includes("BILLING")) return Coins;
  if (normalized.includes("UPDATE") || normalized.includes("VERSION")) return PackageCheck;
  if (normalized.includes("FEEDBACK")) return MessageSquare;
  return Bell;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<WorkspaceNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await listNotifications();
      setItems(data.notifications);
      setUnread(data.unread);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar las notificaciones.");
      setItems([]);
      setUnread(0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const visible = useMemo(() => items.filter((item) => {
    if (filter === "unread") return item.read !== true;
    if (filter === "system") { const type = (item.type || "").toUpperCase(); return type === "SYSTEM" || type.startsWith("SYSTEM_"); }
    return true;
  }), [items, filter]);

  async function markOne(item: WorkspaceNotification) {
    if (item.read || !item.id) return;
    setItems((previous) => previous.map((row) => row.id === item.id ? { ...row, read: true } : row));
    setUnread((value) => Math.max(0, value - 1));
    try {
      await markNotificationRead(item.id);
    } catch {
      await load();
    }
  }

  async function markAll() {
    if (!unread || working) return;
    setWorking(true);
    try {
      await markAllNotificationsRead();
      setItems((previous) => previous.map((row) => ({ ...row, read: true })));
      setUnread(0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron marcar como leídas.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <WorkspaceShell
      active="notifications"
      title="Notificaciones"
      actions={
        <button type="button" className={styles.markAll} onClick={() => void markAll()} disabled={!unread || working} title="Marcar leídas">
          {working ? <Loader2 size={14} className={styles.spin} /> : <Check size={14} />}
          Marcar leídas
        </button>
      }
    >
      <div className={styles.notificationsPage}>
        <div className={styles.filters}>
          <button type="button" className={filter === "all" ? styles.filterActive : styles.filter} onClick={() => setFilter("all")}>Todas</button>
          <button type="button" className={filter === "unread" ? styles.filterActive : styles.filter} onClick={() => setFilter("unread")}>No leídas {unread ? <span>{unread}</span> : null}</button>
          <button type="button" className={filter === "projects" ? styles.filterActive : styles.filter} onClick={() => setFilter("projects")}>Sistema</button>
        </div>

        {loading ? (
          <div className={styles.loading}><Loader2 size={19} className={styles.spin} /> Cargando notificaciones…</div>
        ) : error ? (
          <div className={styles.error} role="alert">{error}<button type="button" onClick={() => void load()}>Reintentar</button></div>
        ) : visible.length ? (
          <div className={styles.list}>
            {visible.map((item) => {
              const Icon = iconFor(item.type);
              return (
                <button key={item.id} type="button" className={styles.notification} onClick={() => void markOne(item)}>
                  <span className={styles.iconWrap}><Icon size={17} /></span>
                  <span className={styles.copy}>
                    <strong>{item.title || "Notificación de Numination"}</strong>
                    <span>{item.message || item.body || item.description || "Hay una actualización en tu espacio de trabajo."}</span>
                  </span>
                  <span className={styles.meta}>
                    <time>{timeLabel(item.created_at || item.createdAt)}</time>
                    {item.read !== true ? <i aria-label="No leída" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className={styles.empty}>
            <span><Bell size={21} /></span>
            <strong>{filter === "unread" ? "No tienes notificaciones sin leer" : "No hay notificaciones"}</strong>
            <p>Las novedades de tus proyectos y tu cuenta aparecerán aquí.</p>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
