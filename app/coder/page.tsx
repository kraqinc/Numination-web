"use client";

import Link from "next/link";
import { useEffect, useState } from "react";\nimport { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  Code2,
  Copy,
  ExternalLink,
  FileCode,
  Menu,
  MessageSquare,
  Monitor,
  MoreHorizontal,
  PanelLeft,
  Play,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  X,
} from "lucide-react";
import styles from "./coder.module.css";

type WorkspaceMode = "chat" | "code";

const codeLines = [
  "import React from 'react';",
  "",
  "interface PlanCardProps {",
  "  active?: boolean;",
  "}",
  "",
  "export const PlanCard = ({ active = true }: PlanCardProps) => {",
  "  return (",
  "    <div className={\`plan-card \${active ? 'active' : ''}\`}>",
  "      <span className=\"badge\">PLAN ACTUAL</span>",
  "      <h3>Plan Pro</h3>",
  "      <div className=\"price\">$29/mes</div>",
  "      <ul className=\"features\">",
  "        <li>Proyectos ilimitados</li>",
  "        <li>Conectores en tiempo real</li>",
  "        <li>Asistente IA avanzado</li>",
  "      </ul>",
  "      <button className=\"btn-upgrade\">Mejorar plan</button>",
  "    </div>",
  "  );",
  "};",
];

export default function CoderPage() {
  const [incomingPrompt, setIncomingPrompt] = useState("");
  const [mode, setMode] = useState<WorkspaceMode>("chat");
  const [previewOpen, setPreviewOpen] = useState(true);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [activeTab, setActiveTab] = useState("PlanCard.tsx");
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const prompt = new URLSearchParams(window.location.search).get("prompt") ?? "";
    if (prompt) {
      setIncomingPrompt(prompt);
      setDraft(prompt);
    }
  }, []);

  function sendDraft() {
    if (!draft.trim()) return;
    setNotice("El Coder web está en preparación; todavía no ejecuta cambios en proyectos.");
    setDraft("");
  }

  const preview = (
    <div className={styles.previewSurface}>
      <div className={styles.previewChecker}>
        <div className={styles.previewEmpty}>
          <div className={styles.previewEmptyIcon}><Play size={18} /></div>
          <strong>Aquí aparecerá tu aplicación</strong>
          <span>La vista previa se mostrará cuando haya una ejecución conectada.</span>
        </div>
      </div>
    </div>
  );

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.topbarLeft}>
          <Link href="/chat" className={styles.backLink}>
            <ArrowLeft size={16} />
            <span>Volver a chat</span>
          </Link>
          <span className={styles.topDivider} />
          <button type="button" className={styles.projectPicker}>
            <Menu size={16} />
            <span>numination-app</span>
            <ChevronDown size={14} />
          </button>
        </div>

        <div className={styles.modeSwitch} role="tablist" aria-label="Modo de trabajo">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "code"}
            className={mode === "code" ? styles.modeActive : ""}
            onClick={() => { setMode("code"); setMobilePreview(false); }}
          >
            <Code2 size={14} /> Código
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "chat"}
            className={mode === "chat" ? styles.modeActive : ""}
            onClick={() => { setMode("chat"); setMobilePreview(false); }}
          >
            <MessageSquare size={14} /> Chat
          </button>
        </div>

        <div className={styles.topbarRight}>
          <span className={styles.workspaceStatus}><i /> Sandbox web</span>
          <button
            type="button"
            className={styles.iconButton + " " + styles.mobilePreviewButton}
            onClick={() => setMobilePreview((value) => !value)}
            aria-label={mobilePreview ? "Volver al trabajo" : "Mostrar vista previa"}
          >
            {mobilePreview ? <X size={16} /> : <Monitor size={16} />}
          </button>
          <button type="button" className={styles.windowButton} aria-label="Minimizar"><span /></button>
          <button type="button" className={styles.windowButton} aria-label="Maximizar"><span /></button>
          <button type="button" className={styles.windowButton} aria-label="Cerrar"><X size={15} /></button>
        </div>
      </header>

      <div className={styles.workspace}>
        <section className={[styles.workPanel, mobilePreview ? styles.mobileHidden : ""].join(" ")}>
          {mode === "chat" ? (
            <div className={styles.chatPanel}>
              <div className={styles.agentLabel}><i /> Asistente IA</div>
              <div className={styles.chatEmpty}>
                <h1>Listo cuando quieras.</h1>
                <p>Describe lo que quieres crear o cambiar en tu proyecto.</p>
              </div>
              {notice ? <p className={styles.notice} role="status">{notice}</p> : null}
              <form
                className={styles.promptBox}
                onSubmit={(event) => { event.preventDefault(); sendDraft(); }}
              >
                <button type="button" className={styles.promptAction} aria-label="Adjuntar archivo">
                  <Plus size={18} />
                </button>
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Pide un cambio o diseña con código..."
                />
                <button type="submit" className={styles.sendButton} disabled={!draft.trim()} aria-label="Enviar">
                  <Send size={17} />
                </button>
              </form>
              <p className={styles.promptHint}>La ejecución de tareas estará disponible al conectar el servicio Coder.</p>
            </div>
          ) : (
            <div className={styles.editorPanel}>
              <div className={styles.fileTabs}>
                <button
                  type="button"
                  className={activeTab === "PlanCard.tsx" ? styles.fileTabActive : styles.fileTab}
                  onClick={() => setActiveTab("PlanCard.tsx")}
                >
                  <FileCode size={14} /> PlanCard.tsx
                </button>
                <button
                  type="button"
                  className={activeTab === "styles.css" ? styles.fileTabActive : styles.fileTab}
                  onClick={() => setActiveTab("styles.css")}
                >
                  <Code2 size={14} /> styles.css
                </button>
                <button type="button" className={styles.copyButton} aria-label="Copiar código">
                  <Copy size={15} />
                </button>
              </div>
              <div className={styles.codeScroll}>
                {activeTab === "PlanCard.tsx" ? (
                  <pre className={styles.code}>
                    {codeLines.map((line, index) => (
                      <span className={styles.codeLine} key={index}>
                        <span className={styles.lineNumber}>{index + 1}</span>
                        <span>{line || " "}</span>
                      </span>
                    ))}
                  </pre>
                ) : (
                  <pre className={styles.code}>
                    {[".plan-card {", "  max-width: 360px;", "  padding: 24px;", "  border: 1px solid #343434;", "  border-radius: 16px;", "}", "", ".btn-upgrade {", "  background: #f3f0e9;", "  color: #171717;", "}"].map((line, index) => (
                      <span className={styles.codeLine} key={index}>
                        <span className={styles.lineNumber}>{index + 1}</span>
                        <span>{line || " "}</span>
                      </span>
                    ))}
                  </pre>
                )}
              </div>
              <div className={styles.editorStatus}>
                <span>UTF-8</span><span>TypeScript React</span><span className={styles.statusOk}>0 errores</span>
                <button type="button" onClick={() => setPreviewOpen(true)}><Play size={13} /> Vista previa</button>
              </div>
            </div>
          )}
        </section>

        <aside className={[styles.previewPanel, previewOpen ? "" : styles.previewCollapsed, mobilePreview ? styles.mobilePreviewVisible : ""].join(" ")}>
          <div className={styles.previewToolbar}>
            <div className={styles.previewTools}>
              <button type="button" aria-label="Actualizar"><RefreshCw size={15} /></button>
              <button type="button" className={device === "desktop" ? styles.deviceActive : ""} onClick={() => setDevice("desktop")} aria-label="Vista de escritorio"><Monitor size={16} /></button>
              <button type="button" className={device === "mobile" ? styles.deviceActive : ""} onClick={() => setDevice("mobile")} aria-label="Vista móvil"><Smartphone size={16} /></button>
              <span>100%</span>
            </div>
            <button type="button" className={styles.previewClose} onClick={() => setPreviewOpen(false)} aria-label="Ocultar vista previa"><X size={15} /></button>
          </div>
          {preview}
          <div className={styles.previewFooter}>
            <span>Vista de referencia</span>
            <button type="button" onClick={() => setPreviewOpen((value) => !value)}>
              {previewOpen ? "Ocultar" : "Mostrar"} panel <ExternalLink size={13} />
            </button>
          </div>
        </aside>

        {!previewOpen && !mobilePreview ? (
          <button type="button" className={styles.restorePreview} onClick={() => setPreviewOpen(true)}>
            <PanelLeft size={15} /> Mostrar vista previa
          </button>
        ) : null}
      </div>

      <button type="button" className={styles.moreButton} aria-label="Más opciones"><MoreHorizontal size={18} /></button>
    </main>
  );
}
