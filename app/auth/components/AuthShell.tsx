import type { ReactNode } from "react";
import styles from "../auth.module.css";

type AuthShellProps = {
  children: ReactNode;
  image?: string;
  title?: string;
};

export function AuthShell({
  children,
  image,
  title = "Inicio de sesión",
}: AuthShellProps) {
  const imageSrc = image
    ? image.startsWith("/")
      ? image
      : "/assets/img/" + image
    : null;

  return (
    <main className={[styles.page, imageSrc ? styles.withImage : ""].join(" ")}>
      <header className={styles.topbar}>
        <a href="/" className={styles.topBrand} aria-label="Numination, inicio">
          Numi<span>nation</span>
        </a>
        <span className={styles.topTitle}>{title}</span>
      </header>

      <div className={styles.shell}>
        <section className={styles.formPanel}>
          <div className={styles.largeBrand} aria-label="Numination">
            Numi<span>nation</span>
          </div>
          <div className={styles.card}>{children}</div>
        </section>

        {imageSrc ? (
          <aside
            className={styles.showcase}
            style={{ backgroundImage: "linear-gradient(180deg, rgba(0,0,0,.04) 35%, rgba(0,0,0,.76) 100%), url('" + imageSrc + "')" }}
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
