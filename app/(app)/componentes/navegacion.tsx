"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, History, House, type LucideIcon } from "lucide-react";

type Destino = { href: string; texto: string; Icono: LucideIcon };

const DESTINOS: Destino[] = [
  { href: "/", texto: "Inicio", Icono: House },
  { href: "/mi-agenda", texto: "Mi agenda", Icono: CalendarDays },
  { href: "/historial", texto: "Historial", Icono: History },
];

function activo(pathname: string | null, href: string) {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Enlaces del encabezado en pantallas anchas. */
export function NavegacionSuperior() {
  return <EnlacesSuperiores pathname={usePathname()} />;
}

/** Versión sin ruta activa, mientras se resuelve la URL (Cache Components). */
export function NavegacionSuperiorEstatica() {
  return <EnlacesSuperiores pathname={null} />;
}

function EnlacesSuperiores({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Secciones" className="hidden lg:block">
      <ul className="flex items-center gap-1">
        {DESTINOS.map(({ href, texto }) => {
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
export function NavegacionInferior() {
  return <BarraInferior pathname={usePathname()} />;
}

export function NavegacionInferiorEstatica() {
  return <BarraInferior pathname={null} />;
}

function BarraInferior({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-superficie pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {DESTINOS.map(({ href, texto, Icono }) => {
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
