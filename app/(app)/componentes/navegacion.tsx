"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { House, LayoutGrid, PanelLeftClose, PanelLeftOpen, X, type LucideIcon } from "lucide-react";
import { leerUsos, necesitaMas, principalesInferiores, type GrupoCon } from "@/lib/navegacion";
import type { IconoModulo } from "@/lib/permisos";
import { ICONOS_MODULO } from "./iconos-modulo";

/** Un módulo del rol, en forma serializable para pasarlo desde el servidor. */
export type Destino = {
  id: string;
  href: string;
  titulo: string;
  corto: string;
  icono: IconoModulo;
  soloEscritorio?: boolean;
};
export type GrupoDestinos = GrupoCon<Destino>;

const CLAVE_USOS = "tecnicos-firplak:usos-modulos";
const CLAVE_PLEGADO = "tecnicos-firplak:menu-plegado";
const CONSULTA_ESCRITORIO = "(min-width: 1024px)";

function activo(pathname: string | null, href: string) {
  if (pathname === null) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Lee una clave de localStorage como estado externo (null en el servidor). */
function useAlmacen(clave: string): string | null {
  return useSyncExternalStore(
    (avisar) => {
      const oir = (e: Event) => {
        if (!(e instanceof StorageEvent) || e.key === clave) avisar();
      };
      window.addEventListener("storage", oir);
      window.addEventListener(`almacen:${clave}`, oir);
      return () => {
        window.removeEventListener("storage", oir);
        window.removeEventListener(`almacen:${clave}`, oir);
      };
    },
    () => {
      try {
        return window.localStorage.getItem(clave);
      } catch {
        return null;
      }
    },
    () => null,
  );
}

function guardar(clave: string, valor: string, avisar: boolean) {
  try {
    window.localStorage.setItem(clave, valor);
    if (avisar) window.dispatchEvent(new Event(`almacen:${clave}`));
  } catch {
    // Sin almacenamiento (modo privado): la navegación sigue con el orden del menú.
  }
}

function useEsEscritorio(): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(CONSULTA_ESCRITORIO);
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => window.matchMedia(CONSULTA_ESCRITORIO).matches,
    () => true,
  );
}

/**
 * Cuenta las visitas a cada módulo en este dispositivo para elegir los de la
 * barra inferior. No avisa del cambio: el orden se actualiza en la próxima
 * carga, para que la barra no se mueva bajo el dedo.
 */
function useRegistrarUso(pathname: string | null, destinos: Destino[]) {
  const ids = destinos.map((d) => `${d.id}:${d.href}`).join("|");
  useEffect(() => {
    const d = ids
      .split("|")
      .map((x) => x.split(":"))
      .find(([, href]) => href && activo(pathname, href));
    if (!d) return;
    let usos: Record<string, number>;
    try {
      usos = leerUsos(window.localStorage.getItem(CLAVE_USOS));
    } catch {
      return;
    }
    usos[d[0]] = (usos[d[0]] ?? 0) + 1;
    guardar(CLAVE_USOS, JSON.stringify(usos), false);
  }, [pathname, ids]);
}

/* ───────────── Menú lateral (tablet y escritorio, desde 768 px) ───────────── */

/**
 * Menú lateral fijo, agrupado por tema y plegable a solo íconos. Sin
 * preferencia guardada, en tablet arranca plegado y en escritorio abierto.
 */
export function MenuLateral({ grupos }: { grupos: GrupoDestinos[] }) {
  return <Lateral pathname={usePathname()} grupos={grupos} />;
}

export function MenuLateralEstatico() {
  return <Lateral pathname={null} grupos={[]} />;
}

function Lateral({ pathname, grupos }: { pathname: string | null; grupos: GrupoDestinos[] }) {
  const id = useId();
  const preferencia = useAlmacen(CLAVE_PLEGADO);
  const esEscritorio = useEsEscritorio();
  const modo: "auto" | "plegado" | "abierto" =
    preferencia === "1" ? "plegado" : preferencia === "0" ? "abierto" : "auto";
  const plegado = modo === "plegado" || (modo === "auto" && !esEscritorio);
  // Con "auto" deciden las clases (sin salto al cargar): plegado en tablet, abierto en escritorio.
  const ancho = modo === "plegado" ? "w-[4.5rem]" : modo === "abierto" ? "w-72" : "w-[4.5rem] lg:w-72";
  // Plegado se oculta el texto; el enlace conserva su nombre con aria-label y title.
  const texto = modo === "plegado" ? "hidden" : modo === "abierto" ? "block" : "hidden lg:block";
  const raya = modo === "plegado" ? "" : modo === "abierto" ? "hidden" : "lg:hidden";
  const accion = plegado ? "Expandir menú" : "Plegar menú";

  return (
    <aside
      className={`sticky top-[calc(4rem+env(safe-area-inset-top))] hidden h-[calc(100dvh-4rem-env(safe-area-inset-top))] shrink-0 flex-col border-r border-borde bg-superficie transition-[width] duration-[160ms] md:flex ${ancho}`}
    >
      <nav id={`${id}-menu`} aria-label="Módulos" className="flex-1 overflow-x-hidden overflow-y-auto px-3 py-4 [scrollbar-width:thin]">
        <EnlaceLateral href="/" titulo="Inicio" Icono={House} actual={activo(pathname, "/")} claseTexto={texto} />
        {grupos.map((g) => (
          <section key={g.id} aria-labelledby={`${id}-${g.id}`} className="mt-5">
            <h2 id={`${id}-${g.id}`} className={`mb-1.5 truncate px-3 text-xs font-medium text-texto-suave ${texto}`}>
              {g.titulo}
            </h2>
            {/* Plegado, una raya separa los grupos en lugar del título. */}
            <span aria-hidden="true" className={`mx-3 mb-2 block h-px bg-borde ${raya}`} />
            <ul className="flex flex-col gap-1">
              {g.modulos.map((d) => (
                <li key={d.id}>
                  <EnlaceLateral
                    href={d.href}
                    titulo={d.titulo}
                    Icono={ICONOS_MODULO[d.icono]}
                    actual={activo(pathname, d.href)}
                    claseTexto={texto}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <div className="border-t border-borde p-3">
        <button
          type="button"
          aria-controls={`${id}-menu`}
          aria-expanded={!plegado}
          onClick={() => guardar(CLAVE_PLEGADO, plegado ? "0" : "1", true)}
          className="flex h-12 w-full items-center gap-3 rounded-sm px-3 text-sm font-medium text-texto-suave transition-colors duration-[120ms] hover:bg-navy-50 hover:text-texto"
          title={accion}
          aria-label={accion}
        >
          {plegado ? (
            <PanelLeftOpen size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
          ) : (
            <PanelLeftClose size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
          )}
          <span className={`truncate ${texto}`}>{accion}</span>
        </button>
      </div>
    </aside>
  );
}

function EnlaceLateral({
  href,
  titulo,
  Icono,
  actual,
  claseTexto,
}: {
  href: string;
  titulo: string;
  Icono: LucideIcon;
  actual: boolean;
  claseTexto: string;
}) {
  return (
    <Link
      href={href}
      title={titulo}
      aria-label={titulo}
      aria-current={actual ? "page" : undefined}
      className={`relative flex h-12 items-center gap-3 rounded-sm px-3 text-sm transition-colors duration-[120ms] ${
        actual ? "bg-navy-50 font-medium text-navy-700" : "text-texto hover:bg-superficie-suave hover:text-texto-fuerte"
      }`}
    >
      {actual && <span aria-hidden="true" className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-sm bg-navy-700" />}
      <Icono size={20} strokeWidth={actual ? 2 : 1.75} aria-hidden="true" className="shrink-0" />
      <span className={`min-w-0 truncate ${claseTexto}`}>{titulo}</span>
    </Link>
  );
}

/* ───────────── Barra inferior y hoja "Más" (celular, hasta 767 px) ───────────── */

/** Barra del celular: Inicio, los tres módulos más usados y "Más" con todos. */
export function NavegacionInferior({ grupos }: { grupos: GrupoDestinos[] }) {
  return <BarraInferior pathname={usePathname()} grupos={grupos} />;
}

export function NavegacionInferiorEstatica() {
  return <BarraInferior pathname={null} grupos={[]} />;
}

function BarraInferior({ pathname, grupos }: { pathname: string | null; grupos: GrupoDestinos[] }) {
  // "Solo escritorio" en FlutterFlow: tampoco salen en el celular.
  const gruposMovil = grupos
    .map((g) => ({ ...g, modulos: g.modulos.filter((d) => !d.soloEscritorio) }))
    .filter((g) => g.modulos.length > 0);
  const moviles = gruposMovil.flatMap((g) => g.modulos);
  const usos = leerUsos(useAlmacen(CLAVE_USOS));
  const principales = principalesInferiores(moviles, usos);
  const conMas = necesitaMas(moviles.length);
  const [abierta, setAbierta] = useState(false);
  const enMas =
    conMas && moviles.some((d) => activo(pathname, d.href)) && !principales.some((d) => activo(pathname, d.href));
  useRegistrarUso(pathname, moviles);

  const enlaces: { id: string; href: string; corto: string; titulo: string; Icono: LucideIcon }[] = [
    { id: "inicio", href: "/", corto: "Inicio", titulo: "Inicio", Icono: House },
    ...principales.map((d) => ({ id: d.id, href: d.href, corto: d.corto, titulo: d.titulo, Icono: ICONOS_MODULO[d.icono] })),
  ];
  const columnas = enlaces.length + (conMas ? 1 : 0);
  const clase = (actual: boolean) =>
    `relative flex h-16 w-full flex-col items-center justify-center gap-1 px-1 text-xs font-medium transition-colors duration-[120ms] ${
      actual ? "text-navy-700" : "text-texto-suave hover:text-texto"
    }`;
  const marca = <span aria-hidden="true" className="absolute top-0 h-[3px] w-10 rounded-b-sm bg-navy-700" />;

  return (
    <>
      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-superficie pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))` }}>
          {enlaces.map(({ id, href, corto, titulo, Icono }) => {
            const actual = activo(pathname, href);
            return (
              <li key={id}>
                <Link href={href} title={titulo} aria-current={actual ? "page" : undefined} className={clase(actual)}>
                  {actual && marca}
                  <Icono size={22} strokeWidth={actual ? 2 : 1.75} aria-hidden="true" />
                  <span className="max-w-full truncate">{corto}</span>
                </Link>
              </li>
            );
          })}
          {conMas && (
            <li>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={abierta}
                onClick={() => setAbierta(true)}
                className={clase(enMas)}
              >
                {enMas && marca}
                <LayoutGrid size={22} strokeWidth={enMas ? 2 : 1.75} aria-hidden="true" />
                Más
                {enMas && <span className="sr-only">, estás en uno de estos módulos</span>}
              </button>
            </li>
          )}
        </ul>
      </nav>
      {conMas && <HojaModulos abierta={abierta} cerrar={() => setAbierta(false)} grupos={gruposMovil} pathname={pathname} />}
    </>
  );
}

const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
const UMBRAL_DESLIZAR = 80;

/**
 * Hoja inferior con todos los módulos del rol. Es un <dialog> modal: el resto
 * de la página queda inerte, Escape la cierra y el foco no sale de ella.
 * También se cierra al elegir, al tocar fuera o al deslizarla hacia abajo.
 */
function HojaModulos({
  abierta,
  cerrar,
  grupos,
  pathname,
}: {
  abierta: boolean;
  cerrar: () => void;
  grupos: GrupoDestinos[];
  pathname: string | null;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ y: number; dy: number } | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) {
      if (hoja.current) hoja.current.style.transform = "";
      d.showModal();
    }
    if (!abierta && d.open) d.close();
  }, [abierta]);

  function atraparFoco(e: React.KeyboardEvent) {
    if (e.key !== "Tab" || !ref.current) return;
    const lista = Array.from(ref.current.querySelectorAll<HTMLElement>(ENFOCABLES));
    if (lista.length === 0) return;
    const primero = lista[0];
    const ultimo = lista[lista.length - 1];
    if (e.shiftKey && document.activeElement === primero) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  }

  function mover(dy: number, animar: boolean) {
    const h = hoja.current;
    if (!h) return;
    h.style.transition = animar ? "" : "none";
    h.style.transform = dy > 0 ? `translateY(${dy}px)` : "";
  }

  function soltar() {
    const dy = arrastre.current?.dy ?? 0;
    arrastre.current = null;
    mover(0, true);
    if (dy > UMBRAL_DESLIZAR) cerrar();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-titulo`}
      onCancel={(e) => {
        e.preventDefault();
        cerrar();
      }}
      onClose={cerrar}
      onKeyDown={atraparFoco}
      // El <dialog> ocupa toda la pantalla; tocar fuera de la hoja es tocarlo a él.
      onClick={(e) => {
        if (e.target === e.currentTarget) cerrar();
      }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-navy-900/45 md:hidden"
    >
      <div
        ref={hoja}
        className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-lg bg-superficie text-texto shadow-lg transition-transform duration-[160ms]"
      >
        <div
          className="cursor-grab touch-none px-4 pt-2"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) return;
            arrastre.current = { y: e.clientY, dy: 0 };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!arrastre.current) return;
            arrastre.current.dy = Math.max(0, e.clientY - arrastre.current.y);
            mover(arrastre.current.dy, false);
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
          <span aria-hidden="true" className="mx-auto block h-1.5 w-10 rounded-full bg-borde" />
          <div className="flex items-center justify-between gap-3 py-1">
            <h2 id={`${id}-titulo`} className="text-lg font-medium text-texto-fuerte">
              Todos los módulos
            </h2>
            <button
              type="button"
              onClick={cerrar}
              aria-label="Cerrar"
              className="-mr-2 flex h-12 w-12 items-center justify-center rounded-sm text-texto-suave hover:bg-navy-50 hover:text-texto"
            >
              <X size={22} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
        <nav
          aria-label="Todos los módulos"
          className="overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          {grupos.map((g) => (
            <section key={g.id} aria-labelledby={`${id}-${g.id}`} className="mt-4 first:mt-1">
              <h3 id={`${id}-${g.id}`} className="mb-2 text-sm font-medium text-texto-suave">
                {g.titulo}
              </h3>
              <ul className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3">
                {g.modulos.map((d) => {
                  const Icono = ICONOS_MODULO[d.icono];
                  const actual = activo(pathname, d.href);
                  return (
                    <li key={d.id}>
                      <Link
                        href={d.href}
                        title={d.titulo}
                        aria-current={actual ? "page" : undefined}
                        onClick={cerrar}
                        className={`flex min-h-[5.5rem] flex-col items-center justify-center gap-2 rounded-md border px-2 py-3 text-center text-[0.8125rem] leading-tight transition-colors duration-[120ms] ${
                          actual
                            ? "border-navy-700 bg-navy-50 font-medium text-navy-700"
                            : "border-borde text-texto hover:border-sage-300 hover:bg-navy-50/50"
                        }`}
                      >
                        <Icono size={22} strokeWidth={actual ? 2 : 1.75} aria-hidden="true" />
                        <span className="line-clamp-2">{d.titulo}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>
      </div>
    </dialog>
  );
}
