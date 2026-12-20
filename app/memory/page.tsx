"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Brain, Plus, Loader2, X, Pin } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import { apiFetch } from "@/app/chat/lib/api";
import styles from "./memory.module.css";

type MemoryItem = { id: string; title: string; content: string; pinned?: boolean; createdAt?: string; created_at?: string };

export default function MemoryPage() {
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<{ memories?: MemoryItem[] }>("/memory");
      setItems(Array.isArray(data.memories) ? data.memories : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar las memorias.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !content.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await apiFetch("/memory", {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), content: content.trim(), type: "PROJECT" }),
      });
      setTitle("");
      setContent("");
      setModal(false);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la memoria.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <WorkspaceShell active="settings" title="Memoria" actions={<Link className={styles.back} href="/settings"><ArrowLeft size={15} /> Ajustes</Link>}>
      <div className={styles.page}>
        <header className={styles.heading}>
          <div><p>CONTEXTO PERSONAL</p><h2>Memoria guardada</h2><span>Revisa los datos que Numination conserva para dar contexto a tus conversaciones.</span></div>
          <button type="button" onClick={() => setModal(true)}><Plus size={16} /> Nueva memoria</button>
        </header>
        {error ? <p className={styles.error} role="alert">{error}</p> : null}
        {loading ? <div className={styles.loading}><Loader2 size={18} className={styles.spin} /> Cargando memorias…</div> :
          items.length ? (
            <div className={styles.list}>
              {items.map((item) => (
                <article className={styles.memory} key={item.id}>
                  <p>TÍTULO</p>
                  <h3>{item.pinned ? <Pin size={14} /> : null}{item.title || "Sin título"}</h3>
                  <span>{item.content}</span>
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <span><Brain size={25} /></span><h3>Todo está por empezar</h3>
              <p>Numination todavía no ha guardado memorias. Puedes añadir una manualmente o seguir conversando para que se conserve el contexto relevante.</p>
              <button type="button" onClick={() => setModal(true)}><Plus size={15} /> Añadir memoria</button>
            </div>
          )}
      </div>
      {modal ? (
        <div className={styles.backdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModal(false); }}>
          <form className={styles.modal} onSubmit={create}>
            <header><div><h2>Nueva memoria</h2><p>Guarda un detalle útil para futuras conversaciones.</p></div><button type="button" onClick={() => setModal(false)} aria-label="Cerrar"><X size={18} /></button></header>
            <label>Título<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ej. Mi forma de trabajar" maxLength={100} required /></label>
            <label>Contenido<textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="¿Qué debería recordar Numination?" rows={5} maxLength={2000} required /></label>
            {error ? <p className={styles.error}>{error}</p> : null}
            <footer><button type="button" className={styles.cancel} onClick={() => setModal(false)}>Cancelar</button><button type="submit" disabled={!title.trim() || !content.trim() || saving}>{saving ? <Loader2 size={15} className={styles.spin} /> : null} Guardar</button></footer>
          </form>
        </div>
      ) : null}
    </WorkspaceShell>
  );
}
