import { FileText, Film, ImageIcon, Paperclip, Phone } from "lucide-react";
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
import { nombreTipoObservacion, solicitadoPor } from "@/lib/trabajo-servicio";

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

/** Descripción de la solicitud, productos y quién la pidió (como "Información" en FlutterFlow). */
function TrabajoARealizar({ visita }: { visita: Visita }) {
  const detalle = visita.detalle_servicio;
  if (!detalle) return null;
  const quien = solicitadoPor(detalle, visita.asesor_nombre);
  return (
    <Seccion titulo="Trabajo a realizar">
      {detalle.solicitudes.length > 0 ? (
        detalle.solicitudes.map((s) => (
          <div key={s.id} className="flex flex-col gap-2">
            <TextoLargo texto={vacio(s.contenido) ? "La solicitud no tiene descripción." : s.contenido!} />
            <Documentos urls={s.documentos} />
          </div>
        ))
      ) : (
        <p className="text-sm text-texto-suave">La solicitud no tiene descripción.</p>
      )}
      {detalle.lineas.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-texto-suave sm:text-sm">Productos y repuestos</p>
          <ul className="flex flex-col divide-y divide-borde">
            {detalle.lineas.map((p) => (
              <li key={p.clase + "-" + p.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
                <div className="min-w-0">
                  <p className="text-[0.9375rem] break-words text-texto">{p.nombre ?? p.sku}</p>
                  <p className="text-xs break-words text-texto-suave">{[p.clase, p.sku, p.detalle].filter(Boolean).join(" · ")}</p>
                </div>
                <span className="shrink-0 text-sm font-medium tabular-nums">× {p.cantidad ?? 1}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {quien && <Dato etiqueta="Solicitado por" valor={quien} />}
    </Seccion>
  );
}

/** Historial de observaciones del servicio, de la más nueva a la más antigua (como "Observaciones" en FlutterFlow). */
function ObservacionesServicio({ visita }: { visita: Visita }) {
  const detalle = visita.detalle_servicio;
  if (!detalle) return null;
  return (
    <Seccion titulo="Observaciones">
      {detalle.observaciones.length === 0 ? (
        <p className="text-sm text-texto-suave">Todavía no hay observaciones.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {detalle.observaciones.map((c) => {
            const fecha = aMarca(c.created_at);
            return (
              <li key={c.id} className="border-l-2 border-sage-300 pl-3">
                <p className="text-xs text-texto-suave">
                  {[nombreTipoObservacion(c.tipo), c.display_name, fecha === null ? null : formatearFechaHora(fecha)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {!vacio(c.contenido) && (
                  <p className="mt-1 text-[0.9375rem] leading-relaxed break-words whitespace-pre-line text-texto">{c.contenido}</p>
                )}
                {c.documentos && c.documentos.length > 0 && (
                  <div className="mt-2">
                    <Documentos urls={c.documentos} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Seccion>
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
  return <p className="text-[0.9375rem] leading-relaxed whitespace-pre-line text-texto">{texto}</p>;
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
