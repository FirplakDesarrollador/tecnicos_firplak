import Link from "next/link";
import { Suspense } from "react";
import { LogOut, Wrench } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MODULOS } from "@/lib/modulos";
import { cerrarSesion } from "./acciones";
import { Logo } from "./componentes/logo";
import { Pico } from "./componentes/pico";

export default function Inicio() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sobre-marca pt-seguro px-seguro sticky top-0 z-10 bg-marca text-sobre-marca">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 py-3 sm:px-2 lg:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Logo variante="wordmark" version="negativo" ancho={120} prioridad />
            <span aria-hidden="true" className="h-5 w-px bg-sobre-marca-suave/50" />
            <span className="truncate text-[0.9375rem] font-medium">Técnicos</span>
          </div>
          <Suspense fallback={<span className="h-11" aria-hidden="true" />}>
            <SesionActual />
          </Suspense>
        </div>
      </header>

      <main className="px-seguro pb-seguro mx-auto w-full max-w-6xl flex-1 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <h1 className="texto-h1 text-texto">Herramientas</h1>
        <p className="mt-3 max-w-[68ch] text-base leading-relaxed text-texto-suave">
          Lo que necesitas para tu trabajo de instalación y servicio, en un
          solo lugar.
        </p>

        {MODULOS.length > 0 ? (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULOS.map((modulo) => (
              <li key={modulo.href}>
                <Link
                  href={modulo.href}
                  className="flex min-h-28 flex-col justify-between rounded-md border border-borde bg-superficie p-5 shadow-sm transition-colors duration-[120ms] hover:bg-navy-50"
                >
                  <span className="text-lg font-medium text-texto">
                    {modulo.titulo}
                  </span>
                  <span className="mt-2 text-sm leading-relaxed text-texto-suave">
                    {modulo.descripcion}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <section className="relative isolate mt-8 overflow-hidden rounded-md border border-borde bg-superficie px-5 py-10 shadow-sm sm:px-8 sm:py-14">
            <Pico className="absolute -right-6 -bottom-10 -z-10 h-48 w-auto text-navy-700 opacity-[0.04] sm:h-64" />
            <Wrench
              size={24}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-sage-700"
            />
            <h2 className="mt-4 text-lg font-medium text-texto">
              Todavía no hay herramientas habilitadas
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-texto-suave">
              A medida que se habiliten módulos para el equipo técnico,
              aparecerán aquí.
            </p>
          </section>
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
        className="order-last basis-full truncate pb-1 text-[0.8125rem] font-medium text-sobre-marca-suave sm:order-none sm:max-w-64 sm:basis-auto sm:pb-0"
        title={correo ?? undefined}
      >
        {correo ?? "Usuario sin correo"}
      </p>
      <form action={cerrarSesion}>
        <button
          type="submit"
          className="flex h-11 items-center justify-center gap-2 rounded-sm border border-sobre-marca/35 px-4 text-sm font-medium text-sobre-marca transition-colors duration-[120ms] hover:bg-white/10"
        >
          <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
          Cerrar sesión
        </button>
      </form>
    </>
  );
}
