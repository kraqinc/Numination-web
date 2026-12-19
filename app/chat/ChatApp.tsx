"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import { supabase } from "@/app/shared/lib/supabase";
import {
  createChat,
  listChats,
  listMessages,
  sendMessage,
  type ChatMessage,
  type ChatSummary,
} from "./lib/api";
import styles from "./chat.module.css";

const SUGGESTIONS = [
  "Resumir un texto",
  "Planear mi semana",
  "Darme ideas",
];

export function ChatApp() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      if (!data.session) {
        router.replace("/auth/login?next=/chat");
        return;
      }
      setReady(true);
    });
    return () => { alive = false; };
  }, [router]);

  const refreshChats = useCallback(async () => {
    try {
      setChats(await listChats());
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      if (message === "UNAUTHENTICATED") router.replace("/auth/login?next=/chat");
      else setError(message || "No se pudieron cargar los chats.");
    }
  }, [router]);

  useEffect(() => {
    if (ready) void refreshChats();
  }, [ready, refreshChats]);

  const openChat = useCallback(async (id: string) => {
    setActiveId(id);
    setError("");
    try {
      setMessages(await listMessages(id));
    } catch (cause) {
      setMessages([]);
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los mensajes.");
    }
  }, []);

  useEffect(() => {
    if (!ready || typeof window === "undefined") return;
    const requested = new URLSearchParams(window.location.search).get("chat");
    if (requested && requested !== activeId) void openChat(requested);
  }, [ready, activeId, openChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  function newChat() {
    setActiveId(null);
    setMessages([]);
    setInput("");
    setError("");
    router.replace("/chat");
  }

  async function onSend(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setSending(true);
    setError("");
    setInput("");
    setMessages((previous) => [
      ...previous,
      { id: "tmp-user-" + Date.now(), role: "user", content },
    ]);

    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setError("Tu sesión expiró. Vuelve a iniciar sesión.");
        return;
      }
      let chatId = activeId;
      if (!chatId) {
        const chat = await createChat(content.slice(0, 60));
        chatId = chat.id;
        setActiveId(chatId);
        setChats((previous) => [chat, ...previous]);
      }
      const response = await sendMessage(chatId, content);
      setMessages(response.messages ?? await listMessages(chatId));
      void refreshChats();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo enviar el mensaje.");
    } finally {
      setSending(false);
    }
  }

  const showHero = messages.length === 0 && !sending;

  return (
    <WorkspaceShell active="chat">
      <div className={styles.chatScreen}>
        <div className={styles.chatBody}>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          {showHero ? (
            <div className={styles.hero}>
              <h1>Listo cuando quieras.</h1>
              <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); void onSend(); }}>
                <span className={styles.composerPlus} aria-hidden="true">+</span>
                <textarea
                  rows={1}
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
                <button type="submit" className={styles.send} disabled={!input.trim() || sending} aria-label="Enviar mensaje">
                  {sending ? <Loader2 size={17} className={styles.spin} /> : <Send size={17} />}
                </button>
              </form>
              <div className={styles.suggestions}>
                {SUGGESTIONS.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => void onSend(suggestion)}>
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className={styles.conversation}>
              {messages.map((message) => (
                <article key={message.id} className={message.role === "user" ? styles.userMessage : styles.assistantMessage}>
                  {message.content}
                </article>
              ))}
              {sending ? <div className={styles.thinking}><span /> Numination está pensando…</div> : null}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {!showHero ? (
          <div className={styles.composerDock}>
            <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); void onSend(); }}>
              <span className={styles.composerPlus} aria-hidden="true">+</span>
              <textarea
                rows={1}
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
              <button type="submit" className={styles.send} disabled={!input.trim() || sending} aria-label="Enviar mensaje">
                {sending ? <Loader2 size={17} className={styles.spin} /> : <Send size={17} />}
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </WorkspaceShell>
  );
}
