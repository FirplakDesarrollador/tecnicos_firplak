import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { cerrarSesion } from "./acciones";

export default function Inicio() {
  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-3xl flex-col gap-6 px-8 py-24 sm:px-16">
        <p className="text-sm font-medium uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
          Firplak
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Técnicos Firplak
        </h1>
        <p className="max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
          Bienvenido a la aplicación para el equipo técnico de Firplak. Muy
          pronto encontrará aquí las herramientas para gestionar su trabajo en
          campo.
        </p>
        <div className="flex flex-col gap-4 border-t border-zinc-200 pt-6 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <Suspense
            fallback={
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Cargando su sesión…
              </p>
            }
          >
            <SesionActual />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function SesionActual() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const correo =
    typeof data?.claims?.email === "string" ? data.claims.email : null;

  return (
    <>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Sesión iniciada como{" "}
        <span className="font-medium text-black dark:text-zinc-50">
          {correo ?? "usuario sin correo"}
        </span>
      </p>
      <form action={cerrarSesion}>
        <button
          type="submit"
          className="flex h-10 items-center justify-center rounded-full border border-zinc-300 px-5 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-50 dark:hover:bg-zinc-900"
        >
          Cerrar sesión
        </button>
      </form>
    </>
  );
}
