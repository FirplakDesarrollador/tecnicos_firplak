"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House } from "lucide-react";
import type { IconoModulo } from "@/lib/permisos";
import { ICONOS_MODULO } from "./iconos-modulo";

/** Un módulo del rol, en forma serializable para pasarlo desde el servidor. */
export type Destino = { href: string; texto: string; icono: IconoModulo | "inicio" };

const INICIO: Destino = { href: "/", texto: "Inicio", icono: "inicio" };

function iconoDe(d: Destino) {
  return d.icono === "inicio" ? House : ICONOS_MODULO[d.icono];
}

function activo(pathname: string | null, href: string) {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Enlaces del encabezado en pantallas anchas. */
export function NavegacionSuperior({ destinos }: { destinos: Destino[] }) {
  return <EnlacesSuperiores pathname={usePathname()} destinos={destinos} />;
}

/** Versión sin ruta activa, mientras se resuelve la URL (Cache Components). */
export function NavegacionSuperiorEstatica() {
  return <EnlacesSuperiores pathname={null} destinos={[]} />;
}

function EnlacesSuperiores({ pathname, destinos }: { pathname: string | null; destinos: Destino[] }) {
  return (
    <nav aria-label="Secciones" className="hidden lg:block">
      <ul className="flex items-center gap-1">
        {[INICIO, ...destinos].map(({ href, texto }) => {
          const actual = activo(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={actual ? "page" : undefined}
                className={`flex h-11 items-center rounded-sm px-3 text-sm font-medium transition-colors duration-[120ms] ${
                  actual
                    ? "bg-white/12 text-sobre-marca"
                    : "text-sobre-marca-suave hover:bg-white/8 hover:text-sobre-marca"
                }`}
              >
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Barra inferior en el celular, al alcance del pulgar. */
export function NavegacionInferior({ destinos }: { destinos: Destino[] }) {
  return <BarraInferior pathname={usePathname()} destinos={destinos} />;
}

export function NavegacionInferiorEstatica() {
  return <BarraInferior pathname={null} destinos={[]} />;
}

function BarraInferior({ pathname, destinos }: { pathname: string | null; destinos: Destino[] }) {
  const todos = [INICIO, ...destinos];
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-superficie pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul
        className="mx-auto grid max-w-md"
        style={{ gridTemplateColumns: `repeat(${todos.length}, minmax(0, 1fr))` }}
      >
        {todos.map((destino) => {
          const { href, texto } = destino;
          const Icono = iconoDe(destino);
          const actual = activo(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={actual ? "page" : undefined}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors duration-[120ms] ${
                  actual ? "text-navy-700" : "text-texto-suave hover:text-texto"
                }`}
              >
                {actual && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-[3px] w-10 rounded-b-sm bg-navy-700"
                  />
                )}
                <Icono size={22} strokeWidth={actual ? 2 : 1.75} aria-hidden="true" />
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
