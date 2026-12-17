import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirModulo } from "@/lib/datos/sesion";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";
import { ListaServicios, leerFiltros } from "./lista-servicios";

export const metadata: Metadata = { title: "Servicios abiertos | Técnicos Firplak" };

export default function ServiciosAbiertos({ searchParams }: PageProps<"/servicios">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Servicios abiertos</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/servicios">["searchParams"] }) {
  const sesion = await exigirModulo("servicios-abiertos");
  if (sesion.estado !== "ok") {
    return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  }
  return <ListaServicios usuario={sesion.usuario} filtros={leerFiltros(await searchParams)} abiertos ruta="/servicios" />;
}
