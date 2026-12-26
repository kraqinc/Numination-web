"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import { supabase } from "@/app/shared/lib/supabase";
import {
  createChat,
  getChatAiJob,
  isValidChatId,
  listMessages,
  queueChatMessage,
  type ChatMessage,
} from "./lib/api";
import styles from "./chat.module.css";

const SUGGESTIONS = [
  "Resumir un texto",
  "Planear mi semana",
  "Darme ideas",
];

function looksLikeCodingRequest(prompt: string) {
  const value = prompt.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const action = /\b(crea|crear|haz|hacer|construye|construir|implementa|implementar|desarrolla|desarrollar|escribe|escribir|genera|generar|programa|programar|corrige|corregir|arregla|arreglar|depura|debug|refactoriza|refactorizar|modifica|modificar|anade|agrega|configura|monta|arma|revisa|analiza|optimiza|create|make|build|develop|implement|write|generate|fix|refactor|review|analyze|optimize|add|update|configure)\b/.test(value);
  const context = /\b(codigo|programa|programacion|software|aplicacion|app|bot|chatbot|web|sitio|pagina|script|componente|api|backend|frontend|base de datos|interfaz|repositorio|proyecto|proyectos|repo|dashboard|modulo|funcion|endpoint|clase|website|site|code|coding|programming|application|project|projects|database|component|interface|repository|module|function|server|client|feature|flutter|dart|react|next\.?js|javascript|typescript|python|node\.?js|java|kotlin|swift|sql|html|css|rust|golang)\b/.test(value);
  return action && context;
}

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function ChatApp() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedChatId = searchParams.get("chat");
  const [ready, setReady] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [coderHandoffPrompt, setCoderHandoffPrompt] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const loadSequenceRef = useRef(0);
  const sendSequenceRef = useRef(0);
  const routeSyncTargetRef = useRef<string | null | undefined>(undefined);
  const lastHandledQueryRef = useRef<string | null>(null);
  const tempIdRef = useRef(0);

  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      if (!data.session) {
        router.replace("/auth/login?next=/chat");
        return;
      }
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [router]);

  const openChat = useCallback(async (id: string) => {
    if (!isValidChatId(id)) {
      setActiveId(null);
      setMessages([]);
      setCoderHandoffPrompt(null);
      setError("El enlace de esta conversación no contiene un ID válido.");
      return;
    }
    const sequence = ++loadSequenceRef.current;
    sendSequenceRef.current += 1;
    setSending(false);
    setActiveId(id);
    setMessages([]);
    setCoderHandoffPrompt(null);
    setError("");

    try {
      const nextMessages = await listMessages(id);
      if (sequence === loadSequenceRef.current) {
        setMessages(nextMessages);
        const last = nextMessages[nextMessages.length - 1];
        const previous = nextMessages[nextMessages.length - 2];
        if (last?.role === "assistant" && previous?.role === "user" && looksLikeCodingRequest(previous.content)) {
          setCoderHandoffPrompt(previous.content);
        }
      }
    } catch (cause) {
      if (sequence !== loadSequenceRef.current) return;
      setMessages([]);
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los mensajes.");
    }
  }, []);

  const newChat = useCallback(() => {
    routeSyncTargetRef.current = null;
    loadSequenceRef.current += 1;
    sendSequenceRef.current += 1;
    setActiveId(null);
    setMessages([]);
    setCoderHandoffPrompt(null);
    setInput("");
    setSending(false);
    setError("");
    router.replace("/chat", { scroll: false });
  }, [router]);

  useEffect(() => {
    const handleOpen = (event: Event) => {
      const id = (event as CustomEvent<{ chatId?: string }>).detail?.chatId;
      if (typeof id !== "string" || !id) return;
      routeSyncTargetRef.current = id;
      void openChat(id);
    };
    const handleNew = () => newChat();

    window.addEventListener("numination:open-chat", handleOpen);
    window.addEventListener("numination:new-chat", handleNew);
    return () => {
      window.removeEventListener("numination:open-chat", handleOpen);
      window.removeEventListener("numination:new-chat", handleNew);
    };
  }, [newChat, openChat]);

  useEffect(() => {
    if (!ready) return;

    if (routeSyncTargetRef.current !== undefined) {
      if (requestedChatId !== routeSyncTargetRef.current) return;
      routeSyncTargetRef.current = undefined;
    }

    if (!requestedChatId) {
      lastHandledQueryRef.current = null;
      return;
    }
    if (lastHandledQueryRef.current === requestedChatId) return;

    lastHandledQueryRef.current = requestedChatId;
    if (requestedChatId !== activeId) void openChat(requestedChatId);
  }, [ready, requestedChatId, activeId, openChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => {
    const textarea = composerRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = Math.min(textarea.scrollHeight, 160) + "px";
  }, [input]);

  async function onSend(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending || !ready) return;

    const sequence = ++sendSequenceRef.current;
    const tempKey = ++tempIdRef.current;
    const tempUserId = "tmp-user-" + tempKey;
    const tempAssistantId = "tmp-assistant-" + tempKey;
    let chatId = activeId;
    let queueAccepted = false;

    setSending(true);
    setError("");
    setInput("");
    setMessages((previous) => [
      ...previous,
      { id: tempUserId, role: "user", content },
    ]);

    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        router.replace("/auth/login?next=/chat");
        throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
      }

      if (!chatId) {
        const chat = await createChat(content.slice(0, 60));
        if (sequence !== sendSequenceRef.current) return;
        chatId = chat.id;
        setActiveId(chatId);
        router.replace("/chat?chat=" + encodeURIComponent(chatId), { scroll: false });
        window.dispatchEvent(new Event("numination:chats-updated"));
      }

      const queued = await queueChatMessage(content, chatId);
      queueAccepted = true;
      if (sequence !== sendSequenceRef.current) return;

      setMessages((previous) => [
        ...previous,
        { id: tempAssistantId, role: "assistant", content: "" },
      ]);

      const startedAt = Date.now();
      let job = await getChatAiJob(queued.jobId);

      while (job.status === "queued" || job.status === "processing") {
        if (sequence !== sendSequenceRef.current) return;

        if (job.streamText) {
          const streamed = job.streamText;
          setMessages((previous) =>
            previous.map((message) =>
              message.id === tempAssistantId
                ? { ...message, content: streamed }
                : message,
            ),
          );
        }

        if (Date.now() - startedAt > 180_000) {
          throw new Error("La respuesta sigue en proceso. Vuelve a abrir este chat para consultar el resultado.");
        }

        const pollDelay = Math.max(
          700,
          Math.min(3000, job.pollAfterMs ?? queued.pollAfterMs ?? 1500),
        );
        await wait(pollDelay);
        job = await getChatAiJob(queued.jobId);
      }

      if (job.status !== "completed") {
        queueAccepted = false;
        throw new Error(job.error?.message || "No se pudo completar la respuesta.");
      }

      const finalText = job.result?.response || job.streamText || "";
      if (finalText) {
        setMessages((previous) =>
          previous.map((message) =>
            message.id === tempAssistantId
              ? { ...message, content: finalText }
              : message,
          ),
        );
      }

      try {
        const updatedMessages = await listMessages(chatId);
        if (sequence === sendSequenceRef.current) {
          setMessages(updatedMessages);
        }
      } catch {
        // Mantener la respuesta final devuelta por la cola si falla la lectura del historial.
      }

      if (looksLikeCodingRequest(content)) setCoderHandoffPrompt(content);
      window.dispatchEvent(new Event("numination:chats-updated"));
    } catch (cause) {
      if (sequence !== sendSequenceRef.current) return;

      const message = cause instanceof Error ? cause.message : "No se pudo enviar el mensaje.";
      setError(message);

      if (!queueAccepted) {
        setMessages((previous) =>
          previous.filter(
            (item) => item.id !== tempUserId && item.id !== tempAssistantId,
          ),
        );
        setInput(content);
      } else if (chatId) {
        try {
          const storedMessages = await listMessages(chatId);
          if (sequence === sendSequenceRef.current && storedMessages.length) {
            setMessages(storedMessages);
          }
        } catch {
          // Conservar el texto parcial visible si el estado del trabajo no puede consultarse.
        }
      }
    } finally {
      if (sequence === sendSequenceRef.current) {
        setSending(false);
      }
    }
  }

  const showHero = messages.length === 0 && !sending;

  return (
    <WorkspaceShell active="chat" currentChatId={activeId}>
      <div className={styles.chatScreen}>
        <div className={styles.chatBody}>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          {showHero ? (
            <div className={styles.hero}>
              <h1>Listo cuando quieras.</h1>
              <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); void onSend(); }}>
                <span className={styles.composerPlus} aria-hidden="true">+</span>
                <textarea
                  ref={composerRef}
                  rows={1}
                  maxLength={10000}
                  placeholder="Mensaje para Numination"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void onSend();
                    }
                  }}
                  aria-label="Mensaje para Numination"
                />
                <button type="submit" className={styles.send} disabled={!input.trim() || sending || !ready} aria-label="Enviar mensaje">
                  {sending ? <Loader2 size={17} className={styles.spin} /> : <Send size={17} />}
                </button>
              </form>
              <div className={styles.suggestions}>
                {SUGGESTIONS.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => void onSend(suggestion)} disabled={!ready || sending}>
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className={styles.conversation}>
              {messages.map((message) => (
                <article
                  key={message.id}
                  className={message.role === "user" ? styles.userMessage : styles.assistantMessage}
                >
                  {message.content}
                </article>
              ))}
              {sending && !messages.some((message) => message.id.startsWith("tmp-assistant-") && message.content) ? (
                <div className={styles.thinking}><span /> Numination está pensando…</div>
              ) : null}
              {coderHandoffPrompt ? (
                <section className={styles.coderHandoff} aria-label="Continuar en Coder">
                  <div className={styles.coderHandoffHeader}>
                    <span className={styles.coderHandoffIcon} aria-hidden="true">›_</span>
                    <div>
                      <strong>Continuar en Coder</strong>
                      <p>Abre este proyecto en el entorno de desarrollo.</p>
                    </div>
                  </div>
                  <div className={styles.coderHandoffActions}>
                    <button type="button" className={styles.stayInChat} onClick={() => setCoderHandoffPrompt(null)}>Quedarse en chat</button>
                    <button type="button" className={styles.goToCoder} onClick={() => router.push("/coder?prompt=" + encodeURIComponent(coderHandoffPrompt))}>Ir <span aria-hidden="true">→</span></button>
                  </div>
                </section>
              ) : null}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {!showHero ? (
          <div className={styles.composerDock}>
            <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); void onSend(); }}>
              <span className={styles.composerPlus} aria-hidden="true">+</span>
              <textarea
                ref={composerRef}
                rows={1}
                maxLength={10000}
                placeholder="Mensaje para Numination"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void onSend();
                  }
                }}
                aria-label="Mensaje para Numination"
              />
              <button type="submit" className={styles.send} disabled={!input.trim() || sending || !ready} aria-label="Enviar mensaje">
                {sending ? <Loader2 size={17} className={styles.spin} /> : <Send size={17} />}
              </button>
            </form>
            <p className={styles.disclaimer}>Numination puede cometer errores. Comprueba la información importante.</p>
          </div>
        ) : null}
      </div>
    </WorkspaceShell>
  );
}
