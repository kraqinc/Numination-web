"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Cloud,
  Code2,
  Database,
  FileText,
  Layers,
  Loader2,
  Search,
  Settings2,
  Workflow,
  X,
  Check,
} from "lucide-react";
import { SiFigma, SiGithub } from "react-icons/si";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import {
  disconnectIntegration,
  listIntegrations,
  startIntegration,
  type IntegrationProvider,
} from "@/app/workspace/api";
import styles from "./connectors.module.css";

type Category = "all" | "productivity" | "code" | "files";
const providers = [
  { id: "google", name: "Google Workspace", desc: "Gmail, Drive y Google Calendar", category: "productivity" as Category, icon: Cloud, color: "#7da9ff" },
  { id: "microsoft", name: "Microsoft 365", desc: "Outlook, Calendar y OneDrive", category: "productivity" as Category, icon: Layers, color: "#6baeff" },
  { id: "github", name: "GitHub", desc: "Repositorios, issues y pull requests", category: "code" as Category, icon: SiGithub, color: "#ededed" },
  { id: "notion", name: "Notion", desc: "Páginas y documentos de Notion", category: "productivity" as Category, icon: FileText, color: "#ededed" },
  { id: "figma", name: "Figma", desc: "Diseños, archivos y comentarios", category: "files" as Category, icon: SiFigma, color: "#e88a77" },
  { id: "vercel", name: "Vercel", desc: "Proyectos y despliegues", category: "code" as Category, icon: Workflow, color: "#ededed" },
  { id: "supabase", name: "Supabase", desc: "Bases de datos, Auth y proyectos", category: "code" as Category, icon: Database, color: "#53c69a" },
  { id: "linear", name: "Linear", desc: "Tareas, incidencias y proyectos", category: "productivity" as Category, icon: Settings2, color: "#8888ed" },
];
const filters: { id: Category; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "productivity", label: "Productividad" },
  { id: "code", label: "Código" },
  { id: "files", label: "Archivos" },
];

export default function ConnectorsPage() {
  const [rows, setRows] = useState<IntegrationProvider[]>([]);
  const [category, setCategory] = useState<Category>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [callbackUrl, setCallbackUrl] = useState<string | undefined>();

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await listIntegrations();
      setRows(data.providers);
      setCallbackUrl(data.callbackUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron consultar los conectores.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const providerMap = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows]);
  const visible = providers.filter((provider) => {
    const matchesCategory = category === "all" || provider.category === category;
    const matchesQuery = (provider.name + " " + provider.desc).toLowerCase().includes(query.trim().toLowerCase());
    return matchesCategory && matchesQuery;
  });
  const connected = rows.filter((row) => row.connected === true).length;

  async function connect(id: string) {
    if (working) return;
    setWorking(id);
    setError("");
    try {
      const authorizationUrl = await startIntegration(id);
      window.location.assign(authorizationUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo iniciar la conexión.");
    } finally {
      setWorking("");
    }
  }

  async function disconnect(id: string) {
    if (working) return;
    setWorking(id);
    try {
      await disconnectIntegration(id);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo desconectar el servicio.");
    } finally {
      setWorking("");
    }
  }

  return (
    <WorkspaceShell
      active="connectors"
      title="Conectores"
      actions={
        <button type="button" className={styles.customButton} title="La configuración de conectores personalizados se administra desde el servidor" onClick={() => setError("Los conectores personalizados todavía no están habilitados en la web.")}>
          <PlusIcon /> Conector personalizado
        </button>
      }
    >
      <div className={styles.connectorsPage}>
        <p className={styles.intro}>Conecta tus herramientas externas para dar contexto directo a Numination</p>
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar conectores..." aria-label="Buscar conectores" />
            {query ? <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda"><X size={14} /></button> : null}
          </label>
          <div className={styles.filters}>
            {filters.map((item) => (
              <button key={item.id} type="button" className={category === item.id ? styles.filterActive : styles.filter} onClick={() => setCategory(item.id)}>{item.label}</button>
            ))}
          </div>
        </div>
        {error ? <div className={styles.error} role="alert">{error}<button type="button" onClick={() => void load()}>Cerrar</button></div> : null}
        {loading ? (
          <div className={styles.loading}><Loader2 size={18} className={styles.spin} /> Consultando conectores…</div>
        ) : (
          <>
            <div className={styles.grid}>
              {visible.map((provider) => {
                const live = providerMap.get(provider.id);
                const isConnected = live?.connected === true;
                const isConfigured = live?.configured === true;
                const busy = working === provider.id;
                const Icon = provider.icon;
                return (
                  <article className={styles.card} key={provider.id}>
                    <div className={styles.iconBox} style={{ color: provider.color }}><Icon size={22} /></div>
                    <div className={styles.cardCopy}>
                      <h2>{provider.name}</h2>
                      <p>{provider.desc}</p>
                      {live?.accountEmail ? <small>{live.accountEmail}</small> : null}
                    </div>
                    <div className={styles.cardAction}>
                      {isConnected ? (
                        <button type="button" className={styles.connected} onClick={() => void disconnect(provider.id)} disabled={busy}>
                          {busy ? <Loader2 size={14} className={styles.spin} /> : <Check size={14} />}
                          Conectado
                          <span />
                        </button>
                      ) : (
                        <button type="button" className={styles.connectButton} onClick={() => void connect(provider.id)} disabled={busy}>
                          {busy ? <Loader2 size={14} className={styles.spin} /> : null}
                          {isConfigured ? "Conectar" : "Conectar"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            {!visible.length ? <p className={styles.noResults}>No hay conectores que coincidan con la búsqueda.</p> : null}
            <div className={styles.footerNote}>
              <span>{connected} conectores conectados</span>
              <span>Revisa los permisos antes de autorizar cada proveedor.</span>
              {callbackUrl ? <code>{callbackUrl}</code> : null}
            </div>
          </>
        )}
      </div>
    </WorkspaceShell>
  );
}

function PlusIcon() {
  return <span className={styles.plusIcon}>＋</span>;
}
