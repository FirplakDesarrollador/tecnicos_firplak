"use client";

import { useId, useState, useTransition } from "react";
import { ArrowRight, CalendarClock, CircleAlert, LoaderCircle, MessageSquareText, X } from "lucide-react";
import {
  AREA_TEXTO,
  BOTON_PRIMARIO,
  BOTON_SECUNDARIO,
  CAMPO,
  ETIQUETA,
  MENSAJE_ERROR,
} from "@/app/componentes/estilos";
import { aFechaISO, aMarca, ahoraBogota, formatearDia, formatearHora } from "@/lib/fechas";
import { reprogramarVisitaLocal } from "@/lib/offline/acciones-locales";
import {
  HORAS_EVENTO,
  MAXIMO_OBSERVACION_REPROGRAMACION,
  MINIMO_OBSERVACION_REPROGRAMACION,
  MINUTOS_EVENTO,
  MOTIVOS_REPROGRAMACION,
  interpretarReprogramacion,
  type Visita,
} from "@/lib/visitas";
import { DialogoConfirmar } from "../../componentes/dialogo-confirmar";

const dos = (n: number) => String(n).padStart(2, "0");
const FRANJAS = HORAS_EVENTO.flatMap((h) => MINUTOS_EVENTO.map((m) => ({ valor: `${h}:${m}`, texto: `${dos(h)}:${dos(m)}` })));

function franja(texto: string | null): string {
  const marca = aMarca(texto);
  if (marca === null) return "5:0";
  const d = new Date(marca);
  return `${d.getUTCHours()}:${d.getUTCMinutes() >= 30 ? 30 : 0}`;
}

function rango(inicio: number | null, fin: number | null): string {
  if (inicio === null) return "Sin fecha";
  const dia = formatearDia(inicio);
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} · ${formatearHora(inicio)}${fin !== null ? ` a ${formatearHora(fin)}` : ""}`;
}

/**
 * "Cancelar visita" de la app vieja: si el cliente no puede atender, el técnico
 * pone el motivo y reprograma con el cliente. Disponible mientras la visita no
 * se haya iniciado.
 */
export function ReprogramarVisita({ visita }: { visita: Visita }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [observacion, setObservacion] = useState("");
  const [fecha, setFecha] = useState(() => {
    const m = aMarca(visita.fecha_hora_inicio);
    return m !== null ? aFechaISO(m) : aFechaISO(ahoraBogota());
  });
  const [horaInicio, setHoraInicio] = useState(() => franja(visita.fecha_hora_inicio));
  const [horaFin, setHoraFin] = useState(() => franja(visita.fecha_hora_fin));
  const [error, setError] = useState<string | null>(null);
  const [cruces, setCruces] = useState<string[]>([]);
  const [confirmar, setConfirmar] = useState(false);
  const [pendiente, iniciar] = useTransition();

  const hoy = aFechaISO(ahoraBogota());
  const [hi, mi] = horaInicio.split(":").map(Number);
  const [hf, mf] = horaFin.split(":").map(Number);
  const entrada = { motivo, observacion, fecha, horaInicio: hi, minutoInicio: mi, horaFin: hf, minutoFin: mf };
  const actual = rango(aMarca(visita.fecha_hora_inicio), aMarca(visita.fecha_hora_fin));
  const previa = interpretarReprogramacion(entrada, visita, ahoraBogota());
  const nueva = previa.ok ? rango(previa.inicio, previa.fin) : null;
  const caracteres = observacion.trim().length;

  function revisar(e: React.FormEvent) {
    e.preventDefault();
    setCruces([]);
    const r = interpretarReprogramacion(entrada, visita, ahoraBogota());
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError(null);
    setConfirmar(true);
  }

  function enviar() {
    iniciar(async () => {
      const r = await reprogramarVisitaLocal({ visitaId: visita.id, ...entrada });
      if (!r.ok) {
        setConfirmar(false);
        setError(r.error);
        setCruces(r.cruces ?? []);
        return;
      }
      try {
        sessionStorage.setItem("fpk_aviso_agenda", `${r.mensaje} Nueva fecha: ${nueva ?? fecha}.`);
      } catch {
        // Sin sessionStorage solo se pierde el aviso.
      }
      // Recarga completa: abre la agenda guardada en el día nuevo aunque no haya red.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/mi-agenda?dia=${fecha}`);
    });
  }

  if (!abierto) {
    return (
      <div className="flex flex-col gap-4">
        <p className="flex items-start gap-2 text-sm leading-relaxed text-texto">
          <CalendarClock size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
          ¿El cliente no puede atenderte en esta fecha? Cancela esta visita con el motivo y agéndala en la fecha que acuerdes con él.
        </p>
        <button type="button" className={`${BOTON_SECUNDARIO} w-full border-navy-700/40 text-navy-700 sm:w-auto sm:self-start`} onClick={() => setAbierto(true)}>
          <CalendarClock size={18} strokeWidth={1.75} aria-hidden="true" />
          Reprogramar visita
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={revisar} noValidate className="flex flex-col gap-6">
      <div className="flex items-center gap-3 rounded-md border border-sage-300 bg-sage-50 px-4 py-3">
        <CalendarClock size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-700" />
        <div className="min-w-0 text-sm">
          <p className="text-texto-suave">Fecha actual</p>
          <p className="font-medium text-texto-fuerte">{actual}</p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={`${ETIQUETA} mb-2`}>Motivo</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {MOTIVOS_REPROGRAMACION.map((m) => (
            <label
              key={m}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border px-4 py-2 text-[0.9375rem] transition-colors duration-[120ms] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco ${
                motivo === m ? "border-navy-700 bg-navy-50 font-medium text-texto-fuerte" : "border-borde-control text-texto hover:bg-navy-50/60"
              }`}
            >
              <input type="radio" name={`${id}-motivo`} checked={motivo === m} onChange={() => setMotivo(m)} className="h-5 w-5 shrink-0 accent-navy-700" />
              {m}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-obs`} className={`${ETIQUETA} flex items-center gap-2`}>
          <MessageSquareText size={16} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
          Observación
        </label>
        <textarea
          id={`${id}-obs`}
          className={`${AREA_TEXTO} min-h-28`}
          value={observacion}
          maxLength={MAXIMO_OBSERVACION_REPROGRAMACION}
          placeholder="Por ejemplo: el cliente llamó, viaja esa semana y pidió adelantar la instalación."
          onChange={(e) => setObservacion(e.target.value)}
        />
        <p className="text-xs text-texto-suave">
          {caracteres < MINIMO_OBSERVACION_REPROGRAMACION
            ? `Mínimo ${MINIMO_OBSERVACION_REPROGRAMACION} caracteres (${caracteres}/${MINIMO_OBSERVACION_REPROGRAMACION}).`
            : `${caracteres}/${MAXIMO_OBSERVACION_REPROGRAMACION}`}
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-fecha`} className={ETIQUETA}>
            Nueva fecha acordada con el cliente
          </label>
          <input id={`${id}-fecha`} type="date" className={CAMPO} value={fecha} min={hoy} onChange={(e) => setFecha(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-hi`} className={ETIQUETA}>
              Desde
            </label>
            <select id={`${id}-hi`} className={CAMPO} value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)}>
              {FRANJAS.map((f) => (
                <option key={f.valor} value={f.valor}>
                  {f.texto}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-hf`} className={ETIQUETA}>
              Hasta
            </label>
            <select id={`${id}-hf`} className={CAMPO} value={horaFin} onChange={(e) => setHoraFin(e.target.value)}>
              {FRANJAS.map((f) => (
                <option key={f.valor} value={f.valor}>
                  {f.texto}
                </option>
              ))}
            </select>
          </div>
        </div>
        {nueva && (
          <div className="flex items-center gap-3 rounded-md border border-navy-700/25 bg-navy-50 px-4 py-3 text-sm">
            <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-navy-700" />
            <div className="min-w-0">
              <p className="text-texto-suave">Nueva fecha</p>
              <p className="font-medium text-texto-fuerte">{nueva}</p>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className={`${MENSAJE_ERROR} flex-col`}>
          <p className="flex items-start gap-3">
            <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
            {error}
          </p>
          {cruces.length > 0 && (
            <ul className="ml-8 list-disc font-normal">
              {cruces.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" className={`${BOTON_PRIMARIO} w-full sm:w-auto`} disabled={pendiente}>
          {pendiente ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <CalendarClock size={18} strokeWidth={1.75} aria-hidden="true" />}
          Reprogramar visita
        </button>
        <button
          type="button"
          className={`${BOTON_SECUNDARIO} w-full sm:w-auto`}
          disabled={pendiente}
          onClick={() => {
            setAbierto(false);
            setError(null);
            setCruces([]);
          }}
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
          Cancelar
        </button>
      </div>

      <DialogoConfirmar
        abierto={confirmar}
        titulo="¿Reprogramar la visita?"
        mensaje={`La visita del ${actual.charAt(0).toLowerCase()}${actual.slice(1)} queda cancelada con el motivo "${motivo}" y se agenda una nueva para el ${(nueva ?? "").charAt(0).toLowerCase()}${(nueva ?? "").slice(1)}.`}
        textoConfirmar="Sí, reprogramar"
        ocupado={pendiente}
        alCancelar={() => setConfirmar(false)}
        alConfirmar={enviar}
      />
    </form>
  );
}
