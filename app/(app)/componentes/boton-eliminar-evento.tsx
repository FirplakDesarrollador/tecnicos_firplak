"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from "@/app/componentes/estilos";
import { formatearDia, leerFechaISO } from "@/lib/fechas";
import { eliminarEventoLocal } from "@/lib/offline/acciones-locales";
import { DialogoConfirmar } from "./dialogo-confirmar";

export function BotonEliminarEvento({
  visitaId,
  nombre,
  recurrente = false,
  dia = null,
}: {
  visitaId: number;
  nombre: string;
  /** Evento que se repite: se ofrece desbloquear solo el día o toda la serie. */
  recurrente?: boolean;
  /** Día "2026-12-29" en el que se muestra la tarjeta. */
  dia?: string | null;
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const soloDia = recurrente && !!dia;

  const eliminar = (soloEsteDia: boolean) =>
    iniciar(async () => {
      const r = await eliminarEventoLocal(visitaId, soloEsteDia ? { fecha: dia, soloEsteDia: true } : {});
      setAbierto(false);
      if (!r.ok) setError(r.error);
    });

  const marcaDia = dia ? leerFechaISO(dia) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setAbierto(true);
        }}
        className="flex h-11 w-11 items-center justify-center rounded-sm text-danger transition-colors duration-[120ms] hover:bg-danger/10"
        aria-label={soloDia ? "Desbloquear el evento " + nombre : "Eliminar el evento " + nombre}
      >
        <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {error && (
        <p role="alert" className="basis-full text-sm font-medium text-danger">
          {error}
        </p>
      )}
      {soloDia ? (
        <DialogoSerie
          abierto={abierto}
          nombre={nombre}
          diaTexto={marcaDia !== null ? formatearDia(marcaDia) : dia ?? ""}
          ocupado={pendiente}
          alCancelar={() => setAbierto(false)}
          alElegir={eliminar}
        />
      ) : (
        <DialogoConfirmar
          abierto={abierto}
          titulo="¿Eliminar este evento?"
          mensaje={'"' + nombre + '" se quitará de tu agenda y ese espacio quedará libre.'}
          textoConfirmar="Eliminar evento"
          peligro
          ocupado={pendiente}
          alCancelar={() => setAbierto(false)}
          alConfirmar={() => eliminar(false)}
        />
      )}
    </>
  );
}

/** Evento recurrente: por defecto se desbloquea solo el día elegido. */
function DialogoSerie({
  abierto,
  nombre,
  diaTexto,
  ocupado,
  alCancelar,
  alElegir,
}: {
  abierto: boolean;
  nombre: string;
  diaTexto: string;
  ocupado: boolean;
  alCancelar: () => void;
  alElegir: (soloEsteDia: boolean) => void;
}) {
  const ref = (nodo: HTMLDialogElement | null) => {
    if (!nodo) return;
    if (abierto && !nodo.open) nodo.showModal();
    if (!abierto && nodo.open) nodo.close();
  };
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!ocupado) alCancelar();
      }}
      aria-labelledby="dialogo-serie-titulo"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-md border border-borde bg-superficie p-0 text-texto shadow-lg backdrop:bg-navy-900/40"
    >
      <div className="p-5">
        <h2 id="dialogo-serie-titulo" className="text-lg font-medium text-texto-fuerte">
          ¿Desbloquear este evento?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-texto-suave">
          {'"' + nombre + '" se repite varios días. Puedes desbloquear solo el ' + diaTexto +
            ' (los demás días siguen bloqueados) o quitar toda la serie.'}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            className={BOTON_PRIMARIO + " bg-danger hover:bg-danger/90"}
            onClick={() => alElegir(true)}
            disabled={ocupado}
          >
            {ocupado ? "Guardando…" : "Desbloquear solo este día"}
          </button>
          <button
            type="button"
            className={BOTON_SECUNDARIO + " text-danger"}
            onClick={() => alElegir(false)}
            disabled={ocupado}
          >
            Desbloquear toda la serie
          </button>
          <button type="button" className={BOTON_SECUNDARIO} onClick={alCancelar} disabled={ocupado}>
            Cancelar
          </button>
        </div>
      </div>
    </dialog>
  );
}
