import Link from "next/link";
import { CircleAlert, UserX } from "lucide-react";
import type { SesionTecnico } from "@/lib/datos/agenda";

/** Cuando la sesión no corresponde a un técnico con acceso a la agenda. */
export function SinAcceso({ sesion }: { sesion: Exclude<SesionTecnico, { estado: "ok" }> }) {
  if (sesion.estado === "error") {
    return (
      <AvisoError
        titulo="No pudimos cargar tu perfil"
        detalle="Revisa tu conexión y vuelve a abrir la página."
      />
    );
  }
  const texto =
    sesion.estado === "sin_perfil"
      ? "Tu usuario no tiene un perfil de técnico en la base de servicios. Pide al administrador de la aplicación que lo cree."
      : sesion.estado === "sin_permiso"
        ? "Tu rol no tiene agenda de servicios. Si crees que es un error, pide ayuda al administrador de la aplicación."
        : "Tu sesión terminó. Vuelve a iniciar sesión.";
  return (
    <section className="rounded-md border border-borde bg-superficie px-5 py-8 shadow-sm">
      <UserX size={24} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
      <h2 className="mt-4 text-lg font-medium text-texto">No tienes acceso a este módulo</h2>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-texto-suave">{texto}</p>
      {sesion.estado === "sin_sesion" && (
        <Link
          href="/login"
          className="mt-5 inline-flex h-11 items-center rounded-sm bg-navy-700 px-4 text-sm font-medium text-white hover:bg-navy-900"
        >
          Iniciar sesión
        </Link>
      )}
    </section>
  );
}

export function AvisoError({
  titulo,
  detalle,
  children,
}: {
  titulo: string;
  detalle: string;
  children?: React.ReactNode;
}) {
  return (
    <section
      role="alert"
      className="rounded-md border border-danger/25 bg-danger/5 px-5 py-6"
    >
      <div className="flex items-start gap-3">
        <CircleAlert size={22} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-danger" />
        <div>
          <h2 className="text-base font-medium text-danger">{titulo}</h2>
          <p className="mt-1 text-sm leading-relaxed text-texto">{detalle}</p>
          {children}
        </div>
      </div>
    </section>
  );
}

/** Esqueleto de tarjetas mientras llegan los datos. */
export function CargandoTarjetas({ cantidad = 3 }: { cantidad?: number }) {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">Cargando…</span>
      {Array.from({ length: cantidad }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="h-28 animate-pulse rounded-md border border-borde bg-superficie-suave"
        />
      ))}
    </div>
  );
}
