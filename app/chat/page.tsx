import { Suspense } from "react";
import { ChatApp } from "./ChatApp";
import styles from "./chat.module.css";

export default function ChatPage() {
  return (
    <Suspense fallback={<main className={styles.routeFallback} aria-busy="true">Cargando chat…</main>}>
      <ChatApp />
    </Suspense>
  );
}
