"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronDown, FileX, LoaderCircle, RefreshCw, Trash2, Wifi, WifiOff } from "lucide-react";
import { leerEstadoSync, suscribirSync } from "@/lib/offline/estado";
import {
  descartarCambioLocal,
  listarFallidos,
  quitarArchivoFallidoLocal,
  sincronizarAhora,
} from "@/lib/offline/acciones-locales";
import type { ItemCola } from "@/lib/offline/tipos";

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
      {estado.fase === "error" && <CambiosConError />}
    </div>
  );
}

/**
 * Cambios que no se pudieron subir. Antes uno solo (por ejemplo un video que
 * quedó vacío) detenía toda la cola; ahora se puede quitar el archivo o
 * descartar ese cambio, y los demás siguen subiendo.
 */
function CambiosConError() {
  const [abierto, setAbierto] = useState(false);
  const [items, setItems] = useState<ItemCola[]>([]);
  const [ocupado, setOcupado] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    const cargar = () => void listarFallidos().then((l) => vivo && setItems(l));
    cargar();
    const dejar = suscribirSync(cargar);
    return () => {
      vivo = false;
      dejar();
    };
  }, []);

  if (items.length === 0) return null;

  async function hacer(id: string, accion: () => Promise<void>) {
    setOcupado(id);
    try {
      await accion();
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="px-seguro mx-auto w-full max-w-6xl pb-2 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        className="inline-flex h-9 items-center gap-1.5 rounded-sm px-1 text-sm font-medium underline-offset-2 hover:underline"
      >
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" className={abierto ? "rotate-180" : ""} />
        {items.length === 1 ? "Ver el cambio que no se pudo subir" : `Ver los ${items.length} cambios que no se pudieron subir`}
      </button>
      {abierto && (
        <ul className="mt-2 flex flex-col gap-2">
          {items.map((item) => {
            const archivo =
              item.operacion.tipo === "guardar_comentario" && item.archivoFallido
                ? item.operacion.archivos.find((a) => a.id === item.archivoFallido)
                : undefined;
            return (
              <li key={item.id} className="rounded-md border border-danger/25 bg-superficie p-3 text-texto shadow-sm">
                <p className="text-sm font-medium text-texto-fuerte">{describirCambio(item)}</p>
                <p className="mt-1 text-sm leading-relaxed text-danger break-words">{item.ultimoError}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {archivo && (
                    <button
                      type="button"
                      disabled={ocupado !== null}
                      onClick={() => void hacer(item.id, () => quitarArchivoFallidoLocal(item.id))}
                      className="inline-flex h-10 items-center gap-1.5 rounded-sm bg-navy-700 px-3 text-sm font-medium text-white hover:bg-navy-900 disabled:opacity-60"
                    >
                      <FileX size={16} strokeWidth={1.75} aria-hidden="true" />
                      Quitar el archivo y enviar el resto
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={ocupado !== null}
                    onClick={() => void hacer(item.id, () => sincronizarAhora())}
                    className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-borde-control bg-superficie px-3 text-sm font-medium text-texto hover:bg-navy-50 disabled:opacity-60"
                  >
                    <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
                    Reintentar
                  </button>
                  <button
                    type="button"
                    disabled={ocupado !== null}
                    onClick={() => {
                      if (window.confirm("¿Descartar este cambio? Lo que escribiste en él no se enviará.")) {
                        void hacer(item.id, () => descartarCambioLocal(item.id));
                      }
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-danger/40 bg-superficie px-3 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-60"
                  >
                    <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                    Descartar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function describirCambio(item: ItemCola): string {
  const op = item.operacion;
  switch (op.tipo) {
    case "guardar_comentario":
      return `${op.tipoComentario === "diagnostico_servicio" ? "Diagnóstico" : "Trabajo realizado"}${op.consecutivo ? ` del servicio ${op.consecutivo}` : ""}`;
    case "iniciar_visita":
      return "Inicio de una visita";
    case "finalizar_visita":
      return op.idLocalNueva ? "Cierre de una visita y próxima visita" : "Cierre de una visita";
    case "agregar_defecto":
    case "quitar_defecto":
      return "Concepto de calidad";
    case "crear_evento":
      return `Evento "${op.nombre}"`;
    case "eliminar_evento":
      return "Eliminación de un evento";
    case "reprogramar_visita":
      return "Reprogramación de una visita";
    default:
      return "Cambio pendiente";
  }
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
