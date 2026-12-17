"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { eliminarEventoLocal } from "@/lib/offline/acciones-locales";
import { DialogoConfirmar } from "./dialogo-confirmar";

export function BotonEliminarEvento({ visitaId, nombre }: { visitaId: number; nombre: string }) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setAbierto(true);
        }}
        className="flex h-11 w-11 items-center justify-center rounded-sm text-danger transition-colors duration-[120ms] hover:bg-danger/10"
        aria-label={`Eliminar el evento ${nombre}`}
      >
        <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {error && (
        <p role="alert" className="basis-full text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <DialogoConfirmar
        abierto={abierto}
        titulo="¿Eliminar este evento?"
        mensaje={`"${nombre}" se quitará de tu agenda y ese espacio quedará libre.`}
        textoConfirmar="Eliminar evento"
        peligro
        ocupado={pendiente}
        alCancelar={() => setAbierto(false)}
        alConfirmar={() =>
          iniciar(async () => {
            const r = await eliminarEventoLocal(visitaId);
            setAbierto(false);
            if (!r.ok) setError(r.error);
          })
        }
      />
    </>
  );
}
