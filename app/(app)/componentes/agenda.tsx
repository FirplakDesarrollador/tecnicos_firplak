"use client";

import Link from "next/link";
import { CalendarOff, ChevronLeft, ChevronRight } from "lucide-react";
import {
  aFechaISO,
  formatearDia,
  formatearDiaCorto,
  lunesDeLaSemana,
  sumarDias,
} from "@/lib/fechas";
import { eventosDelDia, otraVisitaEnCurso, pasoVisita, type Visita } from "@/lib/visitas";
import { TarjetaEventoPersonal, TarjetaVisita } from "./tarjeta-visita";

export function SelectorSemana({
  elegido,
  hoy,
  visitas,
  ruta = "/mi-agenda?",
  alElegir,
}: {
  elegido: number;
  hoy: number;
  visitas: Visita[];
  /** Ruta con la consulta ya abierta, p. ej. `/agenda-tecnicos?tecnico=4&`. */
  ruta?: string;
  /** Si se pasa, el cambio de día no pide la página al servidor. */
  alElegir?: (dia: number) => void;
}) {
  const lunes = lunesDeLaSemana(elegido);
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const enlace = (d: number) => `${ruta}dia=${aFechaISO(d)}`;
  const mes = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "long", year: "numeric" }).format(
    elegido,
  );

  return (
    <nav aria-label="Semana" className="mt-6 rounded-md border border-borde bg-superficie p-2 shadow-sm">
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        {alElegir ? (
          <button
            type="button"
            onClick={() => alElegir(sumarDias(lunes, -7))}
            className="flex h-11 w-11 items-center justify-center rounded-sm text-sage-700 hover:bg-navy-50"
            aria-label="Semana anterior"
          >
            <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : (
          <Link
            href={enlace(sumarDias(lunes, -7))}
            className="flex h-11 w-11 items-center justify-center rounded-sm text-sage-700 hover:bg-navy-50"
            aria-label="Semana anterior"
          >
            <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}
        <p className="text-sm font-medium text-texto first-letter:uppercase">{mes}</p>
        <div className="flex items-center">
          {elegido !== hoy &&
            (alElegir ? (
              <button
                type="button"
                onClick={() => alElegir(hoy)}
                className="flex h-11 items-center rounded-sm px-3 text-sm font-medium text-texto hover:bg-navy-50"
              >
                Hoy
              </button>
            ) : (
              <Link
                href={enlace(hoy)}
                className="flex h-11 items-center rounded-sm px-3 text-sm font-medium text-texto hover:bg-navy-50"
              >
                Hoy
              </Link>
            ))}
          {alElegir ? (
            <button
              type="button"
              onClick={() => alElegir(sumarDias(lunes, 7))}
              className="flex h-11 w-11 items-center justify-center rounded-sm text-sage-700 hover:bg-navy-50"
              aria-label="Semana siguiente"
            >
              <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : (
            <Link
              href={enlace(sumarDias(lunes, 7))}
              className="flex h-11 w-11 items-center justify-center rounded-sm text-sage-700 hover:bg-navy-50"
              aria-label="Semana siguiente"
            >
              <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {semana.map((d) => {
          const actual = d === elegido;
          const cantidad = eventosDelDia(visitas, d).length;
          return (
            <li key={d}>
              {alElegir ? (
                <button
                  type="button"
                  onClick={() => alElegir(d)}
                  aria-current={actual ? "date" : undefined}
                  aria-label={`${formatearDia(d)}, ${cantidad === 1 ? "1 evento" : `${cantidad} eventos`}`}
                  className={`flex h-16 w-full flex-col items-center justify-center gap-0.5 rounded-sm transition-colors duration-[120ms] ${
                    actual ? "bg-navy-700 text-white" : "text-texto hover:bg-navy-50"
                  }`}
                >
                  <DiaBoton actual={actual} hoy={hoy} dia={d} cantidad={cantidad} />
                </button>
              ) : (
                <Link
                  href={enlace(d)}
                  aria-current={actual ? "date" : undefined}
                  aria-label={`${formatearDia(d)}, ${cantidad === 1 ? "1 evento" : `${cantidad} eventos`}`}
                  className={`flex h-16 flex-col items-center justify-center gap-0.5 rounded-sm transition-colors duration-[120ms] ${
                    actual ? "bg-navy-700 text-white" : "text-texto hover:bg-navy-50"
                  }`}
                >
                  <DiaBoton actual={actual} hoy={hoy} dia={d} cantidad={cantidad} />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function DiaBoton({
  actual,
  hoy,
  dia,
  cantidad,
}: {
  actual: boolean;
  hoy: number;
  dia: number;
  cantidad: number;
}) {
  return (
    <>
      <span className={`text-xs ${actual ? "text-white/80" : "text-texto-suave"}`}>{formatearDiaCorto(dia)}</span>
      <span
        className={`text-base font-semibold tabular-nums ${
          dia === hoy && !actual ? "underline decoration-sage-500 decoration-2 underline-offset-4" : ""
        }`}
      >
        {new Date(dia).getUTCDate()}
      </span>
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          cantidad === 0 ? "bg-transparent" : actual ? "bg-sage-300" : "bg-sage-500"
        }`}
      />
    </>
  );
}

export function DiaAgenda({
  dia,
  hoy,
  ahora,
  visitas,
  puedeEliminar,
}: {
  dia: number;
  hoy: number;
  ahora: number;
  visitas: Visita[];
  puedeEliminar: boolean;
}) {
  const eventos = eventosDelDia(visitas, dia);
  const titulo = dia === hoy ? `Hoy, ${formatearDia(dia)}` : formatearDia(dia);
  const id = `dia-${aFechaISO(dia)}`;

  return (
    <section aria-labelledby={id}>
      <div className="flex items-baseline justify-between gap-3 border-b border-borde pb-2">
        <h2 id={id} className="text-base font-medium text-texto-fuerte first-letter:uppercase">
          {titulo}
        </h2>
        <p className="text-sm text-texto-suave tabular-nums">
          {eventos.length === 1 ? "1 evento" : `${eventos.length} eventos`}
        </p>
      </div>
      {eventos.length === 0 ? (
        <p className="flex items-center gap-2 py-4 text-sm text-texto-suave">
          <CalendarOff size={16} strokeWidth={1.75} aria-hidden="true" />
          Sin eventos este día.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {eventos.map((v) => (
            <li key={`${v.id}-${dia}`}>
              {v.personal ? (
                <TarjetaEventoPersonal visita={v} puedeEliminar={puedeEliminar} dia={aFechaISO(dia)} />
              ) : (
                <TarjetaVisita
                  visita={v}
                  href={`/mi-agenda/${v.id}`}
                  paso={pasoVisita(v, { ahora, otraEnCurso: otraVisitaEnCurso(visitas, v.id) })}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
