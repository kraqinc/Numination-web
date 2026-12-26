import { apiFetch } from "@/app/chat/lib/api";

export type WorkspaceProject = {
  id: string;
  name: string;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type WorkspaceNotification = {
  id: string;
  title?: string;
  message?: string;
  body?: string;
  description?: string;
  type?: string;
  read?: boolean;
  created_at?: string;
  createdAt?: string;
};

export type IntegrationProvider = {
  id: string;
  connected?: boolean;
  configured?: boolean;
  accountEmail?: string;
  resources?: string[];
};

export async function listProjects(): Promise<WorkspaceProject[]> {
  const data = await apiFetch<{ projects?: WorkspaceProject[] }>("/projects");
  return Array.isArray(data.projects) ? data.projects : [];
}
export async function createProject(name: string, description?: string): Promise<WorkspaceProject> {
  const data = await apiFetch<{ project?: WorkspaceProject }>("/projects", {
    method: "POST",
    body: JSON.stringify({ name, description: description?.trim() || "" }),
  });
  if (!data.project?.id) throw new Error("El servidor no devolvió el proyecto creado.");
  return data.project;
}
export async function listNotifications(): Promise<{ notifications: WorkspaceNotification[]; unread: number }> {
  const data = await apiFetch<{ notifications?: WorkspaceNotification[]; unread?: number }>("/notifications");
  return {
    notifications: Array.isArray(data.notifications) ? data.notifications : [],
    unread: typeof data.unread === "number" ? data.unread : 0,
  };
}
export async function markNotificationRead(id: string): Promise<void> {
  await apiFetch("/notifications", { method: "POST", body: JSON.stringify({ action: "mark_read", id }) });
}
export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch("/notifications", { method: "POST", body: JSON.stringify({ action: "mark_all_read" }) });
}
export async function listIntegrations(): Promise<{ providers: IntegrationProvider[]; callbackUrl?: string; encryptionConfigured: boolean }> {
  const data = await apiFetch<{ providers?: IntegrationProvider[]; callbackUrl?: string; encryptionConfigured?: boolean }>("/integrations");
  return {
    providers: Array.isArray(data.providers) ? data.providers : [],
    callbackUrl: data.callbackUrl,
    encryptionConfigured: data.encryptionConfigured === true,
  };
}
export async function startIntegration(provider: string): Promise<string> {
  const data = await apiFetch<{ authorizationUrl?: string }>("/integrations/start", {
    method: "POST",
    body: JSON.stringify({ provider }),
  });
  const url = new URL(data.authorizationUrl || "");
  if (url.protocol !== "https:") throw new Error("El proveedor devolvió una URL de autorización no segura.");
  return url.toString();
}
export async function disconnectIntegration(provider: string): Promise<void> {
  await apiFetch("/integrations/disconnect", { method: "POST", body: JSON.stringify({ provider }) });
}
export type BillingPlan = {
  id: string;
  title: string;
  credits: number;
  priceCop: number;
  priceLabel: string;
  bestValue: boolean;
  tier?: "PRO" | "MAX" | "BUSINESS";
  priceUsd?: string;
  period?: "monthly";
  tierDurationDays?: number;
};
export async function listBillingPlans(): Promise<{ plans: BillingPlan[]; paypalEnabled: boolean }> {
  const data = await apiFetch<{ plans?: BillingPlan[]; methods?: { paypal?: boolean } }>("/payments/plans");
  return {
    plans: Array.isArray(data.plans) ? data.plans : [],
    paypalEnabled: data.methods?.paypal === true,
  };
}
export async function createPaypalOrder(packageId: string): Promise<{ paymentId: string; approvalUrl: string }> {
  const data = await apiFetch<{ paymentId?: string; approvalUrl?: string }>("/payments/paypal/create-order", {
    method: "POST",
    body: JSON.stringify({ packageId }),
  });
  const uri = new URL(data.approvalUrl || "");
  if (!data.paymentId || uri.protocol !== "https:" || (uri.hostname !== "paypal.com" && !uri.hostname.endsWith(".paypal.com"))) {
    throw new Error("PayPal devolvió una orden no válida.");
  }
  return { paymentId: data.paymentId, approvalUrl: uri.toString() };
}
export async function capturePaypalOrder(paymentId: string): Promise<void> {
  await apiFetch("/payments/paypal/capture-order", { method: "POST", body: JSON.stringify({ paymentId }) });
}
