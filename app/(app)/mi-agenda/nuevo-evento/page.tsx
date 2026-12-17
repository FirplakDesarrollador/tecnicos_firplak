import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { exigirSesionTecnico } from "@/lib/datos/agenda";
import { aFechaISO, ahoraBogota } from "@/lib/fechas";
import { CargandoTarjetas, SinAcceso } from "../../componentes/estados";
import { FormularioEvento } from "./formulario-evento";

export const metadata: Metadata = { title: "Bloquear espacio | Técnicos Firplak" };

export default function NuevoEvento() {
  return (
    <main className="px-seguro mx-auto w-full max-w-2xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
        {/* Recarga completa: sin red el service worker sirve la agenda guardada. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/mi-agenda"
          className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50"
        >
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Mi agenda
        </a>
      <h1 className="texto-h1 text-texto">Bloquear espacio</h1>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-texto-suave">
        Crea un evento personal para que no te agenden visitas en ese horario. No se puede crear si se
        cruza con otra visita o evento de tu agenda.
      </p>
      <div className="mt-6 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-6">
        <Suspense fallback={<CargandoTarjetas cantidad={2} />}>
          <Contenido />
        </Suspense>
      </div>
    </main>
  );
}

async function Contenido() {
  const sesion = await exigirSesionTecnico();
  if (sesion.estado !== "ok") return <SinAcceso sesion={sesion} />;
  return <FormularioEvento hoy={aFechaISO(ahoraBogota())} />;
}
