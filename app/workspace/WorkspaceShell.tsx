"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  Folder,
  ListFilter,
  LogOut,
  Menu,
  MessageSquarePlus,
  Plug,
  Search,
  Settings,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/app/shared/lib/supabase";
import { listChats, type ChatSummary } from "@/app/chat/lib/api";
import styles from "./workspace.module.css";

type ActiveSection = "chat" | "projects" | "notifications" | "connectors" | "settings" | "plans";

type WorkspaceShellProps = {
  active: ActiveSection;
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
  currentChatId?: string | null;
};

const NAV = [
  { id: "chat", label: "Chat nuevo", href: "/chat", icon: MessageSquarePlus },
  { id: "projects", label: "Proyectos", href: "/projects", icon: Folder },
  { id: "notifications", label: "Notificaciones", href: "/notifications", icon: Bell },
  { id: "connectors", label: "Conectores", href: "/connectors", icon: Plug },
] as const;

export function WorkspaceShell({ active, title, actions, children, currentChatId = null }: WorkspaceShellProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [recentChats, setRecentChats] = useState<ChatSummary[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sortRecent, setSortRecent] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      if (!data.session) {
        router.replace("/auth/login");
        return;
      }
      setEmail(data.session.user.email ?? "");
      try {
        const chats = await listChats();
        if (alive) setRecentChats(chats);
      } catch {
        if (alive) setRecentChats([]);
      }
    })();
    return () => { alive = false; };
  }, [router]);

  useEffect(() => {
    let alive = true;
    const refreshRecentChats = async () => {
      try {
        const chats = await listChats();
        if (alive) setRecentChats(chats);
      } catch {
        // Mantener la lista visible si falla una actualización puntual.
      }
    };
    window.addEventListener("numination:chats-updated", refreshRecentChats);
    return () => {
      alive = false;
      window.removeEventListener("numination:chats-updated", refreshRecentChats);
    };
  }, []);

  const visibleChats = useMemo(() => {
    const query = search.trim().toLowerCase();
    const rows = recentChats.filter((chat) =>
      (chat.title || "Sin título").toLowerCase().includes(query),
    );
    return sortRecent ? [...rows].reverse() : rows;
  }, [recentChats, search, sortRecent]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/auth/login");
    router.refresh();
  }

  return (
    <div className={styles.workspace}>
      {sidebarOpen ? (
        <button type="button" className={styles.backdrop} onClick={() => setSidebarOpen(false)} aria-label="Cerrar menú" />
      ) : null}

      <aside className={styles.sidebar + (sidebarOpen ? " " + styles.sidebarOpen : "")}>
        <div className={styles.sidebarTop}>
          <Link href="/chat" className={styles.brand} onClick={() => setSidebarOpen(false)}>
            Numination <ChevronDown size={13} />
          </Link>
          <div className={styles.sidebarTools}>
            <button type="button" className={styles.iconButton} onClick={() => setSearchOpen((value) => !value)} aria-label="Buscar chats" title="Buscar chats">
              {searchOpen ? <X size={15} /> : <Search size={15} />}
            </button>
            <button type="button" className={styles.iconButton} onClick={() => setSortRecent((value) => !value)} aria-label="Cambiar orden de chats" title="Cambiar orden">
              <ListFilter size={15} />
            </button>
          </div>
        </div>

        {searchOpen ? (
          <div className={styles.sidebarSearch}>
            <Search size={14} />
            <input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar chats..." aria-label="Buscar chats" />
          </div>
        ) : null}

        <nav className={styles.navigation} aria-label="Navegación principal">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => {
                  setSidebarOpen(false);
                  if (item.id === "chat") {
                    window.dispatchEvent(new Event("numination:new-chat"));
                  }
                }}
                className={styles.navItem + (active === item.id ? " " + styles.navItemActive : "")}
                aria-current={active === item.id ? "page" : undefined}
              >
                <Icon size={16} strokeWidth={1.7} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.recentLabel}>Recientes</div>
        <div className={styles.recentList}>
          {visibleChats.length ? visibleChats.slice(0, 30).map((chat) => (
            <Link
              key={chat.id}
              href={"/chat?chat=" + encodeURIComponent(chat.id)}
              className={styles.recentItem + (currentChatId === chat.id ? " " + styles.recentItemActive : "")}
              aria-current={currentChatId === chat.id ? "page" : undefined}
              onClick={() => {
                setSidebarOpen(false);
                window.dispatchEvent(new CustomEvent("numination:open-chat", {
                  detail: { chatId: chat.id },
                }));
              }}
              title={chat.title || "Sin título"}
            >
              {chat.title || "Sin título"}
            </Link>
          )) : (
            <p className={styles.recentEmpty}>{search ? "No hay chats que coincidan." : "Tus chats recientes aparecerán aquí."}</p>
          )}
        </div>

        <div className={styles.profileArea}>
          <div className={styles.profileIdentity}>
            <span className={styles.avatar}>{email ? email[0].toUpperCase() : "N"}</span>
            <span className={styles.profileEmail} title={email}>{email || "Tu cuenta"}</span>
          </div>
          <div className={styles.profileActions}>
            <Link
              href="/settings"
              className={styles.iconButton + (active === "settings" ? " " + styles.profileActionActive : "")}
              aria-label="Configuración"
              title="Configuración"
              onClick={() => setSidebarOpen(false)}
            >
              <Settings size={17} />
            </Link>
            <button type="button" className={styles.iconButton} onClick={() => void logout()} aria-label="Cerrar sesión" title="Cerrar sesión">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        {title ? (
          <header className={styles.pageHeader}>
            <button type="button" className={styles.mobileMenu} onClick={() => setSidebarOpen(true)} aria-label="Abrir menú">
              <Menu size={19} />
            </button>
            <h1>{title}</h1>
            <div className={styles.headerActions}>{actions}</div>
          </header>
        ) : (
          <div className={styles.mobileChatHeader}>
            <button type="button" className={styles.mobileMenu} onClick={() => setSidebarOpen(true)} aria-label="Abrir menú">
              <Menu size={19} />
            </button>
            <span>Numination</span>
            <Link href="/plans" className={styles.mobilePlans}>Planes</Link>
          </div>
        )}
        <div className={styles.mainContent + (active === "chat" ? " " + styles.chatMainContent : "")}>{children}</div>
      </main>
    </div>
  );
}
