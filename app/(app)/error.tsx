"use client";

import { CircleAlert, RotateCcw } from "lucide-react";
import { BOTON_PRIMARIO } from "../componentes/estilos";

export default function ErrorAplicacion({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-10 pb-8 sm:px-6">
      <section role="alert" className="rounded-md border border-danger/25 bg-danger/5 px-5 py-6">
        <CircleAlert size={24} strokeWidth={1.75} aria-hidden="true" className="text-danger" />
        <h1 className="mt-3 text-lg font-medium text-danger">Algo falló al cargar esta pantalla</h1>
        <p className="mt-2 text-sm leading-relaxed text-texto">
          Revisa tu conexión e intenta de nuevo. Si sigue pasando, avisa al administrador de la aplicación.
        </p>
        <button type="button" onClick={reset} className={`${BOTON_PRIMARIO} mt-5`}>
          <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
          Intentar de nuevo
        </button>
      </section>
    </main>
  );
}
