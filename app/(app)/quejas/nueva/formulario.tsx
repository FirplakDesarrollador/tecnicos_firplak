"use client";

import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import { LoaderCircle, Minus, Plus, Search, X } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA, MENSAJE_ERROR, MENSAJE_EXITO } from "@/app/componentes/estilos";
import { CANALES_QUEJA, type ProductoQueja } from "@/lib/quejas";
import {
  buscarClientesQueja,
  buscarLugaresQueja,
  buscarProductosQueja,
  radicarQueja,
  type ClienteQueja,
  type LugarQueja,
} from "../acciones";

function useBusqueda<T>(texto: string, buscar: (q: string) => Promise<T[] | { error: string }>, minimo: number) {
  const [resultados, setResultados] = useState<T[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (texto.trim().length < minimo) return;
    let vigente = true;
    const t = setTimeout(async () => {
      const r = await buscar(texto);
      if (!vigente) return;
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
  }, [texto, buscar, minimo]);
  return { resultados: texto.trim().length < minimo ? [] : resultados, error };
}

function Buscador<T extends { id: number }>({
  etiqueta,
  ayuda,
  buscar,
  minimo,
  texto: textoDe,
  onElegir,
}: {
  etiqueta: string;
  ayuda: string;
  buscar: (q: string) => Promise<T[] | { error: string }>;
  minimo: number;
  texto: (x: T) => { titulo: string; detalle: string };
  onElegir: (x: T) => void;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const { resultados, error } = useBusqueda(q, buscar, minimo);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ETIQUETA}>{etiqueta}</label>
      <div className="relative">
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-suave" />
        <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={ayuda} className={`${CAMPO} pl-10`} />
      </div>
      {error && <p role="alert" className={MENSAJE_ERROR}>{error}</p>}
      {resultados.length > 0 && (
        <ul className="flex max-h-72 flex-col divide-y divide-borde overflow-y-auto rounded-sm border border-borde bg-superficie">
          {resultados.map((r) => {
            const t = textoDe(r);
            return (
              <li key={r.id}>
                <button type="button" onClick={() => { onElegir(r); setQ(""); }} className="block w-full px-3 py-2.5 text-left hover:bg-navy-50">
                  <span className="block text-sm text-texto">{t.titulo}</span>
                  <span className="block text-xs text-texto-suave">{t.detalle}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ListaProductos({ titulo, lista, setLista }: { titulo: string; lista: ProductoQueja[]; setLista: (f: (l: ProductoQueja[]) => ProductoQueja[]) => void }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-base font-medium text-texto-fuerte">{titulo}</legend>
      <Buscador<ProductoQueja & { id: number }>
        etiqueta="Buscar producto"
        ayuda="Nombre o SKU"
        minimo={2}
        buscar={buscarProductosQueja as (q: string) => Promise<(ProductoQueja & { id: number })[] | { error: string }>}
        texto={(p) => ({ titulo: p.nombre, detalle: p.sku })}
        onElegir={(p) => setLista((l) => (l.some((x) => x.id === p.id) ? l : [...l, p]))}
      />
      {lista.length > 0 && (
        <ul className="flex flex-col divide-y divide-borde rounded-sm border border-borde">
          {lista.map((p) => (
            <li key={p.id} className="flex items-center gap-2 px-3 py-2">
              <span className="min-w-0 flex-1 text-sm">
                <span className="block text-texto">{p.nombre}</span>
                <span className="block text-xs text-texto-suave">{p.sku}</span>
              </span>
              <button type="button" aria-label={`Restar uno a ${p.nombre}`} onClick={() => setLista((l) => l.map((x) => (x.id === p.id ? { ...x, cantidad: Math.max(1, x.cantidad - 1) } : x)))} className="flex h-11 w-11 items-center justify-center rounded-sm hover:bg-navy-50"><Minus size={16} aria-hidden="true" /></button>
              <span className="w-6 text-center tabular-nums">{p.cantidad}</span>
              <button type="button" aria-label={`Sumar uno a ${p.nombre}`} onClick={() => setLista((l) => l.map((x) => (x.id === p.id ? { ...x, cantidad: x.cantidad + 1 } : x)))} className="flex h-11 w-11 items-center justify-center rounded-sm hover:bg-navy-50"><Plus size={16} aria-hidden="true" /></button>
              <button type="button" aria-label={`Quitar ${p.nombre}`} onClick={() => setLista((l) => l.filter((x) => x.id !== p.id))} className="flex h-11 w-11 items-center justify-center rounded-sm text-danger hover:bg-danger/10"><X size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

export function FormularioQueja() {
  const id = useId();
  const [canal, setCanal] = useState("");
  const [lugar, setLugar] = useState<LugarQueja | null>(null);
  const [esCliente, setEsCliente] = useState(false);
  const [cliente, setCliente] = useState<ClienteQueja | null>(null);
  const [numeroPedido, setNumeroPedido] = useState("");
  const [detalle, setDetalle] = useState("");
  const [compra, setCompra] = useState<ProductoQueja[]>([]);
  const [novedad, setNovedad] = useState<ProductoQueja[]>([]);
  const [errores, setErrores] = useState<string[]>([]);
  const [creada, setCreada] = useState<number | null>(null);
  const [pendiente, iniciar] = useTransition();

  if (creada !== null)
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className={MENSAJE_EXITO}>Radicaste la queja.</p>
        <Link href={`/quejas/${creada}`} className={`${BOTON_PRIMARIO} self-start`}>Ver la queja</Link>
      </div>
    );

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await radicarQueja({
            canal,
            lugarId: lugar?.id ?? null,
            clienteFinalId: esCliente ? (cliente?.id ?? null) : null,
            numeroPedido,
            detalle,
            compra: compra.flatMap((p) => (p.id === null ? [] : [{ id: p.id, cantidad: p.cantidad }])),
            novedad: novedad.flatMap((p) => (p.id === null ? [] : [{ id: p.id, cantidad: p.cantidad }])),
          });
          if (r.ok) setCreada(r.id);
          else setErrores(r.errores);
        });
      }}
    >
      <section className="flex flex-col gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-medium text-texto-fuerte">Información general</h2>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-ov`} className={ETIQUETA}>Orden de venta</label>
          <input id={`${id}-ov`} value={numeroPedido} onChange={(e) => setNumeroPedido(e.target.value)} className={CAMPO} maxLength={40} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-canal`} className={ETIQUETA}>Canal de venta</label>
          <select id={`${id}-canal`} value={canal} onChange={(e) => setCanal(e.target.value)} className={CAMPO}>
            <option value="">Elige el canal</option>
            {CANALES_QUEJA.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {lugar ? (
          <div className="flex items-start justify-between gap-3 rounded-sm border border-borde px-3 py-2">
            <div className="text-sm">
              <p className="font-medium text-texto">{lugar.nombre}</p>
              <p className="text-texto-suave">{[lugar.cliente, lugar.direccion, lugar.ciudad].filter(Boolean).join(" · ")}</p>
            </div>
            <button type="button" onClick={() => setLugar(null)} className="h-11 shrink-0 rounded-sm px-2 text-sm text-navy-700 hover:bg-navy-50">Cambiar</button>
          </div>
        ) : (
          <Buscador<LugarQueja>
            etiqueta="Cliente distribuidor o sala"
            ayuda="Nombre, NIT o dirección"
            minimo={2}
            buscar={buscarLugaresQueja}
            texto={(l) => ({ titulo: l.nombre ?? "Sin nombre", detalle: [l.cliente, l.ciudad].filter(Boolean).join(" · ") })}
            onElegir={setLugar}
          />
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-medium text-texto-fuerte">Cliente final</h2>
        <label className="flex min-h-11 items-center gap-3 text-sm text-texto">
          <input type="checkbox" checked={esCliente} onChange={(e) => setEsCliente(e.target.checked)} className="h-5 w-5" />
          ¿La queja es de un cliente final?
        </label>
        {esCliente &&
          (cliente ? (
            <div className="flex items-start justify-between gap-3 rounded-sm border border-borde px-3 py-2 text-sm">
              <p><span className="font-medium text-texto">{cliente.contacto}</span> <span className="text-texto-suave">{[cliente.cedula, cliente.ciudad].filter(Boolean).join(" · ")}</span></p>
              <button type="button" onClick={() => setCliente(null)} className="h-11 shrink-0 rounded-sm px-2 text-sm text-navy-700 hover:bg-navy-50">Cambiar</button>
            </div>
          ) : (
            <Buscador<ClienteQueja>
              etiqueta="Buscar cliente final"
              ayuda="Nombre o cédula, desde 4 caracteres"
              minimo={4}
              buscar={buscarClientesQueja}
              texto={(c) => ({ titulo: c.contacto ?? "Sin nombre", detalle: [c.cedula, c.ciudad].filter(Boolean).join(" · ") })}
              onElegir={setCliente}
            />
          ))}
        {!esCliente && <p className="text-sm text-texto-suave">Sin cliente final, se guardan los datos del distribuidor, como en FlutterFlow.</p>}
      </section>

      <section className="flex flex-col gap-5 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-medium text-texto-fuerte">Detalles de la queja</h2>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-det`} className={ETIQUETA}>Detalle</label>
          <textarea id={`${id}-det`} value={detalle} onChange={(e) => setDetalle(e.target.value)} rows={4} maxLength={2000} className={`${CAMPO} h-auto py-2.5`} />
        </div>
        <ListaProductos titulo="Productos de la compra" lista={compra} setLista={setCompra} />
        <ListaProductos titulo="Productos con novedad" lista={novedad} setLista={setNovedad} />
      </section>

      {errores.length > 0 && (
        <ul role="alert" className={`${MENSAJE_ERROR} flex-col`}>
          {errores.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={pendiente}>
        {pendiente && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
        Radicar queja
      </button>
    </form>
  );
}
