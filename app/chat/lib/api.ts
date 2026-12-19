import { supabase } from "../../shared/lib/supabase";

export type ChatSummary = {
  id: string;
  title?: string | null;
  created_at?: string;
  updated_at?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at?: string;
};

function apiBase(): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL");
  return `${base.replace(/\/+$/, "")}/functions/v1/api`;
}

async function token(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const access = await token();
  if (!access) throw new Error("UNAUTHENTICATED");

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${access}`);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (key) headers.set("apikey", key);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(String(json.error || json.message || res.statusText));
  }
  return json as T;
}

export async function listChats(): Promise<ChatSummary[]> {
  const data = await apiFetch<{ chats?: ChatSummary[] } | ChatSummary[]>(
    "/chats",
  );
  if (Array.isArray(data)) return data;
  return data.chats ?? [];
}

export async function createChat(title?: string): Promise<ChatSummary> {
  const data = await apiFetch<{ chat?: ChatSummary }>("/chats", {
    method: "POST",
    body: JSON.stringify({
      title: title || "Nuevo chat",
      mode: "chat",
      isGhost: false,
    }),
  });
  if (!data.chat?.id) {
    throw new Error("El servidor no devolvió el chat creado.");
  }
  return data.chat;
}

export async function listMessages(chatId: string): Promise<ChatMessage[]> {
  const data = await apiFetch<
    { messages?: ChatMessage[] } | ChatMessage[]
  >(`/chats/${chatId}/messages`);
  if (Array.isArray(data)) return data;
  return data.messages ?? [];
}

export type AiChatJob = {
  jobId: string;
  status: "queued" | "processing" | "completed" | "failed" | string;
  pollAfterMs?: number | null;
  streamText?: string;
  result?: {
    response?: string;
    userMessageId?: string;
    assistantMessageId?: string;
    remainingCredits?: number;
  } | null;
  error?: { code?: string; message?: string } | null;
};

export async function queueChatMessage(
  prompt: string,
  chatId: string,
): Promise<{ jobId: string; pollAfterMs: number }> {
  const data = await apiFetch<{ jobId?: string; pollAfterMs?: number }>(
    "/ai/chat/queue",
    {
      method: "POST",
      body: JSON.stringify({
        prompt,
        mode: "chat",
        overthink: false,
        webSearch: false,
        chatId,
      }),
    },
  );

  if (!data.jobId) {
    throw new Error("La API no devolvió el identificador de la respuesta.");
  }

  return {
    jobId: data.jobId,
    pollAfterMs: typeof data.pollAfterMs === "number" ? data.pollAfterMs : 1500,
  };
}

export async function getChatAiJob(jobId: string): Promise<AiChatJob> {
  return apiFetch<AiChatJob>(`/ai/jobs/${encodeURIComponent(jobId)}`);
}
