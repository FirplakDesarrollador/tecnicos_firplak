import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Inbox } from "lucide-react";
import { listarAgenda, obtenerSesionTecnico } from "@/lib/datos/agenda";
import { ahoraBogota, formatearDia, inicioDelDia } from "@/lib/fechas";
import { modulosVisibles, puedeVerModulo } from "@/lib/permisos";
import { obtenerSesion } from "@/lib/datos/sesion";
import { eventosDelDia } from "@/lib/visitas";
import { Pico } from "../componentes/pico";
import { SinAcceso } from "./componentes/estados";
import { ICONOS_MODULO } from "./componentes/iconos-modulo";


export default function Inicio() {
  return (
    <main className="px-seguro mx-auto w-full max-w-6xl flex-1 pt-8 pb-8 sm:px-6 lg:px-8 lg:pt-12">
      <Suspense fallback={<div aria-hidden="true" className="h-24 animate-pulse rounded-md bg-superficie-suave" />}>
        <Saludo />
      </Suspense>

      <Suspense fallback={<div aria-hidden="true" className="mt-8 h-40 animate-pulse rounded-md bg-superficie-suave" />}>
        <Modulos />
      </Suspense>
    </main>
  );
}

async function Saludo() {
  const sesion = await obtenerSesionTecnico();
  const hoy = inicioDelDia(ahoraBogota());
  if (sesion.estado !== "ok") {
    return (
      <>
        <h1 className="texto-h1 text-texto">Herramientas</h1>
        <div className="mt-6">
          <SinAcceso sesion={sesion} />
        </div>
      </>
    );
  }

  const agenda = await listarAgenda(sesion.tecnico.id);
  const deHoy =
    agenda.error === null ? eventosDelDia(agenda.datos, hoy).filter((v) => !v.personal) : null;
  const primerNombre = sesion.tecnico.nombre.split(/\s+/)[0];

  return (
    <>
      <p className="text-sm font-medium text-texto-suave first-letter:uppercase">{formatearDia(hoy)}</p>
      <h1 className="texto-h1 mt-1 text-texto">Hola, {primerNombre}</h1>
      <p className="mt-3 text-base text-texto">
        {deHoy === null
          ? "No pudimos revisar tu agenda de hoy."
          : deHoy.length === 0
            ? "Hoy no tienes visitas agendadas."
            : deHoy.length === 1
              ? "Hoy tienes 1 visita agendada."
              : `Hoy tienes ${deHoy.length} visitas agendadas.`}
      </p>
    </>
  );
}

async function Modulos() {
  const sesion = await obtenerSesion();
  const modulos = sesion.estado === "ok" ? modulosVisibles(sesion.usuario.rol) : [];
  if (modulos.length === 0) {
    if (sesion.estado !== "sin_rol") return null;
    return (
      <p className="mt-8 max-w-prose rounded-md border border-borde bg-superficie px-5 py-6 text-sm leading-relaxed text-texto">
        Tu usuario no tiene un rol con módulos en esta aplicación. Pide al administrador que te asigne un rol.
      </p>
    );
  }
  const solicitudes = sesion.estado === "ok" && puedeVerModulo(sesion.usuario.rol, "solicitudes");
  return (
    <>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {modulos.map((modulo) => {
            const Icono = ICONOS_MODULO[modulo.icono];
            return (
              <li key={modulo.id} className={modulo.soloEscritorio ? "hidden lg:block" : undefined}>
                <Link
                  href={modulo.ruta}
                  className="group relative isolate flex min-h-40 flex-col overflow-hidden rounded-md border border-borde bg-superficie p-5 shadow-sm transition-colors duration-[120ms] hover:border-sage-300 hover:bg-navy-50/50 sm:p-6"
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
                      className="text-sage-500 transition-transform duration-[120ms] group-hover:translate-x-0.5"
                    />
                  </span>
                  <span className="mt-1 max-w-[52ch] text-sm leading-relaxed text-texto-suave">
                    {modulo.descripcion}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {solicitudes && (
          // En FlutterFlow esta lista se abre tocando el logo del inicio.
          <Link
            href="/solicitudes"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-sm px-2 text-sm font-medium text-navy-700 underline-offset-4 hover:underline"
          >
            <Inbox size={16} strokeWidth={1.75} aria-hidden="true" />
            Solicitudes de clientes
          </Link>
        )}
    </>
  );
}
