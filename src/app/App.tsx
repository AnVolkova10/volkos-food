import styles from './App.module.css';

export function App() {
  return (
    <main className={styles.shell}>
      <section className={styles.panel} aria-labelledby="app-title">
        <p className={styles.kicker}>Volko&apos;s Food</p>
        <h1 id="app-title">¿Qué puedo cocinar hoy?</h1>
        <p className={styles.copy}>
          Todavía no hay inventario ni recetas cargadas.
        </p>
      </section>
    </main>
  );
}
