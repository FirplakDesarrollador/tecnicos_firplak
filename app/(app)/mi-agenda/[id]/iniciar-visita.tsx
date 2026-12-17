"use client";

import { useState, useTransition } from "react";
import { CircleAlert, Play } from "lucide-react";
import { BOTON_PRIMARIO, MENSAJE_ERROR } from "@/app/componentes/estilos";
import { DialogoConfirmar } from "../../componentes/dialogo-confirmar";
import { iniciarVisitaLocal } from "@/lib/offline/acciones-locales";

export function IniciarVisita({ visitaId }: { visitaId: number }) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-texto">
        Cuando estés en el sitio con el cliente, inicia el servicio. Se guarda la hora de llegada.
      </p>
      {error && (
        <p role="alert" className={MENSAJE_ERROR}>
          <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
      <button type="button" className={`${BOTON_PRIMARIO} w-full sm:w-auto`} onClick={() => setAbierto(true)}>
        <Play size={18} strokeWidth={1.75} aria-hidden="true" />
        Iniciar servicio
      </button>
      <DialogoConfirmar
        abierto={abierto}
        titulo="¿Iniciar el servicio?"
        mensaje="Esto indica que ya estás en el sitio con el cliente."
        textoConfirmar="Iniciar servicio"
        ocupado={pendiente}
        alCancelar={() => setAbierto(false)}
        alConfirmar={() =>
          iniciar(async () => {
            setError(null);
            const r = await iniciarVisitaLocal(visitaId);
            setAbierto(false);
            if (!r.ok) setError(r.error);
          })
        }
      />
    </div>
  );
}
