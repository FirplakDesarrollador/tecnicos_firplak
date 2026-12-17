"use client";

import { useSyncExternalStore } from "react";
import { LoaderCircle, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { leerEstadoSync, suscribirSync } from "@/lib/offline/estado";
import { sincronizarAhora } from "@/lib/offline/acciones-locales";

export function IndicadorSincronizacion() {
  const estado = useSyncExternalStore(suscribirSync, leerEstadoSync, leerEstadoSync);
  const texto = describir(estado.fase, estado.pendientes, estado.error);
  const clase =
    estado.fase === "error"
      ? "border-danger/30 bg-danger/5 text-danger"
      : estado.fase === "sin_conexion"
        ? "border-sage-300 bg-sage-50 text-sage-700"
        : estado.fase === "sincronizando" || estado.fase === "pendiente"
          ? "border-borde bg-navy-50 text-texto"
          : "border-borde bg-superficie text-texto-suave";

  return (
    <div className={`border-b ${clase}`}>
      <div className="px-seguro mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 py-2 sm:px-6 lg:px-8">
        {estado.fase === "sincronizando" ? (
          <LoaderCircle size={16} className="shrink-0 animate-spin" aria-hidden="true" />
        ) : estado.enLinea ? (
          <Wifi size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
        ) : (
          <WifiOff size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
        )}
        <p className="min-w-0 flex-1 text-sm" aria-live="polite">
          {texto}
        </p>
        <button
          type="button"
          onClick={() => void sincronizarAhora()}
          className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-borde-control bg-superficie px-3 text-sm font-medium text-texto hover:bg-navy-50"
        >
          <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
          Sincronizar ahora
        </button>
      </div>
    </div>
  );
}

function describir(fase: ReturnType<typeof leerEstadoSync>["fase"], pendientes: number, error: string | null): string {
  const cola =
    pendientes === 0 ? "" : pendientes === 1 ? " · 1 cambio pendiente" : ` · ${pendientes} cambios pendientes`;
  if (fase === "sin_conexion") {
    return pendientes === 0
      ? "Sin conexión. Puedes seguir con lo que ya está en este dispositivo."
      : `Sin conexión${cola}. Se subirá cuando vuelva la señal.`;
  }
  if (fase === "sincronizando") return `Sincronizando${cola}…`;
  if (fase === "error") return error ? `No se pudo sincronizar. ${error}` : `No se pudo sincronizar${cola}.`;
  if (fase === "pendiente") return `En línea${cola}.`;
  return "En línea. Sincronizado.";
}
