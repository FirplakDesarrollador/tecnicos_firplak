import type { Metadata } from "next";
import { Marca } from "../componentes/marca";

export const metadata: Metadata = {
  title: "Sin conexión | Técnicos Firplak",
};

export default function SinConexion() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="enchape pt-seguro px-seguro flex h-40 items-end pb-6">
        <Marca className="h-10 w-10" />
      </div>
      <main className="px-seguro pb-seguro mx-auto flex w-full max-w-md flex-1 flex-col gap-4 pt-10">
        <h1 className="expandida text-3xl font-bold tracking-tight text-tinta">
          No hay conexión
        </h1>
        <p className="text-base leading-7 text-tinta-suave">
          Técnicos Firplak necesita internet para mostrar su información.
          Revise los datos móviles o el wifi e intente de nuevo.
        </p>
        {/* Recarga completa a propósito: así el navegador vuelve a pedir la
            página a la red en vez de navegar del lado del cliente. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/"
          className="mt-4 flex h-13 items-center justify-center rounded-xl bg-agua px-6 text-base font-semibold text-sobre-agua transition-colors hover:bg-agua-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-agua"
        >
          Intentar de nuevo
        </a>
      </main>
    </div>
  );
}
