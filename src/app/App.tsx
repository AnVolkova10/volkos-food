export function App() {
  return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 px-6 py-8 text-slate-950">
      <section
        className="grid w-full max-w-xl gap-3 rounded-lg border border-slate-200 bg-white p-6"
        aria-labelledby="app-title"
      >
        <p className="m-0 text-sm font-bold uppercase text-emerald-700">
          Volko&apos;s Food
        </p>
        <h1 id="app-title" className="m-0 text-4xl leading-none font-bold">
          ¿Qué puedo cocinar hoy?
        </h1>
        <p className="m-0 text-base leading-6 text-slate-600">
          Todavía no hay inventario ni recetas cargadas.
        </p>
      </section>
    </main>
  );
}
