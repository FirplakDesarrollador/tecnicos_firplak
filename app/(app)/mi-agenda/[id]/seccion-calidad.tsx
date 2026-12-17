"use client";

import { useId, useState, useTransition } from "react";
import { CircleAlert, LoaderCircle, Plus, X } from "lucide-react";
import { BOTON_SECUNDARIO, CAMPO, ETIQUETA, MENSAJE_ERROR } from "@/app/componentes/estilos";
import type { Defecto } from "@/lib/datos/agenda";
import { agregarDefectoLocal, quitarDefectoLocal } from "@/lib/offline/acciones-locales";

const PLANTAS = ["Marmol sintetico", "Muebles", "Fibra de vidrio"] as const;
const NOMBRE_PLANTA: Record<string, string> = {
  "Marmol sintetico": "Mármol sintético",
  Muebles: "Muebles",
  "Fibra de vidrio": "Fibra de vidrio",
};

/** Conceptos de calidad de una garantía (`Servicios_Defectos`). */
export function SeccionCalidad({
  visitaId,
  catalogo,
  seleccionados,
}: {
  visitaId: number;
  catalogo: Defecto[];
  seleccionados: number[];
}) {
  const id = useId();
  const [planta, setPlanta] = useState<string>(PLANTAS[0]);
  const [defectoId, setDefectoId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const opciones = catalogo.filter((d) => d.planta === planta && !seleccionados.includes(d.id));
  const nombre = (defId: number) => {
    const d = catalogo.find((x) => x.id === defId);
    return d ? `${NOMBRE_PLANTA[d.planta ?? ""] ?? d.planta ?? "Sin planta"}: ${d.defecto ?? "Sin nombre"}` : `Defecto ${defId}`;
  };

  function ejecutar(accion: () => Promise<{ ok: boolean; error?: string }>) {
    iniciar(async () => {
      setError(null);
      const r = await accion();
      if (!r.ok) setError(r.error ?? "No se pudo guardar.");
      else setDefectoId("");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-texto">
        Es una garantía: registra los defectos de calidad que encontraste.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-planta`} className={ETIQUETA}>
            Tipo de defecto (planta)
          </label>
          <select
            id={`${id}-planta`}
            value={planta}
            onChange={(e) => {
              setPlanta(e.target.value);
              setDefectoId("");
            }}
            className={CAMPO}
          >
            {PLANTAS.map((p) => (
              <option key={p} value={p}>
                {NOMBRE_PLANTA[p]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-defecto`} className={ETIQUETA}>
            Defecto
          </label>
          <select
            id={`${id}-defecto`}
            value={defectoId}
            onChange={(e) => setDefectoId(e.target.value)}
            className={CAMPO}
          >
            <option value="">Elige el defecto</option>
            {opciones.map((d) => (
              <option key={d.id} value={d.id}>
                {d.defecto ?? `Defecto ${d.id}`}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button
        type="button"
        className={`${BOTON_SECUNDARIO} w-full sm:w-auto sm:self-start`}
        disabled={!defectoId || pendiente}
        onClick={() => ejecutar(() => agregarDefectoLocal(visitaId, Number(defectoId)))}
      >
        {pendiente ? (
          <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
        ) : (
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
        )}
        Agregar defecto
      </button>

      {error && (
        <p role="alert" className={MENSAJE_ERROR}>
          <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <div>
        <p className="text-sm font-medium text-texto">
          {seleccionados.length === 0
            ? "Aún no registras defectos."
            : seleccionados.length === 1
              ? "1 defecto registrado"
              : `${seleccionados.length} defectos registrados`}
        </p>
        {seleccionados.length > 0 && (
          <ul className="mt-2 flex flex-col gap-2">
            {seleccionados.map((defId) => (
              <li key={defId} className="flex items-center gap-2 rounded-sm border border-borde bg-superficie-suave pl-3">
                <span className="min-w-0 flex-1 text-sm text-texto">{nombre(defId)}</span>
                <button
                  type="button"
                  onClick={() => ejecutar(() => quitarDefectoLocal(visitaId, defId))}
                  disabled={pendiente}
                  className="flex h-11 w-11 items-center justify-center rounded-sm text-texto-suave hover:text-danger"
                  aria-label={`Quitar ${nombre(defId)}`}
                >
                  <X size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
