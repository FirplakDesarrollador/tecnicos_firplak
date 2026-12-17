"use client";

import { useEffect, useRef } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from "@/app/componentes/estilos";

/** Diálogo modal nativo para confirmar una acción que escribe en la base. */
export function DialogoConfirmar({
  abierto,
  titulo,
  mensaje,
  textoConfirmar,
  peligro = false,
  ocupado = false,
  alConfirmar,
  alCancelar,
}: {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  peligro?: boolean;
  ocupado?: boolean;
  alConfirmar: () => void;
  alCancelar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!ocupado) alCancelar();
      }}
      aria-labelledby="dialogo-titulo"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-md border border-borde bg-superficie p-0 text-texto shadow-lg backdrop:bg-navy-900/40"
    >
      <div className="p-5">
        <h2 id="dialogo-titulo" className="text-lg font-medium text-texto-fuerte">
          {titulo}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-texto-suave">{mensaje}</p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" className={BOTON_SECUNDARIO} onClick={alCancelar} disabled={ocupado}>
            Cancelar
          </button>
          <button
            type="button"
            className={`${BOTON_PRIMARIO} ${peligro ? "bg-danger hover:bg-danger/90" : ""}`}
            onClick={alConfirmar}
            disabled={ocupado}
          >
            {ocupado ? "Guardando…" : textoConfirmar}
          </button>
        </div>
      </div>
    </dialog>
  );
}
