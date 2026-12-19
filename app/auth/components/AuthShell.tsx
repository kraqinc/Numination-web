import type { ReactNode } from "react";
import styles from "../auth.module.css";

type AuthShellProps = { children: ReactNode; image?: string; title?: string; wide?: boolean };

export function AuthShell({ children, image, title = "Numination", wide = false }: AuthShellProps) {
  const imageSrc = image ? (image.startsWith("/") ? image : "/assets/img/" + image) : null;
  return (
    <main className={[styles.page, imageSrc ? styles.withImage : styles.centered, wide ? styles.wide : ""].join(" ")}>
      {imageSrc ? (
        <header className={styles.topbar}>
          <a href="/" className={styles.topBrand} aria-label="Numination, inicio">Numination</a>
          <span className={styles.topTitle}>{title}</span>
        </header>
      ) : (
        <a href="/" className={styles.standaloneBrand} aria-label="Numination, inicio">Numi<span>nation</span></a>
      )}
      <div className={styles.shell}>
        <section className={styles.formPanel}>
          {imageSrc ? <div className={styles.largeBrand}>Numi<span>nation</span></div> : null}
          <div className={styles.card}>{children}</div>
        </section>
        {imageSrc ? (
          <aside
            className={styles.showcase}
            style={{ backgroundImage: "linear-gradient(180deg, rgba(0,0,0,.02) 35%, rgba(0,0,0,.68) 100%), url('" + imageSrc + "')" }}
            aria-label="Todo empieza con una idea"
          >
            <p className={styles.showcaseCaption}>Todo empieza con una idea.</p>
          </aside>
        ) : null}
      </div>
    </main>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return <div className={styles.authCard}>{children}</div>;
}
