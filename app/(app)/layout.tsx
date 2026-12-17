import Link from "next/link";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { cerrarSesion } from "../acciones";
import { Logo } from "../componentes/logo";
import { obtenerSesion } from "@/lib/datos/sesion";
import { destinosInferiores, modulosVisibles, type Modulo } from "@/lib/permisos";
import {
  type Destino,
  NavegacionInferior,
  NavegacionInferiorEstatica,
  NavegacionSuperior,
  NavegacionSuperiorEstatica,
} from "./componentes/navegacion";

export default function LayoutAplicacion({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sobre-marca pt-seguro px-seguro sticky top-0 z-20 bg-marca text-sobre-marca">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-4 py-2.5 sm:px-2 lg:px-4">
          <Link
            href="/"
            className="flex min-h-11 min-w-0 flex-1 items-center gap-4 rounded-sm lg:flex-none"
            aria-label="Técnicos Firplak, ir al inicio"
          >
            <Logo variante="wordmark" version="negativo" ancho={120} prioridad />
            <span aria-hidden="true" className="h-5 w-px bg-sobre-marca-suave/50" />
            <span className="truncate text-[0.9375rem] font-medium">Técnicos</span>
          </Link>
          <div className="hidden flex-1 lg:block">
            <Suspense fallback={<NavegacionSuperiorEstatica />}>
              <MenuSuperior />
            </Suspense>
          </div>
          <Suspense fallback={<span className="h-11 w-11" aria-hidden="true" />}>
            <SesionActual />
          </Suspense>
        </div>
      </header>

      <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        {children}
      </div>

      <Suspense fallback={<NavegacionInferiorEstatica />}>
        <MenuInferior />
      </Suspense>
    </div>
  );
}

const aDestino = (m: Modulo): Destino => ({ href: m.ruta, texto: m.corto, icono: m.icono });

async function rolDeSesion() {
  const sesion = await obtenerSesion();
  return sesion.estado === "ok" ? sesion.usuario.rol : null;
}

/** Menú de escritorio: todos los módulos del rol. */
async function MenuSuperior() {
  const rol = await rolDeSesion();
  return <NavegacionSuperior destinos={modulosVisibles(rol).map(aDestino)} />;
}

/** Barra del celular: Inicio y los tres primeros módulos del rol. */
async function MenuInferior() {
  const rol = await rolDeSesion();
  return <NavegacionInferior destinos={destinosInferiores(rol).map(aDestino)} />;
}

async function SesionActual() {
  const sesion = await obtenerSesion();
  const nombre =
    sesion.estado === "ok" || sesion.estado === "sin_rol"
      ? sesion.usuario.nombre
      : sesion.estado === "sin_perfil"
        ? sesion.correo
        : null;

  return (
    <div className="flex items-center gap-3">
      {nombre && (
        <p
          className="hidden max-w-56 truncate text-[0.8125rem] font-medium text-sobre-marca-suave sm:block"
          title={nombre}
        >
          {nombre}
        </p>
      )}
      <form action={cerrarSesion}>
        <button
          type="submit"
          aria-label="Cerrar sesión"
          className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-sm border border-sobre-marca/35 px-3 text-sm font-medium text-sobre-marca transition-colors duration-[120ms] hover:bg-white/10"
        >
          <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden sm:inline">Cerrar sesión</span>
        </button>
      </form>
    </div>
  );
}
