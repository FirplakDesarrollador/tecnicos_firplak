"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  CircleAlert,
  CircleCheck,
  ImageIcon,
  LoaderCircle,
  MapPin,
  Minus,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  AREA_TEXTO,
  BOTON_PRIMARIO,
  BOTON_SECUNDARIO,
  CAMPO,
  ETIQUETA,
  MENSAJE_ERROR,
  MENSAJE_EXITO,
} from "@/app/componentes/estilos";
import {
  CANALES_VENTA,
  DECISIONES_CLIENTE,
  GRUPOS_PRODUCTO,
  MINIMO_OBSERVACIONES,
  TIPOS_SERVICIO,
  armarConsecutivo,
  esFacturadoForzado,
  permiteFacturado,
  requiereClienteFinal,
  requiereDecisionCliente,
  requiereRepuestos,
  textoTipoServicio,
} from "@/lib/solicitud";
import { subirArchivos, type ArchivoSubido } from "../componentes/subida";
import {
  buscarClientesFinales,
  buscarLugares,
  buscarProductos,
  buscarRepuestos,
  crearClienteFinal,
  crearSolicitud,
  listarCiudades,
  type Ciudad,
  type ClienteFinal,
  type Lugar,
  type ProductoOpcion,
  type RepuestoOpcion,
} from "./acciones";

export type Elegido = { id: number; nombre: string; detalle: string; cantidad: number };

/** Valores con que abre el formulario (p. ej. "Solicitar mantenimiento" desde una sala). */
export type InicialSolicitud = {
  tipo: string;
  canal: string;
  observaciones: string;
  lugar?: Lugar;
  productos: Elegido[];
  /** Solicitud de cliente (solicitudes_clientes) que se convierte en este servicio. */
  solicitudId?: number;
};

/** Espera a que la persona deje de escribir antes de buscar. */
function useDemorado<T>(valor: T, ms = 350): T {
  const [demorado, setDemorado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setDemorado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return demorado;
}

function Seccion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
      <h2 className="text-base font-medium text-texto-fuerte">{titulo}</h2>
      {ayuda && <p className="mt-1 text-sm text-texto-suave">{ayuda}</p>}
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function FormularioSolicitud({
  numero,
  nombres,
  apellidos,
  inicial,
}: {
  numero: number;
  nombres: string;
  apellidos: string;
  inicial?: InicialSolicitud;
}) {
  const id = useId();
  const [tipo, setTipo] = useState(inicial?.tipo ?? "");
  const [canal, setCanal] = useState(inicial?.canal ?? "");
  const [numeroPedido, setNumeroPedido] = useState("");
  const [facturadoElegido, setFacturadoElegido] = useState(false);
  const [decision, setDecision] = useState("");
  const [aplicaCliente, setAplicaCliente] = useState(false);
  const [lugar, setLugar] = useState<Lugar | null>(inicial?.lugar ?? null);
  const [cliente, setCliente] = useState<ClienteFinal | null>(null);
  const [productos, setProductos] = useState<Elegido[]>(inicial?.productos ?? []);
  const [repuestos, setRepuestos] = useState<Elegido[]>([]);
  const [observaciones, setObservaciones] = useState(inicial?.observaciones ?? "");
  const [adjuntos, setAdjuntos] = useState<ArchivoSubido[]>([]);
  const [soportes, setSoportes] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [creado, setCreado] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const fotos = useRef<HTMLInputElement>(null);
  const resumen = useRef<HTMLDivElement>(null);

  const ecommerce = canal === "canal_propio_ecommerce";
  const facturado = esFacturadoForzado(tipo) || (permiteFacturado(tipo) && facturadoElegido);
  const pideCliente = requiereClienteFinal(canal, aplicaCliente);
  const pideRepuestos = requiereRepuestos(tipo);
  const consecutivo = tipo ? armarConsecutivo({ nombres, apellidos, tipo, numero, facturado }) : null;
  const ocupado = pendiente || subiendo;
  const conAdjuntos = adjuntos.length > 0;

  async function subir(lista: FileList | null) {
    if (!lista?.length || !consecutivo) return;
    setSubiendo(true);
    const r = await subirArchivos(consecutivo, Array.from(lista));
    setAdjuntos((a) => [...a, ...r.subidos]);
    if (r.error) setErrores([r.error]);
    setSubiendo(false);
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    iniciar(async () => {
      const r = await crearSolicitud({
        numero,
        tipo: tipo || null,
        canal: canal || null,
        numeroPedido,
        facturado,
        decisionCliente: requiereDecisionCliente(tipo) && decision ? decision : null,
        aplicaClienteFinal: aplicaCliente,
        lugarId: ecommerce ? null : (lugar?.id ?? null),
        clienteFinalId: pideCliente ? (cliente?.id ?? null) : null,
        productos: productos.map((p) => ({ id: p.id, cantidad: p.cantidad })),
        repuestos: pideRepuestos ? repuestos.map((p) => ({ id: p.id, cantidad: p.cantidad })) : [],
        observaciones,
        adjuntos: adjuntos.map((a) => a.url),
        soportesPago: soportes,
        solicitudId: inicial?.solicitudId ?? null,
      });
      if (r.ok) {
        setErrores([]);
        setCreado(r.consecutivo);
      } else {
        setErrores(r.errores);
      }
      requestAnimationFrame(() => resumen.current?.focus());
    });
  }

  if (creado) {
    return (
      <div ref={resumen} tabIndex={-1} className="mt-6 flex flex-col gap-4 outline-none">
        <p role="status" className={MENSAJE_EXITO}>
          <CircleCheck size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          Creaste el servicio {creado}.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/" className={BOTON_PRIMARIO}>
            Ir al inicio
          </Link>
          <button type="button" className={BOTON_SECUNDARIO} onClick={() => window.location.reload()}>
            Solicitar otro servicio
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="mt-6 flex flex-col gap-4">
      <Seccion titulo="Servicio">
        <p className="text-sm text-texto">
          Consecutivo:{" "}
          <span className="font-medium tabular-nums">{consecutivo ?? "se arma al elegir el tipo"}</span>
        </p>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-tipo`} className={ETIQUETA}>
            Tipo de servicio
          </label>
          <select
            id={`${id}-tipo`}
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className={CAMPO}
            disabled={ocupado || conAdjuntos}
          >
            <option value="">Elige el tipo</option>
            {TIPOS_SERVICIO.map((t) => (
              <option key={t} value={t}>
                {textoTipoServicio(t)}
              </option>
            ))}
          </select>
          {conAdjuntos && (
            <p className="text-xs text-texto-suave">Para cambiar el tipo, quita primero las fotos adjuntas.</p>
          )}
        </div>
        {permiteFacturado(tipo) && !esFacturadoForzado(tipo) && (
          <label className="flex min-h-11 items-center gap-3 text-sm text-texto">
            <input
              type="checkbox"
              checked={facturadoElegido}
              onChange={(e) => setFacturadoElegido(e.target.checked)}
              disabled={ocupado || conAdjuntos}
              className="h-5 w-5 accent-navy-700"
            />
            Es un servicio facturado
          </label>
        )}
        {requiereDecisionCliente(tipo) && (
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-decision`} className={ETIQUETA}>
              Decisión del cliente
            </label>
            <select id={`${id}-decision`} value={decision} onChange={(e) => setDecision(e.target.value)} className={CAMPO}>
              <option value="">No aplica</option>
              {DECISIONES_CLIENTE.map((d) => (
                <option key={d} value={d}>
                  {d === "Acepta Reposicion" ? "Acepta reposición" : "Quiere nota crédito y dinero"}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-canal`} className={ETIQUETA}>
            Canal de venta
          </label>
          <select id={`${id}-canal`} value={canal} onChange={(e) => setCanal(e.target.value)} className={CAMPO} disabled={ocupado}>
            <option value="">Elige el canal</option>
            {CANALES_VENTA.map((c) => (
              <option key={c.valor} value={c.valor}>
                {c.texto}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-pedido`} className={ETIQUETA}>
            Número de pedido (opcional)
          </label>
          <input
            id={`${id}-pedido`}
            value={numeroPedido}
            onChange={(e) => setNumeroPedido(e.target.value)}
            className={CAMPO}
            inputMode="text"
            maxLength={40}
            disabled={ocupado}
          />
        </div>
      </Seccion>

      {!ecommerce && (
        <Seccion titulo="Cliente o sala" ayuda="Busca por nombre del cliente, NIT o dirección.">
          <BuscadorLugar elegido={lugar} onElegir={setLugar} deshabilitado={ocupado} />
        </Seccion>
      )}

      <Seccion titulo="Cliente final">
        {!ecommerce && (
          <label className="flex min-h-11 items-center gap-3 text-sm text-texto">
            <input
              type="checkbox"
              checked={aplicaCliente}
              onChange={(e) => setAplicaCliente(e.target.checked)}
              disabled={ocupado}
              className="h-5 w-5 accent-navy-700"
            />
            El servicio se presta a un cliente final
          </label>
        )}
        {pideCliente ? (
          <BuscadorClienteFinal elegido={cliente} onElegir={setCliente} deshabilitado={ocupado} />
        ) : (
          <p className="text-sm text-texto-suave">No aplica para este servicio.</p>
        )}
      </Seccion>

      <Seccion titulo="Productos" ayuda="Elige el grupo y busca por nombre, SKU o color.">
        <SelectorProductos elegidos={productos} onCambiar={setProductos} deshabilitado={ocupado} />
      </Seccion>

      {pideRepuestos && (
        <Seccion titulo="Repuestos" ayuda="Este tipo de servicio necesita al menos un repuesto.">
          <SelectorRepuestos elegidos={repuestos} onCambiar={setRepuestos} deshabilitado={ocupado} />
        </Seccion>
      )}

      <Seccion titulo="Observaciones y fotos">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-obs`} className={ETIQUETA}>
            Comentarios sobre la prestación del servicio
          </label>
          <textarea
            id={`${id}-obs`}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            rows={5}
            className={AREA_TEXTO}
            disabled={ocupado}
            aria-describedby={`${id}-obs-conteo`}
          />
          <p
            id={`${id}-obs-conteo`}
            className={`text-xs tabular-nums ${observaciones.trim().length >= MINIMO_OBSERVACIONES ? "text-success" : "text-texto-suave"}`}
          >
            {observaciones.trim().length} de {MINIMO_OBSERVACIONES} caracteres mínimos
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            className={`${BOTON_SECUNDARIO} self-start`}
            onClick={() => fotos.current?.click()}
            disabled={ocupado || !consecutivo}
          >
            <ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
            Adjuntar fotos
          </button>
          {!consecutivo && <p className="text-xs text-texto-suave">Elige primero el tipo de servicio para adjuntar fotos.</p>}
          <input
            ref={fotos}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              void subir(e.target.files);
              e.target.value = "";
            }}
          />
          {subiendo && (
            <p aria-live="polite" className="flex items-center gap-2 text-sm text-texto">
              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
              Subiendo fotos…
            </p>
          )}
          {adjuntos.length > 0 && (
            <ul className="flex flex-col gap-2">
              {adjuntos.map((a) => (
                <li key={a.url} className="flex flex-wrap items-center gap-2 rounded-sm border border-borde bg-superficie-suave py-1 pl-3">
                  <span className="min-w-0 flex-1 truncate text-sm text-texto">{a.nombre}</span>
                  <label className="flex min-h-11 items-center gap-2 text-xs text-texto">
                    <input
                      type="checkbox"
                      checked={soportes.includes(a.url)}
                      onChange={(e) =>
                        setSoportes((s) => (e.target.checked ? [...s, a.url] : s.filter((x) => x !== a.url)))
                      }
                      className="h-4 w-4 accent-navy-700"
                    />
                    Soporte de pago
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjuntos((l) => l.filter((x) => x.url !== a.url));
                      setSoportes((s) => s.filter((x) => x !== a.url));
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-sm text-texto-suave hover:text-danger"
                    aria-label={`Quitar ${a.nombre}`}
                  >
                    <X size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Seccion>

      <div ref={resumen} tabIndex={-1} className="outline-none">
        {errores.length > 0 && (
          <div role="alert" className={MENSAJE_ERROR}>
            <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
            <div>
              <p>Revisa la solicitud:</p>
              <ul className="mt-1 list-disc pl-4 font-normal">
                {errores.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <button type="submit" className={`${BOTON_PRIMARIO} w-full sm:w-auto sm:self-start`} disabled={ocupado}>
        {pendiente && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
        {pendiente ? "Creando el servicio…" : "Solicitar servicio"}
      </button>
    </form>
  );
}

function TarjetaElegida({ titulo, lineas, onCambiar }: { titulo: string; lineas: (string | null)[]; onCambiar: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-sm border border-sage-300 bg-navy-50/40 p-3">
      <MapPin size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-texto">{titulo}</p>
        {lineas.filter(Boolean).map((l) => (
          <p key={l} className="text-sm text-texto-suave">
            {l}
          </p>
        ))}
      </div>
      <button type="button" onClick={onCambiar} className="h-11 shrink-0 rounded-sm px-3 text-sm font-medium text-navy-700 hover:bg-navy-50">
        Cambiar
      </button>
    </div>
  );
}

function CampoBusqueda({
  id,
  etiqueta,
  valor,
  onCambiar,
  buscando,
  deshabilitado,
  placeholder,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambiar: (v: string) => void;
  buscando: boolean;
  deshabilitado: boolean;
  placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ETIQUETA}>
        {etiqueta}
      </label>
      <div className="relative">
        <Search size={18} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-texto-suave" />
        <input
          id={id}
          type="search"
          value={valor}
          onChange={(e) => onCambiar(e.target.value)}
          className={`${CAMPO} pl-10`}
          placeholder={placeholder}
          disabled={deshabilitado}
          autoComplete="off"
        />
        {buscando && (
          <LoaderCircle size={18} aria-hidden="true" className="absolute top-1/2 right-3.5 -translate-y-1/2 animate-spin text-texto-suave" />
        )}
      </div>
    </div>
  );
}

function BuscadorLugar({
  elegido,
  onElegir,
  deshabilitado,
}: {
  elegido: Lugar | null;
  onElegir: (l: Lugar | null) => void;
  deshabilitado: boolean;
}) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const q = useDemorado(texto);
  const [resultados, setResultados] = useState<Lugar[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [buscando, iniciar] = useTransition();

  useEffect(() => {
    if (elegido || q.trim().length < 2) return;
    iniciar(async () => {
      const r = await buscarLugares(q);
      if ("error" in r) setError(r.error);
      else {
        setError(null);
        setResultados(r);
      }
    });
  }, [q, elegido]);

  if (elegido) {
    return (
      <TarjetaElegida
        titulo={elegido.nombre ?? elegido.cliente ?? "Sala sin nombre"}
        lineas={[elegido.cliente, [elegido.direccion, elegido.ciudad].filter(Boolean).join(", "), [elegido.contacto, elegido.telefono].filter(Boolean).join(" · ")]}
        onCambiar={() => onElegir(null)}
      />
    );
  }
  const corto = q.trim().length < 2;
  return (
    <>
      <CampoBusqueda id={id} etiqueta="Buscar cliente o sala" valor={texto} onCambiar={setTexto} buscando={buscando} deshabilitado={deshabilitado} />
      {error && <p className="text-sm text-danger">{error}</p>}
      {!corto && !buscando && resultados.length === 0 && !error && (
        <p className="text-sm text-texto-suave">No encontramos clientes ni salas con ese texto.</p>
      )}
      {!corto && resultados.length > 0 && (
        <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {resultados.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => onElegir(l)}
                className="w-full rounded-sm border border-borde px-3 py-2.5 text-left hover:border-sage-300 hover:bg-navy-50/50"
              >
                <span className="block text-sm font-medium text-texto">{l.nombre ?? l.cliente}</span>
                <span className="block text-xs text-texto-suave">
                  {[l.cliente, l.nit, l.direccion, l.ciudad].filter(Boolean).join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function BuscadorClienteFinal({
  elegido,
  onElegir,
  deshabilitado,
}: {
  elegido: ClienteFinal | null;
  onElegir: (c: ClienteFinal | null) => void;
  deshabilitado: boolean;
}) {
  const id = useId();
  const [por, setPor] = useState<"cedula" | "nombre">("cedula");
  const [texto, setTexto] = useState("");
  const q = useDemorado(texto);
  const [resultados, setResultados] = useState<ClienteFinal[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [buscando, iniciar] = useTransition();

  useEffect(() => {
    if (elegido || q.trim().length <= 3) return;
    iniciar(async () => {
      const r = await buscarClientesFinales(q, por);
      if ("error" in r) setError(r.error);
      else {
        setError(null);
        setResultados(r);
      }
    });
  }, [q, por, elegido]);

  if (elegido) {
    return (
      <TarjetaElegida
        titulo={elegido.contacto ?? "Cliente final"}
        lineas={[elegido.cedula ? `Cédula ${elegido.cedula}` : null, [elegido.direccion, elegido.ciudad].filter(Boolean).join(", "), elegido.telefono]}
        onCambiar={() => onElegir(null)}
      />
    );
  }
  if (creando) {
    return <CrearClienteFinal onCreado={(c) => { setCreando(false); onElegir(c); }} onCancelar={() => setCreando(false)} />;
  }
  const corto = q.trim().length <= 3;
  return (
    <>
      <fieldset className="flex gap-2">
        <legend className="sr-only">Buscar por</legend>
        {(["cedula", "nombre"] as const).map((o) => (
          <label key={o} className={`flex h-11 flex-1 cursor-pointer items-center justify-center rounded-sm border text-sm font-medium ${por === o ? "border-navy-700 bg-navy-700 text-white" : "border-borde-control text-texto"}`}>
            <input type="radio" name={`${id}-por`} value={o} checked={por === o} onChange={() => setPor(o)} className="sr-only" />
            {o === "cedula" ? "Por cédula" : "Por nombre"}
          </label>
        ))}
      </fieldset>
      <CampoBusqueda
        id={id}
        etiqueta={por === "cedula" ? "Cédula del cliente final" : "Nombre del cliente final"}
        valor={texto}
        onCambiar={setTexto}
        buscando={buscando}
        deshabilitado={deshabilitado}
        placeholder="Escribe al menos 4 caracteres"
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      {!corto && !buscando && resultados.length === 0 && !error && (
        <p className="text-sm text-texto-suave">No encontramos clientes finales con ese dato.</p>
      )}
      {!corto && resultados.length > 0 && (
        <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
          {resultados.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onElegir(c)} className="w-full rounded-sm border border-borde px-3 py-2.5 text-left hover:border-sage-300 hover:bg-navy-50/50">
                <span className="block text-sm font-medium text-texto">{c.contacto}</span>
                <span className="block text-xs text-texto-suave">{[c.cedula, c.ciudad, c.telefono].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className={`${BOTON_SECUNDARIO} self-start`} onClick={() => setCreando(true)} disabled={deshabilitado}>
        <UserPlus size={18} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
        Crear cliente final
      </button>
    </>
  );
}

function CrearClienteFinal({ onCreado, onCancelar }: { onCreado: (c: ClienteFinal) => void; onCancelar: () => void }) {
  const id = useId();
  const [ciudades, setCiudades] = useState<Ciudad[] | null>(null);
  const [datos, setDatos] = useState({ cedula: "", nombre: "", direccion: "", descripcionDireccion: "", telefono: "", correo: "", ciudadId: "" });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  useEffect(() => {
    void listarCiudades().then((r) => ("error" in r ? setError(r.error) : setCiudades(r)));
  }, []);

  const campo = (clave: keyof typeof datos, etiqueta: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${id}-${clave}`} className={ETIQUETA}>
        {etiqueta}
      </label>
      <input
        id={`${id}-${clave}`}
        value={datos[clave]}
        onChange={(e) => setDatos((d) => ({ ...d, [clave]: e.target.value }))}
        className={CAMPO}
        aria-invalid={errores[clave] ? true : undefined}
        disabled={pendiente}
        {...extra}
      />
      {errores[clave] && <p className="text-sm font-medium text-danger">{errores[clave]}</p>}
    </div>
  );

  function guardar() {
    iniciar(async () => {
      const r = await crearClienteFinal({ ...datos, ciudadId: datos.ciudadId ? Number(datos.ciudadId) : null });
      if (r.ok) onCreado(r.cliente);
      else {
        setErrores(r.errores);
        setError(r.error ?? null);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-sm border border-borde bg-superficie-suave p-4">
      <h3 className="text-sm font-medium text-texto-fuerte">Nuevo cliente final</h3>
      {campo("cedula", "Cédula", { inputMode: "numeric", maxLength: 12 })}
      {campo("nombre", "Nombre completo", { autoComplete: "off" })}
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-ciudad`} className={ETIQUETA}>
          Ciudad
        </label>
        <select
          id={`${id}-ciudad`}
          value={datos.ciudadId}
          onChange={(e) => setDatos((d) => ({ ...d, ciudadId: e.target.value }))}
          className={CAMPO}
          disabled={pendiente || !ciudades}
          aria-invalid={errores.ciudad ? true : undefined}
        >
          <option value="">{ciudades ? "Elige la ciudad" : "Cargando ciudades…"}</option>
          {ciudades?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.ciudad}
              {c.departamento ? `, ${c.departamento}` : ""}
            </option>
          ))}
        </select>
        {errores.ciudad && <p className="text-sm font-medium text-danger">{errores.ciudad}</p>}
      </div>
      {campo("direccion", "Dirección")}
      {campo("descripcionDireccion", "Indicaciones de la dirección (opcional)")}
      {campo("telefono", "Teléfono", { inputMode: "numeric", maxLength: 10, type: "tel" })}
      {campo("correo", "Correo electrónico", { type: "email", inputMode: "email" })}
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" className={BOTON_SECUNDARIO} onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </button>
        <button type="button" className={BOTON_PRIMARIO} onClick={guardar} disabled={pendiente}>
          {pendiente && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          Crear cliente final
        </button>
      </div>
    </div>
  );
}

function ListaElegidos({
  elegidos,
  onCambiar,
  vacio,
}: {
  elegidos: Elegido[];
  onCambiar: (l: Elegido[]) => void;
  vacio: string;
}) {
  if (elegidos.length === 0) return <p className="text-sm text-texto-suave">{vacio}</p>;
  const ajustar = (id: number, delta: number) =>
    onCambiar(elegidos.map((e) => (e.id === id ? { ...e, cantidad: Math.max(1, e.cantidad + delta) } : e)));
  return (
    <ul className="flex flex-col gap-2">
      {elegidos.map((e) => (
        <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-sm border border-borde p-2 pl-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-texto">{e.nombre}</p>
            <p className="text-xs text-texto-suave">{e.detalle}</p>
          </div>
          <div className="flex items-center">
            <button type="button" onClick={() => ajustar(e.id, -1)} className="flex h-11 w-11 items-center justify-center rounded-sm hover:bg-navy-50" aria-label={`Quitar una unidad de ${e.nombre}`}>
              <Minus size={16} aria-hidden="true" />
            </button>
            <span className="w-8 text-center text-sm tabular-nums" aria-label="Cantidad">
              {e.cantidad}
            </span>
            <button type="button" onClick={() => ajustar(e.id, 1)} className="flex h-11 w-11 items-center justify-center rounded-sm hover:bg-navy-50" aria-label={`Agregar una unidad de ${e.nombre}`}>
              <Plus size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => onCambiar(elegidos.filter((x) => x.id !== e.id))} className="flex h-11 w-11 items-center justify-center rounded-sm text-texto-suave hover:text-danger" aria-label={`Quitar ${e.nombre}`}>
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function agregar(lista: Elegido[], nuevo: Omit<Elegido, "cantidad">): Elegido[] {
  return lista.some((e) => e.id === nuevo.id)
    ? lista.map((e) => (e.id === nuevo.id ? { ...e, cantidad: e.cantidad + 1 } : e))
    : [...lista, { ...nuevo, cantidad: 1 }];
}

function Resultados<T extends { id: number }>({
  items,
  texto,
  onAgregar,
}: {
  items: T[];
  texto: (i: T) => { nombre: string; detalle: string };
  onAgregar: (i: T) => void;
}) {
  return (
    <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
      {items.map((i) => {
        const t = texto(i);
        return (
          <li key={i.id}>
            <button type="button" onClick={() => onAgregar(i)} className="flex w-full items-center gap-3 rounded-sm border border-borde px-3 py-2 text-left hover:border-sage-300 hover:bg-navy-50/50">
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-texto">{t.nombre}</span>
                <span className="block text-xs text-texto-suave">{t.detalle}</span>
              </span>
              <Plus size={18} aria-hidden="true" className="shrink-0 text-sage-700" />
              <span className="sr-only">Agregar</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function SelectorProductos({ elegidos, onCambiar, deshabilitado }: { elegidos: Elegido[]; onCambiar: (l: Elegido[]) => void; deshabilitado: boolean }) {
  const id = useId();
  const [grupo, setGrupo] = useState("");
  const [texto, setTexto] = useState("");
  const q = useDemorado(texto);
  const [items, setItems] = useState<ProductoOpcion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [buscando, iniciar] = useTransition();

  useEffect(() => {
    if (!grupo) return;
    iniciar(async () => {
      const r = await buscarProductos(grupo, q);
      if ("error" in r) setError(r.error);
      else {
        setError(null);
        setItems(r);
      }
    });
  }, [grupo, q]);

  return (
    <>
      <ListaElegidos elegidos={elegidos} onCambiar={onCambiar} vacio="Aún no agregas productos." />
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-grupo`} className={ETIQUETA}>
          Grupo de producto
        </label>
        <select id={`${id}-grupo`} value={grupo} onChange={(e) => setGrupo(e.target.value)} className={CAMPO} disabled={deshabilitado}>
          <option value="">Elige el grupo</option>
          {GRUPOS_PRODUCTO.map((g) => (
            <option key={g} value={g}>
              {g.charAt(0) + g.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
      </div>
      {grupo && (
        <>
          <CampoBusqueda id={`${id}-q`} etiqueta="Buscar producto" valor={texto} onCambiar={setTexto} buscando={buscando} deshabilitado={deshabilitado} />
          {error && <p className="text-sm text-danger">{error}</p>}
          {!buscando && items.length === 0 && !error && <p className="text-sm text-texto-suave">No hay productos con ese texto en este grupo.</p>}
          <Resultados
            items={items}
            texto={(p) => ({ nombre: p.nombre, detalle: [p.sku, p.detalle].filter(Boolean).join(" · ") })}
            onAgregar={(p) => onCambiar(agregar(elegidos, { id: p.id, nombre: p.nombre, detalle: p.sku }))}
          />
        </>
      )}
    </>
  );
}

function SelectorRepuestos({ elegidos, onCambiar, deshabilitado }: { elegidos: Elegido[]; onCambiar: (l: Elegido[]) => void; deshabilitado: boolean }) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const q = useDemorado(texto);
  const [items, setItems] = useState<RepuestoOpcion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [buscando, iniciar] = useTransition();

  useEffect(() => {
    if (q.trim().length < 2) return;
    iniciar(async () => {
      const r = await buscarRepuestos(q);
      if ("error" in r) setError(r.error);
      else {
        setError(null);
        setItems(r);
      }
    });
  }, [q]);

  return (
    <>
      <ListaElegidos elegidos={elegidos} onCambiar={onCambiar} vacio="Aún no agregas repuestos." />
      <CampoBusqueda id={id} etiqueta="Buscar repuesto" valor={texto} onCambiar={setTexto} buscando={buscando} deshabilitado={deshabilitado} placeholder="Nombre o SKU" />
      {error && <p className="text-sm text-danger">{error}</p>}
      {q.trim().length >= 2 && (
        <Resultados
          items={items}
          texto={(r) => ({ nombre: r.nombre, detalle: r.sku })}
          onAgregar={(r) => onCambiar(agregar(elegidos, { id: r.id, nombre: r.nombre, detalle: r.sku }))}
        />
      )}
    </>
  );
}
