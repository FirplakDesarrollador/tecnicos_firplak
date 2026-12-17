import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { History, Search } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA } from "@/app/componentes/estilos";
import { exigirSesionTecnico, listarHistorial, tecnicosVisibles } from "@/lib/datos/agenda";
import { aFechaISO, ahoraBogota, formatearFecha, leerFechaISO } from "@/lib/fechas";
import { filtrarHistorial, otraVisitaEnCurso, pasoVisita, type Visita } from "@/lib/visitas";
import { AvisoError, CargandoTarjetas, SinAcceso } from "../componentes/estados";
import { TarjetaVisita } from "../componentes/tarjeta-visita";
import { GuardarHistorial } from "./guardar-historial";

export const metadata: Metadata = { title: "Historial | Técnicos Firplak" };

type Filtros = { estado: "pendientes" | "terminados"; fecha: string; q: string; t: number | null };

function leerFiltros(sp: Record<string, string | string[] | undefined>): Filtros {
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  return {
    estado: uno(sp.estado) === "terminados" ? "terminados" : "pendientes",
    fecha: leerFechaISO(uno(sp.fecha)) !== null ? uno(sp.fecha) : "",
    q: uno(sp.q).slice(0, 60),
    t: /^\d+$/.test(uno(sp.t)) ? Number(uno(sp.t)) : null,
  };
}

export default function Historial({ searchParams }: PageProps<"/historial">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Historial de servicios</h1>
      <p className="mt-2 text-sm text-texto-suave">
        Tus servicios agendados. Busca por consecutivo o ciudad.
      </p>
      <Suspense
        fallback={
          <div className="mt-6 flex flex-col gap-6">
            <div aria-hidden="true" className="h-40 animate-pulse rounded-md bg-superficie-suave" />
            <CargandoTarjetas />
          </div>
        }
      >
        <Resultados searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Resultados({ searchParams }: { searchParams: PageProps<"/historial">["searchParams"] }) {
  const filtros = leerFiltros(await searchParams);
  const sesion = await exigirSesionTecnico("historial");
  if (sesion.estado !== "ok") {
    return (
      <div className="mt-6">
        <SinAcceso sesion={sesion} />
      </div>
    );
  }

  const opciones = await tecnicosVisibles(sesion.tecnico);
  const tecnicos = opciones.datos ?? [];
  const elegido =
    tecnicos.find((x) => x.id === filtros.t) ?? tecnicos.find((x) => x.id === sesion.tecnico.id) ?? null;
  const resultado = elegido
    ? await listarHistorial(elegido.id, filtros.estado === "pendientes")
    : opciones.error !== null
      ? ({ datos: null, error: opciones.error } as const)
      : { datos: [] as Visita[], error: null };
  const fecha = leerFechaISO(filtros.fecha);
  const lista =
    resultado.error === null ? filtrarHistorial(resultado.datos, { busqueda: filtros.q, fecha }) : [];
  const ahora = ahoraBogota();
  const hayFiltros = filtros.q !== "" || filtros.fecha !== "";

  return (
    <>
      <form
        method="get"
        action="/historial"
        role="search"
        className="mt-6 grid gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:grid-cols-2 sm:p-5"
      >
        {tecnicos.length > 1 && (
          <div className="flex flex-col gap-2 sm:col-span-2">
            <label htmlFor="h-tecnico" className={ETIQUETA}>
              Técnico
            </label>
            <select id="h-tecnico" name="t" defaultValue={elegido?.id ?? ""} className={CAMPO}>
              {!elegido && <option value="">Elige un técnico</option>}
              {tecnicos.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <label htmlFor="h-estado" className={ETIQUETA}>
            Estado del servicio
          </label>
          <select id="h-estado" name="estado" defaultValue={filtros.estado} className={CAMPO}>
            <option value="pendientes">Pendientes</option>
            <option value="terminados">Terminados</option>
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="h-fecha" className={ETIQUETA}>
            Fecha del servicio
          </label>
          <input
            id="h-fecha"
            name="fecha"
            type="date"
            defaultValue={filtros.fecha}
            max={aFechaISO(ahora)}
            className={CAMPO}
          />
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label htmlFor="h-q" className={ETIQUETA}>
            Buscar
          </label>
          <input
            id="h-q"
            name="q"
            type="search"
            defaultValue={filtros.q}
            placeholder="Consecutivo o ciudad"
            enterKeyHint="search"
            className={CAMPO}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" className={`${BOTON_PRIMARIO} flex-1 sm:flex-none`}>
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            Buscar
          </button>
          {hayFiltros && (
            <Link
              href={`/historial?estado=${filtros.estado}${elegido ? `&t=${elegido.id}` : ""}`}
              className="inline-flex h-12 items-center rounded-sm px-4 text-sm font-medium text-texto hover:bg-navy-50"
            >
              Limpiar filtros
            </Link>
          )}
        </div>
      </form>

      {resultado.error === null && elegido && (
        <GuardarHistorial tecnico={sesion.tecnico} visitas={resultado.datos} cargadoEn={ahoraBogota()} />
      )}
      {resultado.error !== null ? (
        <div className="mt-6">
          <AvisoError titulo="No pudimos cargar tu historial" detalle="Revisa tu conexión e intenta de nuevo." />
        </div>
      ) : (
        <section aria-labelledby="h-resultados" className="mt-6">
          <h2 id="h-resultados" className="text-sm font-medium text-texto" aria-live="polite">
            {lista.length === 1 ? "1 servicio" : `${lista.length} servicios`}
            {filtros.estado === "pendientes" ? " pendientes" : " terminados"}
            {fecha !== null && ` el ${formatearFecha(fecha)}`}
          </h2>
          {lista.length === 0 ? (
            <div className="mt-3 rounded-md border border-dashed border-borde px-5 py-8 text-center">
              <History size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
              <p className="mt-3 text-sm text-texto-suave">
                {!elegido
                  ? "Elige un técnico y pulsa Buscar para ver su historial."
                  : hayFiltros
                  ? "Ningún servicio coincide con la búsqueda. Prueba con otro texto o quita la fecha."
                  : filtros.estado === "pendientes"
                    ? "No tienes servicios pendientes."
                    : "Aún no tienes servicios terminados."}
              </p>
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {lista.map((v) => (
                <li key={v.id}>
                  <TarjetaVisita
                    visita={v}
                    href={`/historial/${v.id}`}
                    mostrarFecha
                    paso={pasoVisita(v, {
                      ahora,
                      otraEnCurso: otraVisitaEnCurso(resultado.datos, v.id),
                    })}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
