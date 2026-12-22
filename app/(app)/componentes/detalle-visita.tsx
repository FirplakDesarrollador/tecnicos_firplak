import { ChevronDown, ClipboardList, FileText, Film, ImageIcon, MessageSquareText, Package, Paperclip, Phone, Wrench } from "lucide-react";
import { aMarca, formatearDia, formatearFechaHora, formatearHora } from "@/lib/fechas";
import {
  contactoVisita,
  nombreTipoServicio,
  tipoDocumento,
  vacio,
  type Paso,
  type Visita,
} from "@/lib/visitas";
import { InsigniaPaso, RangoHoras } from "./tarjeta-visita";
import { nombreTipoObservacion, solicitadoPor, type ObservacionServicio } from "@/lib/trabajo-servicio";

/** Información de la visita (sin acciones). Se usa en Mi agenda y en Historial. */
export function CabeceraVisita({ visita, paso }: { visita: Visita; paso: Paso }) {
  const inicio = aMarca(visita.fecha_hora_inicio);
  return (
    <header>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="texto-h1 text-texto">{visita.consecutivo ?? "Servicio"}</h1>
        <InsigniaPaso paso={paso} />
      </div>
      <p className="mt-2 text-base text-texto">{nombreTipoServicio(visita.tipo_de_servicio)}</p>
      {inicio !== null && (
        <p className="mt-1 text-sm text-texto-suave first-letter:uppercase">
          {formatearDia(inicio)}, <RangoHoras visita={visita} />
        </p>
      )}
    </header>
  );
}

export function InformacionVisita({
  visita,
  firmaBase64,
  defectos,
}: {
  visita: Visita;
  firmaBase64?: string | null;
  defectos?: { id: number; texto: string }[];
}) {
  const { ciudad, direccion, detalleDireccion, contacto, telefono } = contactoVisita(visita);
  const inicioReal = aMarca(visita.fecha_hora_inicio_real);
  const finReal = aMarca(visita.fecha_hora_fin_real);
  const recibio = !vacio(visita.nombre_persona_recibe);

  return (
    <div className="flex flex-col gap-4">
      <Seccion titulo="Cliente y lugar">
        <Dato etiqueta="Persona de contacto" valor={contacto} />
        <Dato
          etiqueta="Teléfono"
          valor={
            vacio(telefono) ? null : (
              <a
                href={`tel:${telefono!.replace(/[^\d+]/g, "")}`}
                className="inline-flex min-h-11 items-center gap-2 font-medium text-navy-700 underline underline-offset-4"
              >
                <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                {telefono}
              </a>
            )
          }
        />
        <Dato etiqueta="Ciudad" valor={ciudad} />
        <Dato etiqueta="Dirección" valor={direccion} />
        {!vacio(detalleDireccion) && <Dato etiqueta="Indicaciones" valor={detalleDireccion} />}
        {!vacio(visita.ubicacion_nombre) && <Dato etiqueta="Sala o punto" valor={visita.ubicacion_nombre} />}
      </Seccion>

      <TrabajoARealizar visita={visita} />

      {(inicioReal !== null || finReal !== null) && (
        <Seccion titulo="Registro de la visita">
          {inicioReal !== null && <Dato etiqueta="Inicio en el sitio" valor={formatearFechaHora(inicioReal)} />}
          {finReal !== null && <Dato etiqueta="Cierre" valor={formatearFechaHora(finReal)} />}
          {finReal !== null && (
            <Dato
              etiqueta="Resultado"
              valor={visita.entrega_parcial ? "Quedaron pendientes" : "Se terminó todo"}
            />
          )}
        </Seccion>
      )}

      {!vacio(visita.diagnostico_servicio) && (
        <Seccion titulo="Diagnóstico">
          <TextoLargo texto={visita.diagnostico_servicio!} />
          <Documentos urls={visita.documentos_diagnostico} />
        </Seccion>
      )}

      {defectos && defectos.length > 0 && (
        <Seccion titulo="Conceptos de calidad">
          <ul className="flex flex-col gap-1 text-sm text-texto">
            {defectos.map((d) => (
              <li key={d.id}>{d.texto}</li>
            ))}
          </ul>
        </Seccion>
      )}

      {!vacio(visita.trabajo_realizado_servicio) && (
        <Seccion titulo="Trabajo realizado">
          <TextoLargo texto={visita.trabajo_realizado_servicio!} />
          <Documentos urls={visita.documentos_trabajo_realizado} />
        </Seccion>
      )}

      <ObservacionesServicio visita={visita} />

      {recibio && (
        <Seccion titulo="Recibió">
          <Dato etiqueta="Nombre" valor={visita.nombre_persona_recibe} />
          <Dato etiqueta="Cédula" valor={visita.cedula_persona_recibe} />
          <Dato etiqueta="Correo" valor={visita.correo_persona_recibe} />
          <Dato etiqueta="Teléfono" valor={visita.telefono_persona_recibe} />
          {firmaBase64 && (
            <div className="mt-2">
              <p className="text-xs font-medium text-texto-suave">Firma</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- imagen en base64 desde la base */}
              <img
                src={`data:image/png;base64,${firmaBase64}`}
                alt={`Firma de ${visita.nombre_persona_recibe}`}
                className="mt-1 max-h-40 w-full max-w-sm rounded-sm border border-borde bg-white object-contain"
              />
            </div>
          )}
        </Seccion>
      )}
    </div>
  );
}

function iniciales(nombre: string | null | undefined): string {
  const partes = (nombre ?? "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const letras = partes.length === 1 ? partes[0].slice(0, 2) : partes[0][0] + partes[partes.length - 1][0];
  return letras.toUpperCase();
}

function Avatar({ nombre, className = "" }: { nombre: string | null | undefined; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={"inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-700 text-[0.6875rem] font-semibold tracking-wide text-crema-100 " + className}
    >
      {iniciales(nombre)}
    </span>
  );
}

/** Encabezado de sección con ícono y, opcionalmente, un contador. */
function EncabezadoSeccion({
  icono: Icono,
  titulo,
  cantidad,
}: {
  icono: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string; "aria-hidden"?: boolean | "true" }>;
  titulo: string;
  cantidad?: number;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-sage-50 text-sage-700">
        <Icono size={17} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h2 className="text-[0.9375rem] font-semibold text-texto-fuerte">{titulo}</h2>
      {cantidad !== undefined && cantidad > 0 && (
        <span className="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-navy-50 px-2 text-xs font-semibold tabular-nums text-navy-700">
          {cantidad}
          <span className="sr-only"> observaciones</span>
        </span>
      )}
    </div>
  );
}

/** Descripción de la solicitud, productos y quién la pidió (como "Información" en FlutterFlow). */
function TrabajoARealizar({ visita }: { visita: Visita }) {
  const detalle = visita.detalle_servicio;
  if (!detalle) return null;
  const quien = solicitadoPor(detalle, visita.asesor_nombre);
  return (
    <section className="rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
      <EncabezadoSeccion icono={ClipboardList} titulo="Trabajo a realizar" />
      <div className="mt-3.5 flex flex-col gap-4">
        {detalle.solicitudes.length > 0 ? (
          detalle.solicitudes.map((s) => (
            <div key={s.id} className="flex flex-col gap-2">
              <div className="rounded-md border-l-4 border-sage-500 bg-sage-50 px-3.5 py-3">
                <p className="text-base leading-relaxed break-words [overflow-wrap:anywhere] whitespace-pre-line text-texto-fuerte">
                  {vacio(s.contenido) ? "La solicitud no tiene descripción." : s.contenido}
                </p>
              </div>
              <Adjuntos urls={s.documentos} />
            </div>
          ))
        ) : (
          <div className="rounded-md border-l-4 border-sage-300 bg-sage-50 px-3.5 py-3">
            <p className="text-sm text-texto-suave">La solicitud no tiene descripción.</p>
          </div>
        )}

        {detalle.lineas.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-texto-suave uppercase">
              <Package size={14} strokeWidth={1.9} aria-hidden="true" />
              Productos y repuestos
            </p>
            <ul className="flex flex-col gap-2">
              {detalle.lineas.map((p) => (
                <li
                  key={p.clase + "-" + p.id}
                  className="flex items-center gap-3 rounded-md border border-borde bg-superficie-suave/60 px-3 py-2.5"
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-sm bg-superficie text-sage-700 ring-1 ring-borde">
                    {p.clase === "Repuesto" ? (
                      <Wrench size={17} strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Package size={17} strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.9375rem] leading-snug font-semibold break-words [overflow-wrap:anywhere] text-texto-fuerte">
                      {p.nombre ?? p.sku}
                    </p>
                    <p className="mt-0.5 text-xs break-words [overflow-wrap:anywhere] text-texto-suave">
                      {[p.clase, p.sku, p.detalle].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-navy-700 px-2.5 text-xs font-semibold tabular-nums text-crema-100">
                    ×{p.cantidad ?? 1}
                    <span className="sr-only"> unidades</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {quien && (
          <div className="flex items-center gap-2.5 border-t border-borde pt-3">
            <Avatar nombre={quien} className="size-7 text-[0.625rem]" />
            <p className="min-w-0 text-sm break-words text-texto">
              <span className="text-texto-suave">Solicitado por </span>
              <span className="font-semibold text-texto-fuerte">{quien}</span>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

const ESTILO_TIPO: Record<string, { chip: string; punto: string }> = {
  solicitud_servicio: { chip: "bg-navy-50 text-navy-700 ring-navy-700/15", punto: "bg-navy-700" },
  observacion_general: { chip: "bg-sage-50 text-sage-700 ring-sage-700/20", punto: "bg-sage-500" },
  diagnostico_servicio: { chip: "bg-[#fbf3e2] text-[#7a5716] ring-[#8a6420]/20", punto: "bg-warning" },
  trabajo_realizado_servicio: { chip: "bg-[#e8f2ec] text-[#2f5a44] ring-success/20", punto: "bg-success" },
  comentario_queja: { chip: "bg-[#f9ebe8] text-[#8a3a2e] ring-danger/20", punto: "bg-danger" },
  resolucion_queja: { chip: "bg-[#e8f2ec] text-[#2f5a44] ring-success/20", punto: "bg-success" },
  motivo_cancelacion_visita: { chip: "bg-[#f9ebe8] text-[#8a3a2e] ring-danger/20", punto: "bg-danger" },
};
const ESTILO_OTRO = { chip: "bg-superficie-suave text-texto ring-borde", punto: "bg-sage-300" };

function EntradaObservacion({ c, ultima }: { c: ObservacionServicio; ultima: boolean }) {
  const fecha = aMarca(c.created_at);
  const estilo = ESTILO_TIPO[c.tipo ?? ""] ?? ESTILO_OTRO;
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!ultima && <span aria-hidden="true" className="absolute top-3 bottom-0 left-[5px] w-0.5 bg-borde" />}
      <span
        aria-hidden="true"
        className={"relative mt-1.5 size-3 shrink-0 rounded-full ring-4 ring-superficie " + estilo.punto}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={"inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ring-1 ring-inset " + estilo.chip}>
            {nombreTipoObservacion(c.tipo)}
          </span>
          {fecha !== null && (
            <time className="ml-auto text-xs whitespace-nowrap text-texto-suave tabular-nums">{formatearFechaHora(fecha)}</time>
          )}
        </div>
        {c.display_name && (
          <div className="mt-2 flex items-center gap-2">
            <Avatar nombre={c.display_name} className="size-6 bg-sage-700 text-[0.5625rem]" />
            <p className="min-w-0 text-sm font-semibold break-words text-texto-fuerte">{c.display_name}</p>
          </div>
        )}
        {!vacio(c.contenido) && (
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed break-words [overflow-wrap:anywhere] whitespace-pre-line text-texto">
            {c.contenido}
          </p>
        )}
        <Adjuntos urls={c.documentos} />
      </div>
    </li>
  );
}

const OBSERVACIONES_VISIBLES = 3;

/** Historial de observaciones del servicio, de la más nueva a la más antigua (como "Observaciones" en FlutterFlow). */
function ObservacionesServicio({ visita }: { visita: Visita }) {
  const detalle = visita.detalle_servicio;
  if (!detalle) return null;
  const lista = detalle.observaciones;
  const primeras = lista.slice(0, OBSERVACIONES_VISIBLES);
  const resto = lista.slice(OBSERVACIONES_VISIBLES);
  return (
    <section className="rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
      <EncabezadoSeccion icono={MessageSquareText} titulo="Observaciones" cantidad={lista.length} />
      <div className="mt-4">
        {lista.length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no hay observaciones.</p>
        ) : (
          <>
            <ol className="flex flex-col">
              {primeras.map((c, i) => (
                <EntradaObservacion key={c.id} c={c} ultima={resto.length === 0 && i === primeras.length - 1} />
              ))}
            </ol>
            {resto.length > 0 && (
              <details className="group flex flex-col">
                <ol className="order-1 flex-col gap-0 pt-5">
                  {resto.map((c, i) => (
                    <EntradaObservacion key={c.id} c={c} ultima={i === resto.length - 1} />
                  ))}
                </ol>
                <summary className="order-2 mt-1 ml-6 inline-flex h-11 cursor-pointer list-none items-center gap-1.5 rounded-sm px-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 [&::-webkit-details-marker]:hidden">
                  <ChevronDown size={16} strokeWidth={2} aria-hidden="true" className="transition-transform group-open:rotate-180" />
                  <span className="group-open:hidden">Ver todas ({lista.length})</span>
                  <span className="hidden group-open:inline">Ver menos</span>
                </summary>
              </details>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** Adjuntos: las fotos como miniaturas; videos, PDF y otros como botones. */
function Adjuntos({ urls }: { urls: string[] | null }) {
  if (!urls || urls.length === 0) return null;
  const fotos = urls.filter((u) => tipoDocumento(u) === "imagen" && !u.startsWith("local://"));
  const otros = urls.filter((u) => !fotos.includes(u));
  return (
    <div className="mt-2 flex flex-col gap-2">
      {fotos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {fotos.map((url, i) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="block size-16 overflow-hidden rounded-md border border-borde bg-superficie-suave shadow-xs hover:opacity-90 sm:size-20"
                aria-label={"Ver foto " + (i + 1)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- fotos del bucket público de servicios */}
                <img src={url} alt={"Foto " + (i + 1)} loading="lazy" className="size-full object-cover" />
              </a>
            </li>
          ))}
        </ul>
      )}
      <Documentos urls={otros} />
    </div>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-semibold text-texto-fuerte">{titulo}</h2>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

export function Dato({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  const sinValor = valor === null || valor === undefined || (typeof valor === "string" && vacio(valor));
  return (
    <div className="grid gap-0.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
      <p className="text-xs font-medium text-texto-suave sm:text-sm">{etiqueta}</p>
      <div className={`text-[0.9375rem] break-words ${sinValor ? "text-texto-suave" : "text-texto"}`}>
        {sinValor ? "Sin dato" : valor}
      </div>
    </div>
  );
}

function TextoLargo({ texto }: { texto: string }) {
  return <p className="text-[0.9375rem] leading-relaxed break-words [overflow-wrap:anywhere] whitespace-pre-line text-texto">{texto}</p>;
}

export function Documentos({ urls }: { urls: string[] | null }) {
  if (!urls || urls.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {urls.map((url, i) => {
        const tipo = tipoDocumento(url);
        const Icono = tipo === "imagen" ? ImageIcon : tipo === "video" ? Film : tipo === "pdf" ? FileText : Paperclip;
        const texto =
          tipo === "imagen" ? `Foto ${i + 1}` : tipo === "video" ? `Video ${i + 1}` : tipo === "pdf" ? `PDF ${i + 1}` : `Archivo ${i + 1}`;
        return (
          <li key={url}>
            {url.startsWith("local://") ? (
              <span className="inline-flex h-11 items-center gap-2 rounded-sm border border-dashed border-borde px-3 text-sm font-medium text-texto-suave">
                <Icono size={16} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
                {texto} · pendiente de subir
              </span>
            ) : (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-sm border border-borde px-3 text-sm font-medium text-texto hover:bg-navy-50"
              >
                <Icono size={16} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
                {texto}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** "Podrás iniciarla desde las 07:00." */
export function textoNoDisponible(visita: Visita, otraEnCurso: boolean): string {
  if (otraEnCurso) return "Tienes otra visita en curso. Finalízala para poder iniciar esta.";
  const inicio = aMarca(visita.fecha_hora_inicio);
  if (inicio === null) return "La visita no tiene hora agendada.";
  if (visita.reagendado) return "La visita fue reagendada.";
  const desde = inicio - 2 * 60 * 60 * 1000;
  return `Podrás iniciarla desde el ${formatearDia(desde)} a las ${formatearHora(desde)}, dos horas antes de la hora agendada.`;
}
