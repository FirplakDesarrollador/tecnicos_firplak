"use client";

import { useEffect, useState } from "react";
import { CircleCheck, X } from "lucide-react";
import { MENSAJE_EXITO } from "@/app/componentes/estilos";

/** Aviso de una sola vez que deja otra pantalla (por ejemplo, al reprogramar una visita). */
export function AvisoAgenda() {
  const [texto, setTexto] = useState<string | null>(null);
  useEffect(() => {
    try {
      const guardado = sessionStorage.getItem("fpk_aviso_agenda");
      if (guardado) {
        sessionStorage.removeItem("fpk_aviso_agenda");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setTexto(guardado);
      }
    } catch {
      // Sin sessionStorage no hay aviso.
    }
  }, []);
  if (!texto) return null;
  return (
    <div role="status" className={`${MENSAJE_EXITO} mb-4`}>
      <CircleCheck size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
      <p className="min-w-0 flex-1">{texto}</p>
      <button type="button" onClick={() => setTexto(null)} aria-label="Cerrar aviso" className="-m-1 rounded-sm p-1 hover:bg-success/10">
        <X size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
