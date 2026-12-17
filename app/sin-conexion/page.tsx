import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { Logo } from "../componentes/logo";
import { Pico } from "../componentes/pico";

export const metadata: Metadata = {
  title: "Sin conexión | Técnicos Firplak",
};

export default function SinConexion() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="sobre-marca pt-seguro px-seguro relative isolate overflow-hidden bg-marca pb-4 text-sobre-marca">
        <Pico className="absolute -right-6 -bottom-8 -z-10 h-32 w-auto text-white opacity-[0.05]" />
        <div className="mx-auto flex w-full max-w-md items-center gap-4 pt-2">
          <Logo variante="wordmark" version="negativo" ancho={128} />
          <span aria-hidden="true" className="h-5 w-px bg-sobre-marca-suave/50" />
          <span className="text-[0.9375rem] font-medium">Técnicos</span>
        </div>
      </div>
      <main className="px-seguro pb-seguro mx-auto flex w-full max-w-md flex-1 flex-col pt-10">
        <WifiOff size={24} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
        <h1 className="texto-h1 mt-4 text-texto">No hay conexión</h1>
        <p className="mt-3 text-base leading-relaxed text-texto-suave">
          Técnicos Firplak guarda en este dispositivo lo que ya habías abierto, para que puedas
          seguir la visita sin señal. Si es la primera vez que entras, necesitas internet para
          iniciar sesión.
        </p>
        {/* Recarga completa a propósito: así el navegador vuelve a pedir la
            página a la red en vez de navegar del lado del cliente. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/"
          className="mt-8 flex h-12 items-center justify-center rounded-sm bg-navy-700 px-4 text-[0.9375rem] font-medium text-white transition-colors duration-[120ms] hover:bg-navy-900"
        >
          Reintentar
        </a>
      </main>
    </div>
  );
}
