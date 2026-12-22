/**
 * IndexedDB de Técnicos Firplak. Sobrevive recargas y cierres del navegador.
 * Los archivos (fotos, videos, PDF y firmas) se guardan como ArrayBuffer: un
 * Blob o File guardado en IndexedDB de iPhone puede leerse vacío más tarde
 * (Storage respondía 400 "No content provided" con los videos .MOV).
 */
import type { AlmacenOffline } from "./almacen";
import {
  instantaneaVacia,
  type ArchivoGuardado,
  type DefectoLocal,
  type Instantanea,
  type ItemCola,
  type SesionLocal,
} from "./tipos";

const BASE = "tecnicos-firplak";
const VERSION = 1;
const TIENDAS = [
  "kv",
  "visitas",
  "catalogo",
  "defectosVisita",
  "firmas",
  "clavesEvento",
  "cola",
  "archivos",
] as const;

export function crearAlmacenIdb(): AlmacenOffline {
  return {
    leerSesion: async () => leerKv<SesionLocal>("sesion"),
    guardarSesion: async (sesion) => ponerKv("sesion", sesion),
    leerMeta: async <T>(clave: string) => leerKv<T>(`meta:${clave}`),
    guardarMeta: async (clave, valor) => ponerKv(`meta:${clave}`, valor),
    leerInstantanea,
    reemplazarInstantanea,
    leerCatalogo,
    guardarCatalogo,
    listarCola,
    guardarItem: async (item) =>
      transaccion(["cola"], "readwrite", (tx) => {
        tx.objectStore("cola").put(item);
      }),
    eliminarItem: async (id) =>
      transaccion(["cola"], "readwrite", (tx) => {
        tx.objectStore("cola").delete(id);
      }),
    guardarArchivo: async (archivo) => {
      const fila = await aFila(archivo);
      await transaccion(["archivos"], "readwrite", (tx) => {
        tx.objectStore("archivos").put(fila);
      });
    },
    leerArchivo: async (id) =>
      transaccion(["archivos"], "readonly", (tx) => pedir<FilaArchivo | undefined>(tx.objectStore("archivos").get(id))).then(
        (fila) => (fila ? deFila(fila) : null),
      ),
    listarArchivos: async () =>
      transaccion(["archivos"], "readonly", (tx) => pedir<FilaArchivo[]>(tx.objectStore("archivos").getAll())).then(
        (filas) => filas.map(deFila),
      ),
    eliminarArchivo: async (id) =>
      transaccion(["archivos"], "readwrite", (tx) => {
        tx.objectStore("archivos").delete(id);
      }),
    aplicarYEncolar,
    limpiar,
  };
}

async function leerInstantanea(tecnicoId: number): Promise<Instantanea> {
  return transaccion(
    ["visitas", "defectosVisita", "firmas", "clavesEvento"],
    "readonly",
    async (tx) => {
      const visitas = await pedir<Instantanea["visitas"]>(tx.objectStore("visitas").getAll());
      const defectos = await pedir<{ visitaId: number; ids: number[] }[]>(
        tx.objectStore("defectosVisita").getAll(),
      );
      const firmas = await pedir<{ visitaId: number; base64: string }[]>(tx.objectStore("firmas").getAll());
      const claves = await pedir<{ visitaId: number; clave: string }[]>(
        tx.objectStore("clavesEvento").getAll(),
      );
      const snap = instantaneaVacia(tecnicoId);
      snap.visitas = visitas.filter((v) => v.tecnico_id === tecnicoId);
      for (const fila of defectos) snap.defectosPorVisita[fila.visitaId] = fila.ids;
      for (const fila of firmas) snap.firmas[fila.visitaId] = fila.base64;
      for (const fila of claves) snap.clavesEvento[fila.visitaId] = fila.clave;
      return snap;
    },
  );
}

async function reemplazarInstantanea(snap: Instantanea): Promise<void> {
  await transaccion(["visitas", "defectosVisita", "firmas", "clavesEvento"], "readwrite", async (tx) => {
    const visitas = tx.objectStore("visitas");
    const actuales = await pedir<{ id: number; tecnico_id: number }[]>(visitas.getAll());
    for (const visita of actuales) {
      if (visita.tecnico_id === snap.tecnicoId) visitas.delete(visita.id);
    }
    for (const visita of snap.visitas) visitas.put(visita);
    await reemplazarPorVisita(tx.objectStore("defectosVisita"), snap.defectosPorVisita, (visitaId, ids) => ({
      visitaId,
      ids,
    }));
    await reemplazarPorVisita(tx.objectStore("firmas"), snap.firmas, (visitaId, base64) => ({ visitaId, base64 }));
    await reemplazarPorVisita(tx.objectStore("clavesEvento"), snap.clavesEvento, (visitaId, clave) => ({
      visitaId,
      clave,
    }));
  });
}

/** Como se guarda un archivo: los bytes en un ArrayBuffer (filas viejas pueden traer `blob`). */
type FilaArchivo = Omit<ArchivoGuardado, "blob"> & { datos?: ArrayBuffer; blob?: Blob };

async function aFila(archivo: ArchivoGuardado): Promise<FilaArchivo> {
  const { blob, ...resto } = archivo;
  return { ...resto, datos: await blob.arrayBuffer() };
}

function deFila(fila: FilaArchivo): ArchivoGuardado {
  const { datos, blob, ...resto } = fila;
  return { ...resto, blob: datos ? new Blob([datos], { type: fila.tipo }) : (blob ?? new Blob([], { type: fila.tipo })) };
}

async function aplicarYEncolar(snap: Instantanea, item: ItemCola, archivos: ArchivoGuardado[]): Promise<void> {
  const filas = await Promise.all(archivos.map(aFila));
  await transaccion(
    ["visitas", "defectosVisita", "firmas", "clavesEvento", "cola", "archivos"],
    "readwrite",
    async (tx) => {
      const visitas = tx.objectStore("visitas");
      const actuales = await pedir<{ id: number; tecnico_id: number }[]>(visitas.getAll());
      for (const visita of actuales) {
        if (visita.tecnico_id === snap.tecnicoId) visitas.delete(visita.id);
      }
      for (const visita of snap.visitas) visitas.put(visita);
      await reemplazarPorVisita(tx.objectStore("defectosVisita"), snap.defectosPorVisita, (visitaId, ids) => ({
        visitaId,
        ids,
      }));
      await reemplazarPorVisita(tx.objectStore("firmas"), snap.firmas, (visitaId, base64) => ({
        visitaId,
        base64,
      }));
      await reemplazarPorVisita(tx.objectStore("clavesEvento"), snap.clavesEvento, (visitaId, clave) => ({
        visitaId,
        clave,
      }));
      tx.objectStore("cola").put(item);
      for (const fila of filas) tx.objectStore("archivos").put(fila);
    },
  );
}

async function leerCatalogo(): Promise<DefectoLocal[]> {
  return transaccion(["catalogo"], "readonly", (tx) => pedir<DefectoLocal[]>(tx.objectStore("catalogo").getAll()));
}

async function guardarCatalogo(defectos: DefectoLocal[]): Promise<void> {
  await transaccion(["catalogo"], "readwrite", async (tx) => {
    const tienda = tx.objectStore("catalogo");
    tienda.clear();
    for (const defecto of defectos) tienda.put(defecto);
  });
}

async function listarCola(): Promise<ItemCola[]> {
  const items = await transaccion(["cola"], "readonly", (tx) => pedir<ItemCola[]>(tx.objectStore("cola").getAll()));
  return items.sort((a, b) => a.orden - b.orden);
}

async function limpiar(): Promise<void> {
  await transaccion([...TIENDAS], "readwrite", (tx) => {
    for (const nombre of TIENDAS) tx.objectStore(nombre).clear();
  });
}

async function leerKv<T>(clave: string): Promise<T | null> {
  const valor = await transaccion(["kv"], "readonly", (tx) => pedir<T | undefined>(tx.objectStore("kv").get(clave)));
  return valor ?? null;
}

async function ponerKv(clave: string, valor: unknown): Promise<void> {
  await transaccion(["kv"], "readwrite", (tx) => {
    tx.objectStore("kv").put(valor, clave);
  });
}

async function reemplazarPorVisita<T>(
  tienda: IDBObjectStore,
  valores: Record<number, T>,
  fila: (visitaId: number, valor: T) => { visitaId: number },
): Promise<void> {
  const actuales = await pedir<{ visitaId: number }[]>(tienda.getAll());
  const conservar = new Set(Object.keys(valores).map(Number));
  for (const actual of actuales) {
    if (!conservar.has(actual.visitaId)) tienda.delete(actual.visitaId);
  }
  for (const [clave, valor] of Object.entries(valores)) {
    tienda.put(fila(Number(clave), valor));
  }
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(BASE, VERSION);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      if (!db.objectStoreNames.contains("visitas")) db.createObjectStore("visitas", { keyPath: "id" });
      if (!db.objectStoreNames.contains("catalogo")) db.createObjectStore("catalogo", { keyPath: "id" });
      if (!db.objectStoreNames.contains("defectosVisita")) {
        db.createObjectStore("defectosVisita", { keyPath: "visitaId" });
      }
      if (!db.objectStoreNames.contains("firmas")) db.createObjectStore("firmas", { keyPath: "visitaId" });
      if (!db.objectStoreNames.contains("clavesEvento")) {
        db.createObjectStore("clavesEvento", { keyPath: "visitaId" });
      }
      if (!db.objectStoreNames.contains("cola")) db.createObjectStore("cola", { keyPath: "id" });
      if (!db.objectStoreNames.contains("archivos")) db.createObjectStore("archivos", { keyPath: "id" });
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

function transaccion<T>(
  tiendas: readonly string[],
  modo: IDBTransactionMode,
  fn: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return abrir().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction([...tiendas], modo);
        let resultado: T;
        let fallo: unknown;
        Promise.resolve()
          .then(() => fn(tx))
          .then((valor) => {
            resultado = valor;
          })
          .catch((error) => {
            fallo = error;
            try {
              tx.abort();
            } catch {
              // La transacción ya terminó.
            }
          });
        tx.oncomplete = () => {
          db.close();
          resolve(resultado);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? fallo);
        };
        tx.onabort = () => {
          db.close();
          reject(fallo ?? tx.error ?? new Error("transacción abortada"));
        };
      }),
  );
}

function pedir<T>(pedido: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}
