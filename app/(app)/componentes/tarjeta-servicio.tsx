import Link from "next/link";
import { ChevronRight, MapPin, UserRound } from "lucide-react";
import { formatearFecha } from "@/lib/fechas";
import { diaBogota, type Servicio } from "@/lib/servicios";
import { nombreTipoServicio } from "@/lib/visitas";

const TONO: Record<string, string> = {
  Terminado: "bg-success/10 text-success",
  "En progreso": "bg-[#f3ead9] text-[#7a5410]",
  "Con pendientes": "bg-[#f3ead9] text-[#7a5410]",
  Cancelado: "bg-danger/10 text-danger",
  Agendado: "bg-navy-50 text-navy-700",
  Preagendado: "bg-navy-50 text-navy-700",
};

export function EstadoVisita({ estado }: { estado: string | null }) {
  const texto = estado ?? "Sin agendar";
  return (
    <span className={`inline-flex shrink-0 items-center rounded-sm px-2 py-0.5 text-xs font-medium ${TONO[texto] ?? "bg-superficie-suave text-texto-suave"}`}>
      {texto}
    </span>
  );
}

/** Fecha AAAA-MM-DD de Bogotá a marca para formatear. */
const marcaDia = (dia: string | null) => (dia ? Date.parse(`${dia}T00:00:00Z`) : null);

export function TarjetaServicio({ servicio, href }: { servicio: Servicio; href: string }) {
  const s = servicio;
  const lugar = s.consumidor_contacto
    ? [s.consumidor_direccion, s.consumidor_ciudad].filter(Boolean).join(", ")
    : [s.ubicacion_nombre, s.ubicacion_ciudad].filter(Boolean).join(", ");
  const dia = marcaDia(diaBogota(s.created_at));
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-md border border-borde bg-superficie p-4 shadow-sm transition-colors duration-[120ms] hover:border-sage-300 hover:bg-navy-50/40"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-base font-medium text-texto-fuerte">{s.consecutivo}</p>
          <EstadoVisita estado={s.estado ? s.estado_visita : "Terminado"} />
        </div>
        <p className="mt-0.5 text-sm text-texto-suave">
          {nombreTipoServicio(s.tipo_de_servicio)}
          {dia !== null && ` · ${formatearFecha(dia)}`}
        </p>
        {lugar && (
          <p className="mt-2 flex items-start gap-2 text-sm text-texto">
            <MapPin size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
            <span className="min-w-0">{lugar}</span>
          </p>
        )}
        {(s.tecnico_nombre || s.asesor_nombre) && (
          <p className="mt-1 flex items-start gap-2 text-sm text-texto-suave">
            <UserRound size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
            <span className="min-w-0">
              {[s.tecnico_nombre && `Técnico: ${s.tecnico_nombre}`, s.asesor_nombre && `Asesor: ${s.asesor_nombre}`]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </p>
        )}
      </div>
      <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-500" />
    </Link>
  );
}
