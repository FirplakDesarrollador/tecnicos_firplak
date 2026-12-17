"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { cerrarSesion } from "@/app/acciones";
import {
  contarPendientes,
  limpiarDatosLocales,
  mantenimientoLocal,
  prepararSesion,
  registrarRefresco,
  sincronizarAhora,
} from "@/lib/offline/acciones-locales";
import { IndicadorSincronizacion } from "./indicador-sincronizacion";

/** Arranca la copia local, escucha la red y muestra el estado de sincronización. */
export function ProveedorOffline({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    registrarRefresco(() => router.refresh());
    const alCambiar = () => {
      if (navigator.onLine) void sincronizarAhora();
      else void mantenimientoLocal();
    };
    window.addEventListener("online", alCambiar);
    window.addEventListener("offline", alCambiar);
    void (async () => {
      await prepararSesion();
      await mantenimientoLocal();
      if (navigator.onLine) await sincronizarAhora();
    })();
    return () => {
      window.removeEventListener("online", alCambiar);
      window.removeEventListener("offline", alCambiar);
    };
  }, [router]);

  return (
    <>
      <IndicadorSincronizacion />
      {children}
    </>
  );
}

/** Cierra sesión subiendo antes lo pendiente y borrando la copia local de este dispositivo. */
export function useCerrarSesionSegura() {
  const [ocupado, setOcupado] = useState(false);

  async function salir() {
    if (ocupado) return;
    setOcupado(true);
    try {
      if (navigator.onLine) await sincronizarAhora();
      const pendientes = await contarPendientes();
      if (pendientes > 0) {
        const sigue = window.confirm(
          pendientes === 1
            ? "Tienes 1 cambio sin subir. Si cierras sesión se borrará de este dispositivo. ¿Quieres salir?"
            : `Tienes ${pendientes} cambios sin subir. Si cierras sesión se borrarán de este dispositivo. ¿Quieres salir?`,
        );
        if (!sigue) {
          setOcupado(false);
          return;
        }
      }
      await limpiarDatosLocales();
      await cerrarSesion();
    } catch {
      setOcupado(false);
    }
  }

  return { ocupado, salir };
}

export function BotonCerrarSesion() {
  const { ocupado, salir } = useCerrarSesionSegura();

  return (
    <button
      type="button"
      onClick={() => void salir()}
      disabled={ocupado}
      aria-label="Cerrar sesión"
      className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-sm border border-sobre-marca/35 px-3 text-sm font-medium text-sobre-marca transition-colors duration-[120ms] hover:bg-white/10 disabled:opacity-60"
    >
      <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
      <span className="hidden sm:inline">{ocupado ? "Saliendo…" : "Cerrar sesión"}</span>
    </button>
  );
}
