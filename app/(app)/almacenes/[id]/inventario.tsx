"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { History, LoaderCircle, Minus, Plus, Search, Trash2 } from "lucide-react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, ETIQUETA, MENSAJE_ERROR, MENSAJE_EXITO } from "@/app/componentes/estilos";
import { filtrarInventario, type ItemInventario } from "@/lib/almacenes";
import { aMarca, formatearFechaHora } from "@/lib/fechas";
import { GRUPOS_PRODUCTO } from "@/lib/solicitud";
import {
  agregarAlInventario,
  ajustarCantidad,
  buscarProductosAlmacen,
  movimientosDe,
  quitarDelInventario,
  type Movimiento,
  type ProductoOpcion,
  type Resultado,
} from "../acciones";

function Aviso({ r }: { r: Resultado | null }) {
  if (!r) return null;
  return r.ok ? <p role="status" className={MENSAJE_EXITO}>{r.mensaje}</p> : <p role="alert" className={MENSAJE_ERROR}>{r.error}</p>;
}

export function Inventario({ salaId, items }: { salaId: number; items: ItemInventario[] }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [grupo, setGrupo] = useState("");
  const lista = useMemo(() => filtrarInventario(items, q, grupo), [items, q, grupo]);
  return (
    <>
      <div className="grid gap-3 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-q`} className={ETIQUETA}>SKU o descripción</label>
          <input id={`${id}-q`} type="search" value={q} onChange={(e) => setQ(e.target.value)} className={CAMPO} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-g`} className={ETIQUETA}>Grupo</label>
          <select id={`${id}-g`} value={grupo} onChange={(e) => setGrupo(e.target.value)} className={CAMPO}>
            <option value="">Todos</option>
            {GRUPOS_PRODUCTO.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
      </div>
      <AgregarProducto salaId={salaId} />
      <p className="text-sm font-medium text-texto" aria-live="polite">{lista.length === 1 ? "1 producto" : `${lista.length} productos`}</p>
      {lista.length === 0 ? (
        <p className="rounded-md border border-dashed border-borde px-5 py-8 text-center text-sm text-texto-suave">
          {items.length === 0 ? "El almacén no tiene productos. Añade el primero." : "Ningún producto coincide."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {lista.map((i) => <Item key={i.id} salaId={salaId} item={i} />)}
        </ul>
      )}
    </>
  );
}

function Item({ salaId, item }: { salaId: number; item: ItemInventario }) {
  const id = useId();
  const router = useRouter();
  const [cantidad, setCantidad] = useState(item.cantidad ?? 0);
  const [observacion, setObservacion] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [movs, setMovs] = useState<Movimiento[] | null>(null);
  const [pendiente, iniciar] = useTransition();
  const cambio = cantidad !== (item.cantidad ?? 0);
  return (
    <li className="rounded-md border border-borde bg-superficie p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.9375rem] font-medium text-texto-fuerte">{item.descripcion}</p>
          <p className="text-xs text-texto-suave">{[item.sku, item.grupo, item.color_base, item.color_mueble, item.medidas].filter(Boolean).join(" · ")}</p>
        </div>
        <p className="shrink-0 text-lg font-semibold tabular-nums text-texto-fuerte" aria-label={`Cantidad actual: ${item.cantidad ?? 0}`}>{item.cantidad ?? 0}</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setCantidad((c) => Math.max(0, c - 1))} className="flex h-11 w-11 items-center justify-center rounded-sm border border-borde-control" aria-label="Restar uno" disabled={pendiente}>
          <Minus size={16} aria-hidden="true" />
        </button>
        <label htmlFor={`${id}-c`} className="sr-only">Nueva cantidad</label>
        <input id={`${id}-c`} type="number" min={0} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(Math.max(0, Math.floor(Number(e.target.value) || 0)))} className={`${CAMPO} w-24 text-center tabular-nums`} disabled={pendiente} />
        <button type="button" onClick={() => setCantidad((c) => c + 1)} className="flex h-11 w-11 items-center justify-center rounded-sm border border-borde-control" aria-label="Sumar uno" disabled={pendiente}>
          <Plus size={16} aria-hidden="true" />
        </button>
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={() =>
              movs ? setMovs(null) : iniciar(async () => {
                const r = await movimientosDe(salaId, item.id);
                if ("error" in r) setResultado({ ok: false, error: r.error });
                else setMovs(r);
              })
            }
            className="inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-navy-700 hover:bg-navy-50"
            aria-expanded={movs !== null}
          >
            <History size={15} aria-hidden="true" />
            Movimientos
          </button>
          <button
            type="button"
            disabled={pendiente}
            onClick={() => {
              if (window.confirm("¿Eliminar este producto y todos sus movimientos? No se pueden recuperar."))
                iniciar(async () => {
                  const r = await quitarDelInventario(salaId, item.id);
                  setResultado(r);
                  if (r.ok) router.refresh();
                });
            }}
            className="inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-danger hover:bg-danger/10"
          >
            <Trash2 size={15} aria-hidden="true" />
            Eliminar
          </button>
        </div>
      </div>
      {cambio && (
        <form
          className="mt-3 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            iniciar(async () => {
              const r = await ajustarCantidad(salaId, item.id, cantidad, observacion);
              setResultado(r);
              if (r.ok) {
                setObservacion("");
                setMovs(null);
                router.refresh();
              }
            });
          }}
        >
          <label htmlFor={`${id}-o`} className={ETIQUETA}>Observación del movimiento</label>
          <input id={`${id}-o`} value={observacion} onChange={(e) => setObservacion(e.target.value)} className={CAMPO} maxLength={500} />
          <div className="flex gap-2">
            <button type="submit" className={BOTON_PRIMARIO} disabled={pendiente}>
              {pendiente && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
              Guardar {cantidad - (item.cantidad ?? 0) > 0 ? `+${cantidad - (item.cantidad ?? 0)}` : cantidad - (item.cantidad ?? 0)}
            </button>
            <button type="button" className={BOTON_SECUNDARIO} onClick={() => setCantidad(item.cantidad ?? 0)} disabled={pendiente}>Deshacer</button>
          </div>
        </form>
      )}
      <div className="mt-2"><Aviso r={resultado} /></div>
      {movs && (
        <div className="mt-3 border-t border-borde pt-3">
          {movs.length === 0 ? (
            <p className="text-sm text-texto-suave">Sin movimientos.</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {movs.map((m) => {
                const t = aMarca(m.created_at);
                return (
                  <li key={m.id} className="text-sm">
                    <p className="text-texto">
                      <span className="font-medium tabular-nums">{m.cantidad_anterior ?? 0} → {m.cantidad_nueva ?? 0}</span>
                      {m.observacion && ` · ${m.observacion}`}
                    </p>
                    <p className="text-xs text-texto-suave">{[m.modificado_por, t !== null ? formatearFechaHora(t) : null].filter(Boolean).join(" · ")}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </li>
  );
}

function AgregarProducto({ salaId }: { salaId: number }) {
  const id = useId();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<ProductoOpcion[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();
  useEffect(() => {
    if (!abierto || texto.trim().length < 2) return;
    let vigente = true;
    const t = setTimeout(async () => {
      setBuscando(true);
      const r = await buscarProductosAlmacen(salaId, texto);
      if (!vigente) return;
      setBuscando(false);
      if ("error" in r) setResultado({ ok: false, error: r.error });
      else setResultados(r);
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
        Añadir producto
      </button>
    );
  return (
    <div className="flex flex-col gap-3 rounded-md border border-borde bg-superficie-suave p-4">
      <label htmlFor={id} className={ETIQUETA}>Buscar producto por nombre, SKU o grupo</label>
      <div className="relative">
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-suave" />
        <input id={id} type="search" value={texto} onChange={(e) => setTexto(e.target.value)} className={`${CAMPO} pl-10`} autoFocus />
      </div>
      {buscando && <p className="text-sm text-texto-suave">Buscando…</p>}
      {resultados.length > 0 && (
        <ul className="flex max-h-80 flex-col divide-y divide-borde overflow-y-auto rounded-sm border border-borde bg-superficie">
          {resultados.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={pendiente}
                onClick={() =>
                  iniciar(async () => {
                    const r = await agregarAlInventario(salaId, p.id);
                    setResultado(r);
                    if (r.ok) {
                      setResultados((l) => l.filter((x) => x.id !== p.id));
                      router.refresh();
                    }
                  })
                }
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
      <button type="button" onClick={() => setAbierto(false)} className="h-11 self-start rounded-sm px-3 text-sm font-medium text-texto hover:bg-navy-50">Cerrar</button>
    </div>
  );
}
