"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, LockKeyhole, RefreshCw } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import {
  capturePaypalOrder,
  createPaypalOrder,
  listBillingPlans,
  type BillingPlan,
} from "@/app/workspace/api";
import styles from "./plans.module.css";

const BENEFITS: Record<string, string[]> = {
  basic: ["2.000 créditos", "Chat IA", "Coder básico", "Generación de imágenes limitada", "Numi Voice básico", "Historial de conversaciones", "Memoria básica", "Skills básicas", "Subida de archivos"],
  pro: ["5.500 créditos", "Modelos avanzados", "Coder mejorado", "Generación y edición de imágenes ampliada", "Numi Voice ampliado", "Skills personalizadas", "Memoria ampliada", "Búsqueda web", "Mayor contexto", "Prioridad normal en el procesamiento"],
  max: ["10.000 créditos", "Acceso a los modelos más potentes", "Coder avanzado", "Análisis de repositorios", "Edición de múltiples archivos", "Agentes de IA", "Generación y edición con mayor prioridad", "Skills avanzadas", "Memoria de proyectos", "Mayor capacidad de archivos", "Procesamiento prioritario"],
  business: ["20.500 créditos", "Todas las funciones de Max", "Espacios de trabajo compartidos", "Colaboración entre miembros", "Gestión de equipos", "Roles y permisos", "Memoria compartida de proyectos", "Agentes para tareas empresariales", "Archivos compartidos", "Panel de consumo de créditos", "Administración centralizada", "Soporte prioritario"],
};

function keyFor(plan: BillingPlan) {
  const value = (plan.id + " " + plan.title).toLowerCase();
  if (value.includes("business")) return "business";
  if (value.includes("max")) return "max";
  if (value.includes("pro")) return "pro";
  return "pro";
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
            <article className={styles.planCard}>
              <h3>Basic</h3>
              <p className={styles.description}>Para empezar a explorar</p>
              <div className={styles.price}>Gratis</div>
              <small>$0 / mes</small>
              <button type="button" className={styles.currentPlan} disabled>Plan actual</button>
              <ul>{BENEFITS.basic.map((item) => <li key={item}><Check size={14} /> {item}</li>)}</ul>
            </article>

            {plans.map((plan) => {
              const key = keyFor(plan);
              const current = key === "max" || plan.bestValue;
              const busy = working === plan.id;
              const price = plan.priceLabel || (plan.priceCop > 0 ? "COP " + new Intl.NumberFormat("es-CO").format(plan.priceCop) : "Consultar precio");
              return (
                <article key={plan.id} className={styles.planCard + (current ? " " + styles.featured : "")}>
                  {current ? <span className={styles.recommended}>Recomendado</span> : null}
                  <h3>{plan.title.replace(/^Numination\s*/i, "")}</h3>
                  <p className={styles.description}>{key === "pro" ? "Potencia tu productividad diaria" : key === "max" ? "Para creadores y desarrolladores avanzados" : "Para equipos y organizaciones"}</p>
                  <div className={styles.price}>{price}</div>
                  <small>USD / mes</small>
                  <button type="button" className={current ? styles.subscribeLight : styles.subscribe} onClick={() => void subscribe(plan)} disabled={!paypalEnabled || Boolean(working)}>
                    {busy ? <Loader2 size={14} className={styles.spin} /> : null}
                    {paypalEnabled ? "Suscribirse con PayPal" : "PayPal no disponible"}
                  </button>
                  <ul>{(BENEFITS[key] || BENEFITS.pro).map((item) => <li key={item}><Check size={14} /> {item}</li>)}</ul>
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
