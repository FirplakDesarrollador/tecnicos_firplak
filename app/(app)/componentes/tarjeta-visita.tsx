import { ChevronRight, Lock, MapPin } from "lucide-react";
import { aMarca, formatearFecha, formatearHora } from "@/lib/fechas";
import {
  contactoVisita,
  nombreTipoServicio,
  type Paso,
  type Visita,
} from "@/lib/visitas";
import { BotonEliminarEvento } from "./boton-eliminar-evento";

const PASOS: Record<Paso, { texto: string; clase: string }> = {
  iniciar: { texto: "Lista para iniciar", clase: "bg-navy-700 text-white" },
  diagnostico: { texto: "En curso: falta diagnóstico", clase: "bg-warning/12 text-warning" },
  trabajo: { texto: "En curso: falta trabajo", clase: "bg-warning/12 text-warning" },
  finalizar: { texto: "En curso: lista para cerrar", clase: "bg-warning/12 text-warning" },
  terminado: { texto: "Terminada", clase: "bg-success/12 text-success" },
  cancelado: { texto: "Cancelada", clase: "bg-danger/10 text-danger" },
  no_disponible: { texto: "Programada", clase: "bg-gray-100 text-gray-600" },
};

export function InsigniaPaso({ paso }: { paso: Paso }) {
  const { texto, clase } = PASOS[paso];
  return (
    <span
      className={`inline-flex items-center rounded-sm px-2 py-1 text-xs leading-none font-medium whitespace-nowrap ${clase}`}
    >
      {texto}
    </span>
  );
}

export function RangoHoras({ visita }: { visita: Visita }) {
  const inicio = aMarca(visita.fecha_hora_inicio);
  const fin = aMarca(visita.fecha_hora_fin);
  if (inicio === null) return <span>Sin hora</span>;
  return (
    <span className="tabular-nums">
      {formatearHora(inicio)}
      {fin !== null && <> a {formatearHora(fin)}</>}
    </span>
  );
}

/** Tarjeta de un servicio en la agenda o el historial; abre el detalle. */
export function TarjetaVisita({
  visita,
  paso,
  href,
  mostrarFecha = false,
}: {
  visita: Visita;
  paso: Paso;
  href: string;
  mostrarFecha?: boolean;
}) {
  const { ciudad, direccion } = contactoVisita(visita);
  const inicio = aMarca(visita.fecha_hora_inicio);
  return (
    <a
      href={href}
      className="group flex items-stretch gap-3 rounded-md border border-borde bg-superficie p-4 shadow-sm transition-colors duration-[120ms] hover:border-sage-300 hover:bg-navy-50/50"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="text-[0.9375rem] font-semibold text-texto-fuerte">
            {mostrarFecha && inicio !== null && (
              <span className="font-medium text-texto-suave">{formatearFecha(inicio)}, </span>
            )}
            <RangoHoras visita={visita} />
          </p>
          <InsigniaPaso paso={paso} />
        </div>
        <p className="mt-2 text-base font-medium text-texto">
          {visita.consecutivo ?? "Servicio sin consecutivo"}
        </p>
        <p className="text-sm text-texto-suave">{nombreTipoServicio(visita.tipo_de_servicio)}</p>
        {(ciudad || direccion) && (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-texto">
            <MapPin size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
            <span className="min-w-0">
              {[direccion, ciudad].filter(Boolean).join(", ")}
            </span>
          </p>
        )}
      </div>
      <ChevronRight
        size={20}
        strokeWidth={1.75}
        aria-hidden="true"
        className="shrink-0 self-center text-sage-500 transition-transform duration-[120ms] group-hover:translate-x-0.5"
      />
    </a>
  );
}

/** Evento personal (espacio bloqueado por el técnico). */
export function TarjetaEventoPersonal({
  visita,
  puedeEliminar,
  dia,
}: {
  visita: Visita;
  puedeEliminar: boolean;
  /** Día "2026-12-29" de la agenda donde aparece la tarjeta. */
  dia?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-dashed border-sage-300 bg-sage-50 p-4">
      <Lock size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-700" />
      <div className="min-w-0 flex-1">
        <p className="text-[0.9375rem] font-semibold text-texto-fuerte">
          <RangoHoras visita={visita} />
        </p>
        <p className="text-sm break-words text-texto">{visita.nombre}</p>
        <p className="text-xs text-texto-suave">
          {visita.recurrente ? "Evento personal que se repite" : "Evento personal"}
        </p>
      </div>
      {puedeEliminar && <BotonEliminarEvento
          visitaId={visita.id}
          nombre={visita.nombre}
          recurrente={visita.recurrente}
          dia={dia ?? null}
        />}
    </div>
  );
}
