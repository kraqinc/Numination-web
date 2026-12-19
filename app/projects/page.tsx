"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Folder, Plus, Search, X, Clock3, FileText, Loader2, ChevronDown } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import { createProject, listProjects, type WorkspaceProject } from "@/app/workspace/api";
import styles from "./projects.module.css";

function relativeUpdated(value?: string) {
  if (!value) return "Sin actividad reciente";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin actividad reciente";
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
  if (days === 0) return "Actualizado hoy";
  if (days === 1) return "Actualizado ayer";
  if (days < 7) return "Actualizado hace " + days + " días";
  return "Actualizado el " + date.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<WorkspaceProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"recent" | "name">("recent");
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setProjects(await listProjects());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los proyectos.");
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = projects.filter((project) =>
      (project.name + " " + (project.description || "")).toLowerCase().includes(q),
    );
    if (sort === "name") return [...rows].sort((a, b) => a.name.localeCompare(b.name));
    return [...rows].sort((a, b) => new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime());
  }, [projects, query, sort]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || creating) return;
    setCreating(true);
    setError("");
    try {
      const project = await createProject(name.trim());
      setModalOpen(false);
      setName("");
      setDescription("");
      setInstructions("");
      setSelectedFiles([]);
      router.push("/coder?project=" + encodeURIComponent(project.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo crear el proyecto.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <WorkspaceShell
      active="projects"
      title="Proyectos"
      actions={
        <button type="button" className={styles.primaryButton} onClick={() => setModalOpen(true)}>
          <Plus size={16} /> Nuevo proyecto
        </button>
      }
    >
      <div className={styles.projectsPage}>
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar proyectos..." aria-label="Buscar proyectos" />
            {query ? <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda"><X size={15} /></button> : null}
          </label>
          <button type="button" className={styles.sortButton} onClick={() => setSort((value) => value === "recent" ? "name" : "recent")}>
            {sort === "recent" ? "Recientes" : "Nombre"} <ChevronDown size={14} />
          </button>
        </div>

        {loading ? (
          <div className={styles.loading}><Loader2 size={20} className={styles.spin} /> Cargando proyectos…</div>
        ) : error ? (
          <div className={styles.message} role="alert">{error}<button type="button" onClick={() => void load()}>Reintentar</button></div>
        ) : visible.length ? (
          <div className={styles.grid}>
            {visible.map((project) => (
              <button key={project.id} type="button" className={styles.projectCard} onClick={() => router.push("/coder?project=" + encodeURIComponent(project.id))}>
                <div className={styles.cardTop}>
                  <span className={styles.folderIcon}><Folder size={17} /></span>
                  <span className={styles.cardArrow}>↗</span>
                </div>
                <h2>{project.name}</h2>
                <p>{project.description || "Espacio de trabajo y contexto de proyecto."}</p>
                <div className={styles.cardMeta}>
                  <span><Clock3 size={13} /> {relativeUpdated(project.updated_at || project.created_at)}</span>
                  <span><FileText size={13} /> {typeof (project as WorkspaceProject & { file_count?: number }).file_count === "number" ? (project as WorkspaceProject & { file_count?: number }).file_count : 0} archivos</span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}><Folder size={24} /></div>
            <h2>{query ? "No hay proyectos que coincidan" : "Todavía no tienes proyectos"}</h2>
            <p>{query ? "Prueba con otro término de búsqueda." : "Crea un proyecto para reunir archivos, instrucciones y conversaciones en un mismo espacio."}</p>
            {!query ? <button type="button" className={styles.primaryButton} onClick={() => setModalOpen(true)}><Plus size={16} /> Crear proyecto</button> : null}
          </div>
        )}
      </div>

      {modalOpen ? (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <form className={styles.modal} onSubmit={submit}>
            <header className={styles.modalHeader}>
              <div>
                <h2>Crear proyecto</h2>
                <p>Organiza instrucciones, archivos y contexto dedicado para un espacio de trabajo.</p>
              </div>
              <button type="button" className={styles.closeButton} onClick={() => setModalOpen(false)} aria-label="Cerrar"><X size={18} /></button>
            </header>
            <div className={styles.modalBody}>
              <label className={styles.fieldLabel}>Nombre del proyecto
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej. Rediseño web Numination" autoFocus required maxLength={80} />
              </label>
              <label className={styles.fieldLabel}>Descripción (opcional)
                <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="¿De qué trata este proyecto?" maxLength={180} />
              </label>
              <label className={styles.fieldLabel}>Instrucciones del proyecto
                <textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Define el tono, reglas, stack técnico o formato que Numination debe seguir siempre en este proyecto..." rows={4} />
              </label>
              <div className={styles.fieldLabel}>Conocimiento y archivos
                <label className={styles.dropzone}>
                  <input type="file" multiple onChange={(event) => setSelectedFiles(Array.from(event.target.files || []).map((file) => file.name))} />
                  <span className={styles.uploadGlyph}>↑　⌁　▤</span>
                  <strong>Arrastra archivos aquí o haz clic para subir</strong>
                  <small>PDF, código, Markdown, CSV o documentos de referencia</small>
                  {selectedFiles.length ? <small>{selectedFiles.join(" · ")}</small> : null}
                </label>
              </div>
              <p className={styles.helper}>La creación web guarda el nombre del proyecto. Los campos de contexto y archivos se activan cuando el importador web esté conectado.</p>
              {error ? <p className={styles.error} role="alert">{error}</p> : null}
            </div>
            <footer className={styles.modalFooter}>
              <button type="button" className={styles.secondaryButton} onClick={() => setModalOpen(false)}>Cancelar</button>
              <button type="submit" className={styles.primaryButton} disabled={!name.trim() || creating}>
                {creating ? <Loader2 size={15} className={styles.spin} /> : null}
                Crear proyecto
              </button>
            </footer>
          </form>
        </div>
      ) : null}
    </WorkspaceShell>
  );
}
