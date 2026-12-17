"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { CircleAlert, CircleCheck, ImageIcon, LoaderCircle, Pencil, Trash2, X } from "lucide-react";
import {
  AREA_TEXTO,
  BOTON_PELIGRO,
  BOTON_PRIMARIO,
  BOTON_SECUNDARIO,
  CAMPO,
  ETIQUETA,
  MENSAJE_ERROR,
  MENSAJE_EXITO,
} from "@/app/componentes/estilos";
import { MINIMO_OBSERVACION } from "@/lib/servicios";
import { subirArchivos, type ArchivoSubido } from "../../componentes/subida";
import {
  actualizarOrdenVenta,
  actualizarPedido,
  agendarSinFecha,
  agregarObservacion,
  asignarAsesorMac,
  borrarComentario,
  borrarServicio,
  cambiarAplicaTecnico,
  cancelarVisita,
  cerrarServicio,
  decidirDirector,
  decidirLogistica,
  editarComentario,
  type Resultado,
} from "../acciones";

function Mensaje({ r }: { r: Resultado | null }) {
  if (!r) return null;
  return r.ok ? (
    <p role="status" className={MENSAJE_EXITO}>
      <CircleCheck size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
      {r.mensaje}
    </p>
  ) : (
    <p role="alert" className={MENSAJE_ERROR}>
      <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
      {r.error}
    </p>
  );
}

function useAccion() {
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();
  const router = useRouter();
  const correr = (f: () => Promise<Resultado>, alTerminar?: (r: Resultado) => void) =>
    iniciar(async () => {
      const r = await f();
      setResultado(r);
      alTerminar?.(r);
      if (r.ok) router.refresh();
    });
  return { resultado, pendiente, correr };
}

const Girando = () => <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />;

/** Un campo de texto corto con su botón Guardar (número de pedido, orden de venta). */
export function CampoEditable({
  servicioId,
  campo,
  etiqueta,
  inicial,
}: {
  servicioId: number;
  campo: "pedido" | "orden";
  etiqueta: string;
  inicial: string;
}) {
  const id = useId();
  const [valor, setValor] = useState(inicial);
  const { resultado, pendiente, correr } = useAccion();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        correr(() => (campo === "pedido" ? actualizarPedido(servicioId, valor) : actualizarOrdenVenta(servicioId, valor)));
      }}
    >
      <label htmlFor={id} className={ETIQUETA}>
        {etiqueta}
      </label>
      <div className="flex gap-2">
        <input id={id} value={valor} onChange={(e) => setValor(e.target.value)} className={CAMPO} maxLength={60} disabled={pendiente} />
        <button type="submit" className={`${BOTON_SECUNDARIO} shrink-0`} disabled={pendiente || valor === inicial}>
          {pendiente ? <Girando /> : "Guardar"}
        </button>
      </div>
      <Mensaje r={resultado} />
    </form>
  );
}

/** Texto obligatorio de 30+ caracteres con fotos opcionales (comment_modal de FlutterFlow). */
function TextoConFotos({
  etiqueta,
  boton,
  consecutivo,
  peligro,
  onEnviar,
  conFotos = true,
}: {
  etiqueta: string;
  boton: string;
  consecutivo: string;
  peligro?: boolean;
  onEnviar: (texto: string, documentos: string[]) => Promise<Resultado>;
  conFotos?: boolean;
}) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const [fotos, setFotos] = useState<ArchivoSubido[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const { resultado, pendiente, correr } = useAccion();
  const largo = texto.trim().length;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        correr(
          () => onEnviar(texto, fotos.map((f) => f.url)),
          (r) => {
            if (r.ok) {
              setTexto("");
              setFotos([]);
            }
          },
        );
      }}
    >
      <label htmlFor={id} className={ETIQUETA}>
        {etiqueta}
      </label>
      <textarea id={id} value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} className={AREA_TEXTO} disabled={pendiente} />
      <p className={`text-xs tabular-nums ${largo >= MINIMO_OBSERVACION ? "text-success" : "text-texto-suave"}`}>
        {largo} de {MINIMO_OBSERVACION} caracteres mínimos
      </p>
      {conFotos && (
        <>
          <button type="button" onClick={() => entrada.current?.click()} className={`${BOTON_SECUNDARIO} self-start`} disabled={pendiente || subiendo}>
            {subiendo ? <Girando /> : <ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />}
            Adjuntar fotos o PDF
          </button>
          <input
            ref={entrada}
            type="file"
            accept="image/*,application/pdf"
            multiple
            hidden
            onChange={async (e) => {
              const lista = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (!lista.length) return;
              setSubiendo(true);
              const r = await subirArchivos(consecutivo, lista);
              setFotos((f) => [...f, ...r.subidos]);
              setErrorFoto(r.error);
              setSubiendo(false);
            }}
          />
          {errorFoto && <p className="text-sm text-danger">{errorFoto}</p>}
          {fotos.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {fotos.map((f) => (
                <li key={f.url} className="flex items-center gap-2 rounded-sm border border-borde pl-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{f.nombre}</span>
                  <button type="button" onClick={() => setFotos((l) => l.filter((x) => x.url !== f.url))} className="flex h-11 w-11 items-center justify-center text-texto-suave hover:text-danger" aria-label={`Quitar ${f.nombre}`}>
                    <X size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <Mensaje r={resultado} />
      <button type="submit" className={`${peligro ? BOTON_PELIGRO : BOTON_PRIMARIO} self-start`} disabled={pendiente || subiendo}>
        {pendiente && <Girando />}
        {boton}
      </button>
    </form>
  );
}

export function AgregarObservacion({ servicioId, consecutivo }: { servicioId: number; consecutivo: string }) {
  return (
    <TextoConFotos
      etiqueta="Agregar observación"
      boton="Guardar observación"
      consecutivo={consecutivo}
      onEnviar={(t, d) => agregarObservacion(servicioId, t, d)}
    />
  );
}

/** Se abre con un botón para no ocupar la pantalla. */
function Desplegable({ boton, peligro, children }: { boton: string; peligro?: boolean; children: (cerrar: () => void) => React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  if (!abierto)
    return (
      <button type="button" className={`${peligro ? BOTON_PELIGRO : BOTON_SECUNDARIO} self-start`} onClick={() => setAbierto(true)}>
        {boton}
      </button>
    );
  return (
    <div className="flex flex-col gap-3 rounded-sm border border-borde bg-superficie-suave p-4">
      {children(() => setAbierto(false))}
      <button type="button" className="h-11 self-start rounded-sm px-3 text-sm font-medium text-texto hover:bg-navy-50" onClick={() => setAbierto(false)}>
        Cancelar
      </button>
    </div>
  );
}

export function CancelarVisita({ servicioId, visitaId, consecutivo }: { servicioId: number; visitaId: number; consecutivo: string }) {
  return (
    <Desplegable boton="Cancelar visita" peligro>
      {() => (
        <TextoConFotos
          etiqueta="Motivo de la cancelación"
          boton="Cancelar la visita"
          peligro
          conFotos={false}
          consecutivo={consecutivo}
          onEnviar={(t) => cancelarVisita(servicioId, visitaId, t)}
        />
      )}
    </Desplegable>
  );
}

export function CerrarServicio({ servicioId, consecutivo }: { servicioId: number; consecutivo: string }) {
  return (
    <Desplegable boton="Cerrar servicio" peligro>
      {() => (
        <TextoConFotos
          etiqueta="Observación de cierre"
          boton="Cerrar el servicio"
          peligro
          consecutivo={consecutivo}
          onEnviar={(t, d) => cerrarServicio(servicioId, t, d)}
        />
      )}
    </Desplegable>
  );
}

export function AplicaTecnico({ servicioId, valor, editable }: { servicioId: number; valor: boolean; editable: boolean }) {
  const { resultado, pendiente, correr } = useAccion();
  return (
    <div className="flex flex-col gap-2">
      <label className="flex min-h-11 items-center gap-3 text-sm text-texto">
        <input
          type="checkbox"
          role="switch"
          checked={valor}
          disabled={!editable || pendiente}
          onChange={(e) => correr(() => cambiarAplicaTecnico(servicioId, e.target.checked))}
          className="h-5 w-5 accent-navy-700"
        />
        {valor ? "Sí aplica técnico" : "No aplica técnico"}
        {pendiente && <Girando />}
      </label>
      <Mensaje r={resultado} />
    </div>
  );
}

export function AgendarTecnico({ servicioId, tecnicos }: { servicioId: number; tecnicos: { id: number; nombre: string }[] }) {
  const id = useId();
  const [tecnico, setTecnico] = useState("");
  const { resultado, pendiente, correr } = useAccion();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (tecnico) correr(() => agendarSinFecha(servicioId, Number(tecnico)));
      }}
    >
      <label htmlFor={id} className={ETIQUETA}>
        Técnico
      </label>
      <select id={id} value={tecnico} onChange={(e) => setTecnico(e.target.value)} className={CAMPO} disabled={pendiente}>
        <option value="">Elige el técnico</option>
        {tecnicos.map((t) => (
          <option key={t.id} value={t.id}>
            {t.nombre}
          </option>
        ))}
      </select>
      <Mensaje r={resultado} />
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={pendiente || !tecnico}>
        {pendiente && <Girando />}
        Agendar técnico sin fecha
      </button>
    </form>
  );
}

export function DecisionLogistica({ servicioId, decision }: { servicioId: number; decision: string | null }) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const { resultado, pendiente, correr } = useAccion();
  const etiquetaDocumento =
    decision === "Quiere Nota Credito y Dinero" ? "Número de nota crédito" : "Número del documento de devolución";
  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={id} className={ETIQUETA}>
        {etiquetaDocumento} (para aprobar) u observación (para rechazar)
      </label>
      <input id={id} value={texto} onChange={(e) => setTexto(e.target.value)} className={CAMPO} disabled={pendiente} maxLength={500} />
      <Mensaje r={resultado} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" className={BOTON_PRIMARIO} disabled={pendiente} onClick={() => correr(() => decidirLogistica(servicioId, true, texto))}>
          Aprobar
        </button>
        <button type="button" className={BOTON_PELIGRO} disabled={pendiente} onClick={() => correr(() => decidirLogistica(servicioId, false, texto))}>
          Rechazar
        </button>
      </div>
    </div>
  );
}

export function DecisionDirector({ servicioId }: { servicioId: number }) {
  const { resultado, pendiente, correr } = useAccion();
  return (
    <div className="flex flex-col gap-3">
      <Mensaje r={resultado} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" className={BOTON_PRIMARIO} disabled={pendiente} onClick={() => correr(() => decidirDirector(servicioId, true))}>
          Aprobar
        </button>
        <button type="button" className={BOTON_PELIGRO} disabled={pendiente} onClick={() => correr(() => decidirDirector(servicioId, false))}>
          Rechazar
        </button>
      </div>
    </div>
  );
}

export function AsesorMac({
  servicioId,
  actual,
  asesores,
}: {
  servicioId: number;
  actual: number | null;
  asesores: { id: number; nombre: string }[];
}) {
  const id = useId();
  const [valor, setValor] = useState(actual === null ? "" : String(actual));
  const { resultado, pendiente, correr } = useAccion();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        correr(() => asignarAsesorMac(servicioId, valor ? Number(valor) : null));
      }}
    >
      <label htmlFor={id} className={ETIQUETA}>
        Asesor mac
      </label>
      <div className="flex gap-2">
        <select id={id} value={valor} onChange={(e) => setValor(e.target.value)} className={CAMPO} disabled={pendiente}>
          <option value="">Sin asesor</option>
          {asesores.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre}
            </option>
          ))}
        </select>
        <button type="submit" className={`${BOTON_SECUNDARIO} shrink-0`} disabled={pendiente}>
          {pendiente ? <Girando /> : "Guardar"}
        </button>
      </div>
      <Mensaje r={resultado} />
    </form>
  );
}

export function BorrarServicio({ servicioId, consecutivo }: { servicioId: number; consecutivo: string }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  if (!confirmar)
    return (
      <button type="button" className={`${BOTON_PELIGRO} self-start`} onClick={() => setConfirmar(true)}>
        <Trash2 size={16} aria-hidden="true" />
        Eliminar servicio
      </button>
    );
  return (
    <div className="flex flex-col gap-3 rounded-sm border border-danger/30 bg-danger/5 p-4">
      <p className="text-sm text-texto">¿Eliminar el servicio {consecutivo}? Esta acción no se puede deshacer.</p>
      {error && <p className="text-sm font-medium text-danger">{error}</p>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" className={BOTON_SECUNDARIO} onClick={() => setConfirmar(false)} disabled={pendiente}>
          No eliminar
        </button>
        <button
          type="button"
          className={BOTON_PELIGRO}
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              const r = await borrarServicio(servicioId);
              if (r.ok) router.push("/servicios");
              else setError(r.error);
            })
          }
        >
          {pendiente && <Girando />}
          Sí, eliminar
        </button>
      </div>
    </div>
  );
}

export function AccionesComentario({
  comentarioId,
  texto,
  puedeEditar,
  puedeBorrar,
}: {
  comentarioId: number;
  texto: string;
  puedeEditar: boolean;
  puedeBorrar: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(texto);
  const { resultado, pendiente, correr } = useAccion();
  if (editando) {
    return (
      <form
        className="mt-2 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          correr(() => editarComentario(comentarioId, valor), (r) => r.ok && setEditando(false));
        }}
      >
        <textarea value={valor} onChange={(e) => setValor(e.target.value)} rows={4} className={AREA_TEXTO} aria-label="Editar comentario" />
        <Mensaje r={resultado} />
        <div className="flex gap-2">
          <button type="submit" className={BOTON_PRIMARIO} disabled={pendiente}>
            Guardar
          </button>
          <button type="button" className={BOTON_SECUNDARIO} onClick={() => setEditando(false)}>
            Cancelar
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {puedeEditar && (
        <button type="button" onClick={() => setEditando(true)} className="inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-navy-700 hover:bg-navy-50">
          <Pencil size={15} aria-hidden="true" />
          Editar
        </button>
      )}
      {puedeBorrar && (
        <button
          type="button"
          disabled={pendiente}
          onClick={() => {
            if (window.confirm("¿Borrar este comentario?")) correr(() => borrarComentario(comentarioId));
          }}
          className="inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-danger hover:bg-danger/10"
        >
          <Trash2 size={15} aria-hidden="true" />
          Borrar
        </button>
      )}
      {resultado && !resultado.ok && <Mensaje r={resultado} />}
    </div>
  );
}
