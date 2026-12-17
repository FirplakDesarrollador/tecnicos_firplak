import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { listarAgenda, obtenerSesionTecnico } from "@/lib/datos/agenda";
import {
  aFechaISO,
  ahoraBogota,
  formatearFecha,
  inicioDelDia,
  leerFechaISO,
  sumarDias,
} from "@/lib/fechas";
import { puedeEliminarEventos } from "@/lib/tecnico/roles";
import { AvisoError, CargandoTarjetas, SinAcceso } from "../componentes/estados";
import { DiaAgenda, SelectorSemana } from "../componentes/agenda";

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
        <Link
          href="/mi-agenda/nuevo-evento"
          className="inline-flex h-11 items-center gap-2 rounded-sm border border-borde-control px-4 text-sm font-medium text-texto transition-colors duration-[120ms] hover:bg-navy-50"
        >
          <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
          Bloquear espacio
        </Link>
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
  const sesion = await obtenerSesionTecnico();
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
  if (resultado.error !== null) {
    return (
      <div className="mt-6">
        <AvisoError
          titulo="No pudimos cargar tu agenda"
          detalle="Revisa tu conexión e intenta de nuevo."
        >
          <Link
            href={`/mi-agenda?dia=${aFechaISO(elegido)}`}
            className="mt-3 inline-flex h-11 items-center text-sm font-medium text-texto underline underline-offset-4"
          >
            Reintentar
          </Link>
        </AvisoError>
      </div>
    );
  }

  const visitas = resultado.datos;
  const puedeEliminar = puedeEliminarEventos(sesion.tecnico.rol);
  const dias = Array.from({ length: DIAS_LISTADOS }, (_, i) => sumarDias(elegido, i));

  return (
    <>
      <SelectorSemana elegido={elegido} hoy={hoy} visitas={visitas} />
      <div className="mt-6 flex flex-col gap-8">
        {dias.map((d) => (
          <DiaAgenda
            key={d}
            dia={d}
            hoy={hoy}
            ahora={ahora}
            visitas={visitas}
            puedeEliminar={puedeEliminar}
          />
        ))}
      </div>
      <p className="mt-8 text-sm text-texto-suave">
        Ves {DIAS_LISTADOS} días desde el {formatearFecha(elegido)}. Elige otro día en la semana
        para moverte.
      </p>
    </>
  );
}
