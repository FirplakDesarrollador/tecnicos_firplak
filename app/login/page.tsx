import type { Metadata } from "next";
import { Suspense } from "react";
import { rutaSegura } from "@/lib/redireccion";
import { FormularioIngreso } from "./formulario-ingreso";

export const metadata: Metadata = {
  title: "Iniciar sesión | Técnicos Firplak",
};

export default function PaginaLogin({ searchParams }: PageProps<"/login">) {
  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-6 py-16 font-sans dark:bg-black">
      <main className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-sm font-medium uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
          Firplak
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Técnicos Firplak
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Ingrese con su correo y contraseña.
        </p>
        <Suspense fallback={<FormularioIngreso siguiente="/" />}>
          <FormularioConDestino searchParams={searchParams} />
        </Suspense>
        <p className="mt-6 text-xs text-zinc-500 dark:text-zinc-400">
          ¿No tiene cuenta o olvidó su contraseña? Comuníquese con el
          administrador de la aplicación.
        </p>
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
