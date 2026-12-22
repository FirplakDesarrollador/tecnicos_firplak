import type { Metadata } from "next";
import { listarAgenda, listarDefectos, exigirSesionTecnico } from "@/lib/datos/agenda";
import { ahoraBogota, formatearFecha, inicioDelDia, leerFechaISO } from "@/lib/fechas";
import { puedeEliminarEventos } from "@/lib/tecnico/roles";
import { esGarantia } from "@/lib/visitas";
import { CargandoTarjetas, SinAcceso } from "../componentes/estados";
import { AgendaEnVivo } from "../componentes/agenda-en-vivo";
import { AvisoAgenda } from "./aviso-agenda";
import { Lock } from "lucide-react";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Mi agenda | Técnicos Firplak" };

/** Días que se listan desde el día elegido (como en FlutterFlow). */
const DIAS_LISTADOS = 7;

export default function MiAgenda({ searchParams }: PageProps<"/mi-agenda">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="texto-h1 text-texto">Mi agenda</h1>
          <p className="mt-2 text-sm text-texto-suave">
            Tus visitas abiertas y los espacios que bloqueaste.
          </p>
        </div>
        {/* Recarga completa: sin red el service worker sirve la página guardada. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/mi-agenda/nuevo-evento"
          className="inline-flex h-11 items-center gap-2 rounded-sm border border-borde-control px-4 text-sm font-medium text-texto transition-colors duration-[120ms] hover:bg-navy-50"
        >
          <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
          Bloquear espacio
        </a>
      </div>

      <Suspense
        fallback={
          <div className="mt-6">
            <div aria-hidden="true" className="h-16 animate-pulse rounded-md bg-superficie-suave" />
            <div className="mt-6">
              <CargandoTarjetas />
            </div>
          </div>
        }
      >
        <Agenda searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Agenda({ searchParams }: { searchParams: PageProps<"/mi-agenda">["searchParams"] }) {
  const sesion = await exigirSesionTecnico();
  if (sesion.estado !== "ok") {
    return (
      <div className="mt-6">
        <SinAcceso sesion={sesion} />
      </div>
    );
  }

  const { dia } = await searchParams;
  const ahora = ahoraBogota();
  const hoy = inicioDelDia(ahora);
  const elegido = leerFechaISO(typeof dia === "string" ? dia : null) ?? hoy;
  const resultado = await listarAgenda(sesion.tecnico.id);
  const visitas = resultado.error === null ? resultado.datos : [];
  const hayGarantia = visitas.some((v) => esGarantia(v.tipo_de_servicio));
  const catalogo = hayGarantia ? (await listarDefectos()).datos : null;
  const puedeEliminar = puedeEliminarEventos(sesion.tecnico.rol);

  return (
    <>
      <AvisoAgenda />
      <AgendaEnVivo
        tecnico={sesion.tecnico}
        visitasIniciales={visitas}
        diaInicial={elegido}
        hoy={hoy}
        ahoraInicial={ahora}
        puedeEliminar={puedeEliminar}
        catalogoInicial={catalogo}
        cargadoEn={resultado.error === null ? ahora : null}
        errorCarga={resultado.error !== null}
      />
      <p className="mt-8 text-sm text-texto-suave">
        Ves {DIAS_LISTADOS} días desde el {formatearFecha(elegido)}. Elige otro día en la semana para moverte.
      </p>
    </>
  );
}
