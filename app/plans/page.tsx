"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, LockKeyhole } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import {
  capturePaypalOrder,
  createPaypalOrder,
  listBillingPlans,
  type BillingPlan,
} from "@/app/workspace/api";
import styles from "./plans.module.css";

const BENEFITS: Record<"PRO" | "MAX" | "BUSINESS", string[]> = {
  PRO: ["Modelos avanzados", "Coder mejorado", "Generación y edición de imágenes", "Numi Voice", "Skills personalizadas", "Memoria ampliada", "Búsqueda web", "5.500 créditos al mes"],
  MAX: ["Modelos de mayor capacidad", "Coder avanzado", "Análisis de repositorios", "Edición de múltiples archivos", "Agentes de IA", "Generación y edición de imágenes prioritarias", "Skills avanzadas", "Memoria de proyectos", "10.000 créditos al mes", "Procesamiento prioritario"],
  BUSINESS: ["Todo lo incluido en Max", "Chats compartidos para equipos", "Hasta 10 miembros por chat compartido", "20.500 créditos al mes", "Administración de espacios de trabajo", "Prioridad de procesamiento"],
};

function keyFor(plan: BillingPlan): "PRO" | "MAX" | "BUSINESS" {
  if (plan.tier === "BUSINESS") return "BUSINESS";
  if (plan.tier === "MAX") return "MAX";
  return "PRO";
}

function formatCredits(value: number) {
  return new Intl.NumberFormat("es-CO").format(value);
}

export default function PlansPage() {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [paypalEnabled, setPaypalEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [working, setWorking] = useState("");
  const [pending, setPending] = useState<{ id: string; title: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await listBillingPlans();
      setPlans(data.plans);
      setPaypalEnabled(data.paypalEnabled);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los planes.");
      setPlans([]);
      setPaypalEnabled(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function subscribe(plan: BillingPlan) {
    if (!paypalEnabled || working) return;
    setWorking(plan.id);
    setError("");
    try {
      const order = await createPaypalOrder(plan.id);
      setPending({ id: order.paymentId, title: plan.title });
      window.open(order.approvalUrl, "_blank", "noopener,noreferrer");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo iniciar PayPal.");
    } finally {
      setWorking("");
    }
  }

  async function verifyPayment() {
    if (!pending || checking) return;
    setChecking(true);
    setError("");
    try {
      await capturePaypalOrder(pending.id);
      setPending(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "PayPal todavía no confirma el pago.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <WorkspaceShell active="plans" title="Planes y precios" actions={<span className={styles.secure}><LockKeyhole size={13} /> Pagos seguros con PayPal</span>}>
      <div className={styles.plansPage}>
        <div className={styles.heading}>
          <div>
            <h2>Planes de Numination</h2>
            <p>Elige el plan ideal para tu ritmo de creación y desarrollo</p>
          </div>
          <div className={styles.billingToggle}>
            <button type="button" className={billing === "monthly" ? styles.billingActive : ""} onClick={() => setBilling("monthly")}>Mensual</button>
            <button type="button" disabled title="La facturación anual todavía no está disponible desde el backend">Anual <span>−20%</span></button>
          </div>
        </div>

        {pending ? (
          <div className={styles.pending}>
            <div><strong>Compra pendiente</strong><span>Plan: {pending.title}. Finaliza el pago en PayPal y después verifícalo.</span></div>
            <button type="button" onClick={() => void verifyPayment()} disabled={checking}>{checking ? <Loader2 size={14} className={styles.spin} /> : <Check size={14} />} Verificar pago</button>
          </div>
        ) : null}
        {error ? <div className={styles.error} role="alert">{error}<button type="button" onClick={() => void load()}>Reintentar</button></div> : null}

        {loading ? (
          <div className={styles.loading}><Loader2 size={19} className={styles.spin} /> Consultando planes…</div>
        ) : (
          <div className={styles.grid}>
            {plans.map((plan) => {
              const key = keyFor(plan);
              const current = plan.bestValue === true;
              const busy = working === plan.id;
              const price = plan.priceLabel || (plan.priceCop > 0 ? "COP " + new Intl.NumberFormat("es-CO").format(plan.priceCop) : "Consultar precio");
              return (
                <article key={plan.id} className={styles.planCard + (current ? " " + styles.featured : "")}>
                  {current ? <span className={styles.recommended}>Recomendado</span> : null}
                  <h3>{plan.title.replace(/^Numination\s*/i, "")}</h3>
                  <p className={styles.description}>{key === "PRO" ? "Potencia tu productividad diaria" : key === "BUSINESS" ? "Trabajo compartido y administración para equipos" : "Para creadores y desarrolladores avanzados"}</p>
                  <div className={styles.price}>{price}</div>
                  <small>{formatCredits(plan.credits)} créditos · {plan.period === "monthly" ? "cada 30 días" : "por periodo"}</small>
                  <button type="button" className={current ? styles.subscribeLight : styles.subscribe} onClick={() => void subscribe(plan)} disabled={!paypalEnabled || Boolean(working)}>
                    {busy ? <Loader2 size={14} className={styles.spin} /> : null}
                    {paypalEnabled ? "Suscribirse con PayPal" : "PayPal no disponible"}
                  </button>
                  <ul>{BENEFITS[key].map((item) => <li key={item}><Check size={14} /> {item}</li>)}</ul>
                </article>
              );
            })}
          </div>
        )}
        <div className={styles.paymentInfo}>
          <LockKeyhole size={16} />
          <span>El pago se procesa y verifica con PayPal. Tu plan solo se activa después de la confirmación del servidor.</span>
        </div>
      </div>
    </WorkspaceShell>
  );
}
