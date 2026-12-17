"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { CAMPO } from "@/app/componentes/estilos";
import { agruparModulos, filtrarModulos, MINIMO_PARA_BUSCADOR } from "@/lib/navegacion";
import type { IconoModulo } from "@/lib/permisos";
import { Pico } from "../../componentes/pico";
import { ICONOS_MODULO } from "./iconos-modulo";

export type TarjetaModulo = {
  id: string;
  ruta: string;
  titulo: string;
  descripcion: string;
  icono: IconoModulo;
  soloEscritorio?: boolean;
};

/** Módulos del inicio, agrupados por tema; con más de 8, un buscador. */
export function CuadriculaModulos({ modulos }: { modulos: TarjetaModulo[] }) {
  const id = useId();
  const [q, setQ] = useState("");
  const conBuscador = modulos.length >= MINIMO_PARA_BUSCADOR;
  const grupos = agruparModulos(filtrarModulos(modulos, q));

  return (
    <div className="mt-8">
      {conBuscador && (
        <div className="relative max-w-md" role="search">
          <label htmlFor={`${id}-q`} className="sr-only">
            Buscar módulo
          </label>
          <Search
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-suave"
          />
          <input
            id={`${id}-q`}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar módulo"
            className={`${CAMPO} pl-10`}
            autoComplete="off"
          />
        </div>
      )}
      {conBuscador && (
        <p className="sr-only" aria-live="polite">
          {q.trim() ? `${grupos.reduce((n, g) => n + g.modulos.length, 0)} módulos` : ""}
        </p>
      )}
      {grupos.length === 0 ? (
        <p className="mt-6 text-sm text-texto-suave">Ningún módulo coincide con “{q.trim()}”.</p>
      ) : (
        grupos.map((g) => (
          <section key={g.id} aria-labelledby={`${id}-${g.id}`} className="mt-8 first:mt-6">
            <h2 id={`${id}-${g.id}`} className="text-sm font-medium text-texto-suave">
              {g.titulo}
            </h2>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {g.modulos.map((modulo) => {
                const Icono = ICONOS_MODULO[modulo.icono];
                return (
                  <li key={modulo.id} className={modulo.soloEscritorio ? "hidden md:block" : undefined}>
                    <Link
                      href={modulo.ruta}
                      className="group relative isolate flex h-full min-h-36 flex-col overflow-hidden rounded-md border border-borde bg-superficie p-5 shadow-sm transition-colors duration-[120ms] hover:border-sage-300 hover:bg-navy-50/50"
                    >
                      <Pico className="absolute -right-4 -bottom-8 -z-10 h-32 w-auto text-navy-700 opacity-[0.04]" />
                      <span className="flex h-11 w-11 items-center justify-center rounded-sm bg-navy-700 text-white">
                        <Icono size={22} strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <span className="mt-4 flex items-center gap-2 text-lg font-medium text-texto-fuerte">
                        {modulo.titulo}
                        <ChevronRight
                          size={18}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="shrink-0 text-sage-500 transition-transform duration-[120ms] group-hover:translate-x-0.5"
                        />
                      </span>
                      <span className="mt-1 max-w-[52ch] text-sm leading-relaxed text-texto-suave">{modulo.descripcion}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
