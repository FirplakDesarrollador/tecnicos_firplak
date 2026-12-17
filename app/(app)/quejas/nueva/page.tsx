import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { exigirModulo } from "@/lib/datos/sesion";
import { AvisoError, CargandoTarjetas } from "../../componentes/estados";
import { FormularioQueja } from "./formulario";

export const metadata: Metadata = { title: "Radicar queja | Técnicos Firplak" };

export default function NuevaQueja() {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link href="/quejas" className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50">
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Quejas
      </Link>
      <h1 className="texto-h1 mb-4 text-texto">Radicar queja</h1>
      <Suspense fallback={<CargandoTarjetas cantidad={2} />}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const sesion = await exigirModulo("quejas");
  if (sesion.estado !== "ok") return <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  return <FormularioQueja />;
}
