import type { Metadata } from "next";
import { Suspense } from "react";
import { rutaSegura } from "@/lib/redireccion";
import { Logo } from "../componentes/logo";
import { Pico } from "../componentes/pico";
import { FormularioIngreso } from "./formulario-ingreso";

export const metadata: Metadata = {
  title: "Iniciar sesión | Técnicos Firplak",
};

export default function PaginaLogin({ searchParams }: PageProps<"/login">) {
  return (
    <div className="flex flex-1 flex-col lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(30rem,1fr)]">
      {/* Bloque de marca: banda compacta en el celular, panel en escritorio. */}
      <section className="sobre-marca pt-seguro px-seguro relative isolate overflow-hidden bg-marca pb-4 text-sobre-marca lg:flex lg:flex-col lg:justify-between lg:px-16 lg:py-14">
        {/* Pico de marca de agua: sale por el borde y nunca toca el logo ni el texto. */}
        <Pico className="absolute -right-6 -bottom-8 -z-10 h-32 w-auto text-white opacity-[0.05] lg:top-[-12%] lg:right-[-16%] lg:bottom-auto lg:h-[68%] lg:opacity-[0.04]" />

        <div className="flex items-center gap-4 pt-2 lg:hidden">
          <Logo variante="wordmark" version="negativo" ancho={128} prioridad />
          <span aria-hidden="true" className="h-5 w-px bg-sobre-marca-suave/50" />
          <span className="text-[0.9375rem] font-medium text-sobre-marca">
            Técnicos
          </span>
        </div>

        <div className="hidden lg:block">
          <Logo variante="eslogan" version="negativo" ancho={216} prioridad />
        </div>

        <div className="hidden max-w-md lg:block">
          <p className="text-xl font-medium text-sobre-marca">Técnicos</p>
          <p className="mt-2 text-base leading-relaxed text-sobre-marca-suave">
            La herramienta del equipo de instalación y servicio técnico de
            Firplak, en obra y en casa del cliente.
          </p>
        </div>
      </section>

      {/* Formulario sobre superficie blanca. */}
      <main className="px-seguro pb-seguro flex flex-1 flex-col bg-fondo pt-8 sm:pt-12 lg:items-center lg:justify-center lg:px-12 lg:py-16">
        <div className="mx-auto w-full max-w-[25rem]">
          <h1 className="texto-h1 text-texto">Inicia sesión</h1>
          <p className="mt-3 text-base leading-relaxed text-texto-suave">
            Usa el correo y la contraseña que te asignó Firplak.
          </p>
          <Suspense fallback={<FormularioIngreso siguiente="/" />}>
            <FormularioConDestino searchParams={searchParams} />
          </Suspense>
          <p className="mt-8 border-t border-borde pt-5 text-[0.8125rem] leading-relaxed font-medium text-texto-suave">
            ¿No tienes cuenta u olvidaste tu contraseña? Pide ayuda al
            administrador de la aplicación.
          </p>
        </div>
      </main>
    </div>
  );
}

async function FormularioConDestino({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { next } = await searchParams;
  return (
    <FormularioIngreso
      siguiente={rutaSegura(typeof next === "string" ? next : null)}
    />
  );
}
