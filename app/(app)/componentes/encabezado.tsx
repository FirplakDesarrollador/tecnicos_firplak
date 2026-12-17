"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { moduloDeRuta } from "@/lib/permisos";
import { useCerrarSesionSegura } from "./proveedor-offline";

/** Nombre del módulo de la ruta actual, en el encabezado. */
export function TituloModulo() {
  const pathname = usePathname();
  const titulo = pathname === "/" ? "Inicio" : (moduloDeRuta(pathname)?.titulo ?? "Técnicos");
  return (
    <p className="min-w-0 truncate text-[0.9375rem] font-medium" title={titulo}>
      {titulo}
    </p>
  );
}

export function TituloModuloEstatico() {
  return <p className="min-w-0 truncate text-[0.9375rem] font-medium">Técnicos</p>;
}

const iniciales = (nombre: string) =>
  nombre
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

const textoRol = (rol: string | null) => (rol ? rol.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : null);

/** Menú del usuario: nombre, rol y cerrar sesión. Se cierra con Escape o al tocar fuera. */
export function MenuUsuario({ nombre, rol }: { nombre: string | null; rol: string | null }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const { ocupado, salir } = useCerrarSesionSegura();

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  return (
    <div ref={caja} className="relative shrink-0">
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-controls={`${id}-menu`}
        aria-label={nombre ? `Menú de ${nombre}` : "Menú del usuario"}
        onClick={() => setAbierto((a) => !a)}
        className="flex h-12 items-center gap-2 rounded-sm px-1.5 text-sobre-marca transition-colors duration-[120ms] hover:bg-white/10 sm:px-2"
      >
        <span
          aria-hidden="true"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-[0.8125rem] font-medium"
        >
          {iniciales(nombre ?? "")}
        </span>
        {nombre && <span className="hidden max-w-48 truncate text-[0.8125rem] font-medium lg:inline">{nombre}</span>}
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" className="hidden text-sobre-marca-suave sm:block" />
      </button>
      {abierto && (
        <div
          id={`${id}-menu`}
          className="absolute top-full right-0 z-40 mt-2 w-64 rounded-md border border-borde bg-superficie p-2 text-texto shadow-lg"
        >
          {nombre && (
            <div className="border-b border-borde px-3 pt-1 pb-3">
              <p className="truncate text-sm font-medium text-texto-fuerte" title={nombre}>
                {nombre}
              </p>
              {rol && <p className="mt-0.5 truncate text-xs text-texto-suave">{textoRol(rol)}</p>}
            </div>
          )}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => void salir()}
              disabled={ocupado}
              className="flex h-12 w-full items-center gap-3 rounded-sm px-3 text-sm font-medium text-texto hover:bg-navy-50 disabled:opacity-60"
            >
              <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
              {ocupado ? "Saliendo…" : "Cerrar sesión"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
