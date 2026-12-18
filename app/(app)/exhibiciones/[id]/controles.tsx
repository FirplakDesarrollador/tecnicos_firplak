"use client";

import { describirFalloSubida } from "@/lib/errores-subida";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Check, ImageIcon, LoaderCircle, Plus, Search, Trash2 } from "lucide-react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, ETIQUETA, MENSAJE_ERROR, MENSAJE_EXITO } from "@/app/componentes/estilos";
import { BUCKET_EXHIBICIONES, esMueble, type DatosSala, type Sala } from "@/lib/exhibiciones";
import { createClient } from "@/lib/supabase/client";
import { TAMANO_MAXIMO_ARCHIVO } from "@/lib/visitas";
import type { ProductoSala } from "@/lib/datos/exhibiciones";
import { Documentos } from "../../componentes/detalle-visita";
import { marcaMicros, reducirImagen } from "../../componentes/subida";
import {
  agregarFotosSala,
  agregarProductoSala,
  buscarProductosSala,
  cambiarMuebleMarcado,
  guardarSala,
  quitarFotoSala,
  quitarProductoSala,
  type ProductoCatalogo,
  type Resultado,
} from "../acciones";

function Aviso({ r }: { r: Resultado | null }) {
  if (!r) return null;
  return r.ok ? <p role="status" className={MENSAJE_EXITO}>{r.mensaje}</p> : <p role="alert" className={MENSAJE_ERROR}>{r.error}</p>;
}

const Girando = () => <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />;

type Opcion = { id: number; nombre: string };

const POP: { id: keyof DatosSala; texto: string }[] = [
  { id: "popBanos", texto: "POP Baños" },
  { id: "popCocinas", texto: "POP Cocinas" },
  { id: "popHidros", texto: "POP Hidros" },
  { id: "popLabores", texto: "POP Labores" },
  { id: "popNoAplica", texto: "POP No aplica" },
  { id: "permiteExhibir", texto: "Permite exhibir" },
];

export function FormularioSala({
  sala,
  ciudades,
  asesores,
  cambiaAsesor,
}: {
  sala: Sala;
  ciudades: Opcion[];
  asesores: Opcion[];
  cambiaAsesor: boolean;
}) {
  const id = useId();
  const [d, setD] = useState<DatosSala>({
    nombre: sala.nombre ?? "",
    contacto: sala.nombre_contacto ?? "",
    telefono: sala.telefono ?? "",
    direccion: sala.direccion ?? "",
    nit: sala.nit ?? "",
    ciudadId: sala.ciudad_id,
    activo: sala.activo === true,
    popBanos: sala.pop_banos === true,
    popCocinas: sala.pop_cocinas === true,
    popLabores: sala.pop_labores === true,
    popHidros: sala.pop_hidros === true,
    popNoAplica: sala.pop_no_aplica === true,
    permiteExhibir: sala.permite_exhibir === true,
    asesorId: sala.asesor_id,
  });
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();
  const router = useRouter();
  const errores = resultado && !resultado.ok ? (resultado.campos ?? {}) : {};
  const texto = (campo: "nombre" | "contacto" | "telefono" | "direccion" | "nit", etiqueta: string, tipo = "text") => (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${id}-${campo}`} className={ETIQUETA}>{etiqueta}</label>
      <input
        id={`${id}-${campo}`}
        type={tipo}
        value={d[campo]}
        onChange={(e) => setD({ ...d, [campo]: e.target.value })}
        aria-invalid={errores[campo] ? true : undefined}
        className={CAMPO}
        disabled={pendiente}
      />
      {errores[campo] && <p className="text-sm text-danger">{errores[campo]}</p>}
    </div>
  );
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await guardarSala(sala.id, d);
          setResultado(r);
          if (r.ok) router.refresh();
        });
      }}
    >
      {texto("nombre", "Nombre de la sala")}
      {texto("nit", "NIT")}
      {texto("contacto", "Persona de contacto")}
      {texto("telefono", "Teléfono", "tel")}
      {texto("direccion", "Dirección")}
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-ciudad`} className={ETIQUETA}>Ciudad</label>
        <select
          id={`${id}-ciudad`}
          value={d.ciudadId ?? ""}
          onChange={(e) => setD({ ...d, ciudadId: e.target.value ? Number(e.target.value) : null })}
          aria-invalid={errores.ciudadId ? true : undefined}
          className={CAMPO}
          disabled={pendiente}
        >
          <option value="">Elige una ciudad</option>
          {ciudades.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </select>
        {errores.ciudadId && <p className="text-sm text-danger">{errores.ciudadId}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-asesor`} className={ETIQUETA}>Asesor(a) comercial</label>
        {cambiaAsesor ? (
          <select
            id={`${id}-asesor`}
            value={d.asesorId ?? ""}
            onChange={(e) => setD({ ...d, asesorId: e.target.value ? Number(e.target.value) : null })}
            className={CAMPO}
            disabled={pendiente}
          >
            <option value="">Sin asesor</option>
            {asesores.map((a) => (
              <option key={a.id} value={a.id}>{a.nombre}</option>
            ))}
          </select>
        ) : (
          <p id={`${id}-asesor`} className="text-[0.9375rem] text-texto">{sala.asesor_comercial_nombre ?? "Sin asesor"}</p>
        )}
      </div>
      <fieldset className="flex flex-col gap-1">
        <legend className={`${ETIQUETA} mb-1`}>Material y exhibición</legend>
        <label className="flex min-h-11 items-center gap-3 text-sm text-texto">
          <input type="checkbox" checked={d.activo} onChange={(e) => setD({ ...d, activo: e.target.checked })} className="h-5 w-5 accent-navy-700" disabled={pendiente} />
          Sala activa
        </label>
        {POP.map((p) => (
          <label key={p.id} className="flex min-h-11 items-center gap-3 text-sm text-texto">
            <input
              type="checkbox"
              checked={d[p.id] === true}
              onChange={(e) => setD({ ...d, [p.id]: e.target.checked })}
              className="h-5 w-5 accent-navy-700"
              disabled={pendiente}
            />
            {p.texto}
          </label>
        ))}
      </fieldset>
      <Aviso r={resultado} />
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={pendiente}>
        {pendiente && <Girando />}
        Guardar cambios
      </button>
    </form>
  );
}

export function ProductosSala({ salaId, productos }: { salaId: number; productos: ProductoSala[] }) {
  const router = useRouter();
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();
  const correr = (f: () => Promise<Resultado>) =>
    iniciar(async () => {
      const r = await f();
      setResultado(r);
      if (r.ok) router.refresh();
    });
  return (
    <div className="flex flex-col gap-3">
      {productos.length === 0 ? (
        <p className="text-sm text-texto-suave">La sala no tiene productos registrados.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-borde">
          {productos.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:gap-3">
              <div className="min-w-0 flex-1">
                <p className={`text-[0.9375rem] ${p.producto_sku ? "text-texto" : "text-danger"}`}>{p.producto_descripcion ?? "Producto sin SKU"}</p>
                <p className="text-xs text-texto-suave">{[p.producto_sku ?? "Sin SKU", p.producto_grupo, p.mueble_marcado ? "Marca Firplak" : null].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => {
                    const texto = p.mueble_marcado ? "¿Quitar la marca Firplak de este mueble?" : "¿El mueble tiene la marca Firplak?";
                    if (window.confirm(texto)) correr(() => cambiarMuebleMarcado(salaId, p.id));
                  }}
                  className="inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-navy-700 hover:bg-navy-50"
                >
                  <Check size={15} aria-hidden="true" />
                  {p.mueble_marcado ? "Quitar marca" : "Marcar"}
                </button>
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => {
                    if (window.confirm("¿Quitar este producto de la sala?")) correr(() => quitarProductoSala(salaId, p.id));
                  }}
                  className="inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-danger hover:bg-danger/10"
                >
                  <Trash2 size={15} aria-hidden="true" />
                  Quitar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Aviso r={resultado} />
      <AgregarProducto salaId={salaId} />
    </div>
  );
}

function AgregarProducto({ salaId }: { salaId: number }) {
  const id = useId();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<ProductoCatalogo[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();

  useEffect(() => {
    if (!abierto || texto.trim().length < 2) return;
    let vigente = true;
    const t = setTimeout(async () => {
      setBuscando(true);
      const r = await buscarProductosSala(salaId, texto);
      if (!vigente) return;
      setBuscando(false);
      if ("error" in r) setError(r.error);
      else {
        setError(null);
        setResultados(r);
      }
    }, 350);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [abierto, texto, salaId]);

  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} className={`${BOTON_SECUNDARIO} self-start`}>
        <Plus size={18} aria-hidden="true" className="text-sage-700" />
        Agregar producto
      </button>
    );
  return (
    <div className="flex flex-col gap-3 rounded-sm border border-borde bg-superficie-suave p-4">
      <label htmlFor={id} className={ETIQUETA}>Buscar producto por nombre, SKU o grupo</label>
      <div className="relative">
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-suave" />
        <input id={id} type="search" value={texto} onChange={(e) => setTexto(e.target.value)} className={`${CAMPO} pl-10`} autoFocus />
      </div>
      {buscando && <p className="text-sm text-texto-suave">Buscando…</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
      {texto.trim().length >= 2 && !buscando && resultados.length === 0 && !error && (
        <p className="text-sm text-texto-suave">Ningún producto coincide o ya están en la sala.</p>
      )}
      {resultados.length > 0 && (
        <ul className="flex max-h-80 flex-col divide-y divide-borde overflow-y-auto rounded-sm border border-borde bg-superficie">
          {resultados.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => {
                  const marcado = esMueble(p.nombre) ? window.confirm("¿El mueble tiene la marca de Firplak? Acepta para Sí, Cancelar para No.") : false;
                  iniciar(async () => {
                    const r = await agregarProductoSala(salaId, p.id, marcado);
                    setResultado(r);
                    if (r.ok) {
                      setResultados((l) => l.filter((x) => x.id !== p.id));
                      router.refresh();
                    }
                  });
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-navy-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-texto">{p.nombre}</span>
                  <span className="block text-xs text-texto-suave">{[p.sku, p.grupo].filter(Boolean).join(" · ")}</span>
                </span>
                <Plus size={16} aria-hidden="true" className="shrink-0 text-sage-700" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Aviso r={resultado} />
      <button type="button" onClick={() => setAbierto(false)} className="h-11 self-start rounded-sm px-3 text-sm font-medium text-texto hover:bg-navy-50">
        Cerrar
      </button>
    </div>
  );
}

export function FotosSala({ salaId, fotos }: { salaId: number; fotos: string[] }) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      {fotos.length === 0 ? (
        <p className="text-sm text-texto-suave">No hay fotos ni videos de la sala.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {fotos.map((url, i) => (
            <li key={`${url}-${i}`} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Documentos urls={[url]} />
              </div>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => {
                  if (window.confirm("¿Eliminar este archivo de la sala?")) iniciar(async () => {
                    const r = await quitarFotoSala(salaId, url);
                    setResultado(r);
                    if (r.ok) router.refresh();
                  });
                }}
                className="flex h-11 w-11 items-center justify-center rounded-sm text-danger hover:bg-danger/10"
                aria-label={`Eliminar el archivo ${i + 1}`}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Aviso r={resultado} />
      <button type="button" onClick={() => entrada.current?.click()} className={`${BOTON_SECUNDARIO} self-start`} disabled={pendiente}>
        {pendiente ? <Girando /> : <ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />}
        Subir fotos o videos
      </button>
      <input
        ref={entrada}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(e) => {
          const lista = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!lista.length) return;
          iniciar(async () => {
            const supabase = createClient();
            const urls: string[] = [];
            try {
              for (const archivo of lista) {
                const esImagen = archivo.type.startsWith("image/");
                const cuerpo = esImagen ? await reducirImagen(archivo) : archivo;
                if (cuerpo.size > TAMANO_MAXIMO_ARCHIVO) throw new Error(`"${archivo.name}" pesa más de 50 MB.`);
                const ext = esImagen ? "jpg" : (archivo.name.split(".").pop() ?? "mp4").replace(/[^\w]/g, "");
                const ruta = `salas/${salaId}/${marcaMicros()}.${ext}`;
                const { error } = await supabase.storage
                  .from(BUCKET_EXHIBICIONES)
                  .upload(ruta, cuerpo, { contentType: esImagen ? "image/jpeg" : archivo.type || undefined, upsert: false });
                if (error) throw new Error(describirFalloSubida(archivo.name, error).error);
                urls.push(supabase.storage.from(BUCKET_EXHIBICIONES).getPublicUrl(ruta).data.publicUrl);
              }
            } catch (err) {
              setResultado({ ok: false, error: err instanceof Error && err.message !== "imagen" ? err.message : "No se pudo leer el archivo." });
            }
            if (urls.length) {
              const r = await agregarFotosSala(salaId, urls);
              setResultado(r);
              if (r.ok) router.refresh();
            }
          });
        }}
      />
    </div>
  );
}
