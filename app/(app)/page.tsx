import Link from "next/link";
import { Suspense } from "react";
import { Inbox } from "lucide-react";
import { listarAgenda, obtenerSesionTecnico } from "@/lib/datos/agenda";
import { ahoraBogota, formatearDia, inicioDelDia } from "@/lib/fechas";
import { modulosVisibles, puedeVerModulo } from "@/lib/permisos";
import { obtenerSesion } from "@/lib/datos/sesion";
import { eventosDelDia } from "@/lib/visitas";
import { SinAcceso } from "./componentes/estados";
import { CuadriculaModulos } from "./componentes/cuadricula-modulos";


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
      <CuadriculaModulos
        modulos={modulos.map((m) => ({
          id: m.id,
          ruta: m.ruta,
          titulo: m.titulo,
          descripcion: m.descripcion,
          icono: m.icono,
          soloEscritorio: m.soloEscritorio,
        }))}
      />
      {solicitudes && (
        // En FlutterFlow esta lista se abre tocando el logo del inicio.
        <Link
          href="/solicitudes"
          className="mt-6 inline-flex h-12 items-center gap-2 rounded-sm px-2 text-sm font-medium text-navy-700 underline-offset-4 hover:underline"
        >
          <Inbox size={16} strokeWidth={1.75} aria-hidden="true" />
          Solicitudes de clientes
        </Link>
      )}
    </>
  );
}
