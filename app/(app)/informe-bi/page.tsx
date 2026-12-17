import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { exigirModulo } from "@/lib/datos/sesion";
import { urlInformeBiValida } from "@/lib/informe-bi";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";

export const metadata: Metadata = { title: "Informe BI | Técnicos Firplak" };

export default function InformeBi() {
  return (
    <main className="px-seguro mx-auto flex w-full max-w-7xl flex-1 flex-col pt-6 pb-6 sm:px-6 lg:pt-8">
      <h1 className="texto-h1 text-texto">Informe BI</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas cantidad={1} /></div>}>
        <Tablero />
      </Suspense>
    </main>
  );
}

async function Tablero() {
  await connection();
  const sesion = await exigirModulo("bi");
  if (sesion.estado !== "ok") return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  const url = urlInformeBiValida(process.env.INFORME_BI_URL);
  if (!url)
    return (
      <div className="mt-6">
        <AvisoError titulo="El informe no está configurado" detalle="Falta la dirección del tablero de Power BI en la configuración del servidor (INFORME_BI_URL)." />
      </div>
    );
  return (
    <div className="mt-4 flex-1 overflow-hidden rounded-md border border-borde bg-superficie shadow-sm">
      <iframe
        src={url}
        title="Tablero de indicadores de servicio en Power BI"
        className="h-[80dvh] w-full"
        allowFullScreen
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-popups allow-downloads"
      />
    </div>
  );
}
