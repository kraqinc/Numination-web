"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bolt, CalendarClock, Loader2, RefreshCw } from "lucide-react";
import { WorkspaceShell } from "@/app/workspace/WorkspaceShell";
import { apiFetch } from "@/app/chat/lib/api";
import styles from "./credits.module.css";

type CreditsData = { balance?: number; nextResetAt?: string; tier?: string };
export default function CreditsPage() {
  const [data, setData] = useState<CreditsData>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function load() {
    setLoading(true); setError("");
    try { setData(await apiFetch<CreditsData>("/credits")); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo consultar el saldo."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const tier = String(data.tier || "BASIC").toUpperCase();
  const nextReset = data.nextResetAt ? new Date(data.nextResetAt) : null;
  const resetLabel = nextReset && !Number.isNaN(nextReset.getTime())
    ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(nextReset)
    : null;
  const daily = tier === "FREE" || tier === "BASIC";

  return (
    <WorkspaceShell active="settings" title="Créditos" actions={<Link className={styles.back} href="/settings"><ArrowLeft size={15} /> Ajustes</Link>}>
      <div className={styles.page}>
        <div className={styles.balanceCard}>
          <span className={styles.bolt}><Bolt size={22} /></span>
          <p>CRÉDITOS ACTUALES</p>
          {loading ? <Loader2 size={26} className={styles.spin} /> :
            error ? <strong className={styles.error}>{error}</strong> :
            <strong className={styles.balance}>{new Intl.NumberFormat("es-CO").format(data.balance ?? 0)}</strong>}
          <span>Tu saldo disponible para usar Numination AI.</span>
          <button type="button" className={styles.refresh} onClick={() => void load()} disabled={loading}><RefreshCw size={14} /> Actualizar saldo</button>
        </div>
        {!loading && !error && daily && resetLabel ? (
          <section className={styles.resetCard}>
            <CalendarClock size={19} />
            <div><strong>Renovación diaria</strong><p>Tus créditos gratuitos se renuevan todos los días a las 9:00 a. m., según la hora local de tu dispositivo.</p><b>Próxima reposición: {resetLabel}</b></div>
          </section>
        ) : null}
        <section className={styles.more}>
          <h2>Consigue más créditos</h2>
          <p>Consulta los planes disponibles y sus beneficios.</p>
          <Link href="/plans">Ver planes <ArrowRight size={15} /></Link>
        </section>
      </div>
    </WorkspaceShell>
  );
}
