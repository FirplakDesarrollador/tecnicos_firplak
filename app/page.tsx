import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { MODULOS } from "@/lib/modulos";
import { cerrarSesion } from "./acciones";
import { Marca } from "./componentes/marca";

export default function Inicio() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="enchape pt-seguro px-seguro sticky top-0 z-10 text-white">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 py-3 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Marca className="h-8 w-8 shrink-0" />
            <span className="expandida truncate text-lg font-bold tracking-tight">
              Técnicos Firplak
            </span>
          </div>
          <Suspense
            fallback={<span className="h-11" aria-hidden="true" />}
          >
            <SesionActual />
          </Suspense>
        </div>
      </header>

      <main className="px-seguro pb-seguro mx-auto w-full max-w-5xl flex-1 pt-8 lg:px-6 lg:pt-12">
        <h1 className="expandida text-3xl font-bold tracking-tight text-tinta sm:text-4xl">
          Herramientas
        </h1>
        <p className="mt-2 max-w-prose text-base leading-7 text-tinta-suave">
          Lo que necesita para su trabajo de instalación y servicio, en un solo
          lugar.
        </p>

        {MODULOS.length > 0 ? (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MODULOS.map((modulo) => (
              <li key={modulo.href}>
                <Link
                  href={modulo.href}
                  className="flex min-h-28 flex-col justify-between rounded-xl border border-veta bg-superficie p-5 transition-colors hover:border-agua focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-agua"
                >
                  <span className="text-lg font-semibold text-tinta">
                    {modulo.titulo}
                  </span>
                  <span className="mt-2 text-sm leading-6 text-tinta-suave">
                    {modulo.descripcion}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-8 rounded-xl border-2 border-dashed border-veta px-5 py-10 text-center sm:py-14">
            <p className="text-base font-semibold text-tinta">
              Todavía no hay herramientas habilitadas
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-tinta-suave">
              A medida que se habiliten módulos para el equipo técnico,
              aparecerán aquí.
            </p>
          </div>
        )}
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
      <p
        className="order-last basis-full truncate pb-1 text-sm text-white/80 sm:order-none sm:max-w-64 sm:basis-auto sm:pb-0"
        title={correo ?? undefined}
      >
        {correo ?? "Usuario sin correo"}
      </p>
      <form action={cerrarSesion}>
        <button
          type="submit"
          className="flex h-11 items-center justify-center rounded-lg border border-white/35 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Cerrar sesión
        </button>
      </form>
    </>
  );
}
