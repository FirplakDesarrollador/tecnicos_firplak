import type { Metadata } from "next";
import { Suspense } from "react";
import { rutaSegura } from "@/lib/redireccion";
import { PanelEnchape } from "../componentes/panel-enchape";
import { FormularioIngreso } from "./formulario-ingreso";

export const metadata: Metadata = {
  title: "Iniciar sesión | Técnicos Firplak",
};

export default function PaginaLogin({ searchParams }: PageProps<"/login">) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <PanelEnchape />
      <main className="px-seguro pb-seguro relative -mt-6 flex flex-1 flex-col rounded-t-[1.75rem] bg-fondo pt-9 lg:mt-0 lg:items-center lg:justify-center lg:rounded-none lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <h2 className="expandida text-2xl font-bold tracking-tight text-tinta">
            Iniciar sesión
          </h2>
          <p className="mt-2 text-base leading-6 text-tinta-suave">
            Use el correo y la contraseña que le asignó Firplak.
          </p>
          <Suspense fallback={<FormularioIngreso siguiente="/" />}>
            <FormularioConDestino searchParams={searchParams} />
          </Suspense>
          <p className="mt-8 border-t border-veta pt-5 text-sm leading-6 text-tinta-suave">
            ¿No tiene cuenta u olvidó su contraseña? Pídale ayuda al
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
