"use client";

import { useId, useState, useTransition } from "react";
import { CircleAlert, LoaderCircle, Lock } from "lucide-react";
import {
  BOTON_PRIMARIO,
  CAMPO,
  ETIQUETA,
  MENSAJE_ERROR,
} from "@/app/componentes/estilos";
import { validarNombreEvento } from "@/lib/validaciones";
import { DIAS_SEMANA, HORAS_EVENTO, MINUTOS_EVENTO } from "@/lib/visitas";
import { crearEventoLocal } from "@/lib/offline/acciones-locales";

const dos = (n: number) => String(n).padStart(2, "0");

export function FormularioEvento({ hoy }: { hoy: string }) {
  const id = useId();
  const [nombre, setNombre] = useState("");
  const [recurrente, setRecurrente] = useState(false);
  const [fechaInicio, setFechaInicio] = useState(hoy);
  const [fechaFin, setFechaFin] = useState("");
  const [horaInicio, setHoraInicio] = useState("5:0");
  const [horaFin, setHoraFin] = useState("6:0");
  const [dias, setDias] = useState<string[]>([]);
  const [errorNombre, setErrorNombre] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cruces, setCruces] = useState<string[]>([]);
  const [pendiente, iniciar] = useTransition();

  const franjas = HORAS_EVENTO.flatMap((h) => MINUTOS_EVENTO.map((m) => ({ valor: `${h}:${m}`, texto: `${dos(h)}:${dos(m)}` })));

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const problema = validarNombreEvento(nombre);
    setErrorNombre(problema);
    if (problema) return;
    const [hi, mi] = horaInicio.split(":").map(Number);
    const [hf, mf] = horaFin.split(":").map(Number);
    iniciar(async () => {
      setError(null);
      setCruces([]);
      const r = await crearEventoLocal({
        nombre,
        recurrente,
        fechaInicio,
        fechaFin: recurrente ? fechaFin : null,
        horaInicio: hi,
        minutoInicio: mi,
        horaFin: hf,
        minutoFin: mf,
        dias,
      });
      if (!r.ok) {
        setError(r.error);
        setCruces(r.cruces ?? []);
        return;
      }
      // Recarga completa para abrir la agenda guardada aunque no haya red.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/mi-agenda?dia=${fechaInicio}`);
    });
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-nombre`} className={ETIQUETA}>
          Nombre del evento
        </label>
        <input
          id={`${id}-nombre`}
          className={CAMPO}
          value={nombre}
          maxLength={30}
          placeholder="Por ejemplo: clases de inglés"
          onChange={(e) => {
            setNombre(e.target.value);
            if (errorNombre) setErrorNombre(validarNombreEvento(e.target.value));
          }}
          aria-invalid={errorNombre ? true : undefined}
          aria-describedby={errorNombre ? `${id}-nombre-error` : undefined}
        />
        {errorNombre && (
          <p id={`${id}-nombre-error`} className="text-sm font-medium text-danger">
            {errorNombre}
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={`${ETIQUETA} mb-2`}>Tipo de evento</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { valor: false, texto: "Una sola vez" },
            { valor: true, texto: "Se repite" },
          ].map((o) => (
            <label
              key={o.texto}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border px-4 text-[0.9375rem] transition-colors duration-[120ms] ${
                recurrente === o.valor ? "border-navy-700 bg-navy-50 font-medium text-texto-fuerte" : "border-borde-control text-texto hover:bg-navy-50/60"
              }`}
            >
              <input
                type="radio"
                name="tipo"
                checked={recurrente === o.valor}
                onChange={() => setRecurrente(o.valor)}
                className="h-5 w-5 accent-navy-700"
              />
              {o.texto}
            </label>
          ))}
        </div>
      </fieldset>

      <div className={`grid gap-4 ${recurrente ? "sm:grid-cols-2" : ""}`}>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-fecha1`} className={ETIQUETA}>
            {recurrente ? "Desde" : "Fecha"}
          </label>
          <input id={`${id}-fecha1`} type="date" className={CAMPO} value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} required />
        </div>
        {recurrente && (
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-fecha2`} className={ETIQUETA}>
              Hasta
            </label>
            <input id={`${id}-fecha2`} type="date" className={CAMPO} value={fechaFin} min={fechaInicio} onChange={(e) => setFechaFin(e.target.value)} required />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-hi`} className={ETIQUETA}>
            Hora de inicio
          </label>
          <select id={`${id}-hi`} className={CAMPO} value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)}>
            {franjas.map((f) => (
              <option key={f.valor} value={f.valor}>
                {f.texto}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-hf`} className={ETIQUETA}>
            Hora de fin
          </label>
          <select id={`${id}-hf`} className={CAMPO} value={horaFin} onChange={(e) => setHoraFin(e.target.value)}>
            {franjas.map((f) => (
              <option key={f.valor} value={f.valor}>
                {f.texto}
              </option>
            ))}
          </select>
        </div>
      </div>

      {recurrente && (
        <fieldset className="flex flex-col gap-2">
          <legend className={`${ETIQUETA} mb-2`}>Días en que se repite</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {DIAS_SEMANA.map((d) => {
              const marcado = dias.includes(d.valor);
              return (
                <label
                  key={d.valor}
                  className={`flex h-12 cursor-pointer items-center justify-center rounded-sm border text-sm font-medium transition-colors duration-[120ms] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco ${
                    marcado ? "border-navy-700 bg-navy-700 text-white" : "border-borde-control text-texto hover:bg-navy-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={marcado}
                    onChange={() =>
                      setDias((l) => (marcado ? l.filter((x) => x !== d.valor) : [...l, d.valor]))
                    }
                  />
                  <span aria-hidden="true">{d.nombre.slice(0, 3)}</span>
                  <span className="sr-only">{d.nombre}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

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

      <button type="submit" className={`${BOTON_PRIMARIO} w-full sm:w-auto sm:self-start`} disabled={pendiente}>
        {pendiente ? (
          <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
        ) : (
          <Lock size={18} strokeWidth={1.75} aria-hidden="true" />
        )}
        {pendiente ? "Creando…" : "Bloquear espacio"}
      </button>
    </form>
  );
}
