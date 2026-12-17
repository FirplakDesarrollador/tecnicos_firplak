/**
 * Contrato del almacén local y una implementación en memoria.
 * IndexedDB (`idb.ts`) cumple el mismo contrato en el navegador.
 */
import {
  instantaneaVacia,
  type ArchivoGuardado,
  type DefectoLocal,
  type Instantanea,
  type ItemCola,
  type SesionLocal,
} from "./tipos";

export interface AlmacenOffline {
  leerSesion(): Promise<SesionLocal | null>;
  guardarSesion(sesion: SesionLocal): Promise<void>;
  leerMeta<T>(clave: string): Promise<T | null>;
  guardarMeta(clave: string, valor: unknown): Promise<void>;
  leerInstantanea(tecnicoId: number): Promise<Instantanea>;
  reemplazarInstantanea(snap: Instantanea): Promise<void>;
  leerCatalogo(): Promise<DefectoLocal[]>;
  guardarCatalogo(defectos: DefectoLocal[]): Promise<void>;
  listarCola(): Promise<ItemCola[]>;
  guardarItem(item: ItemCola): Promise<void>;
  eliminarItem(id: string): Promise<void>;
  guardarArchivo(archivo: ArchivoGuardado): Promise<void>;
  leerArchivo(id: string): Promise<ArchivoGuardado | null>;
  listarArchivos(): Promise<ArchivoGuardado[]>;
  eliminarArchivo(id: string): Promise<void>;
  /** Guarda la instantánea, el ítem de la cola y los archivos en un solo paso. */
  aplicarYEncolar(snap: Instantanea, item: ItemCola, archivos: ArchivoGuardado[]): Promise<void>;
  limpiar(): Promise<void>;
}

export function crearAlmacenMemoria(): AlmacenOffline {
  let sesion: SesionLocal | null = null;
  const meta = new Map<string, unknown>();
  let snap: Instantanea | null = null;
  let catalogo: DefectoLocal[] = [];
  const cola = new Map<string, ItemCola>();
  const archivos = new Map<string, ArchivoGuardado>();

  return {
    async leerSesion() {
      return sesion ? { ...sesion, tecnico: { ...sesion.tecnico } } : null;
    },
    async guardarSesion(s) {
      sesion = { ...s, tecnico: { ...s.tecnico } };
    },
    async leerMeta<T>(clave: string) {
      return meta.has(clave) ? (meta.get(clave) as T) : null;
    },
    async guardarMeta(clave, valor) {
      meta.set(clave, valor);
    },
    async leerInstantanea(tecnicoId) {
      if (!snap || snap.tecnicoId !== tecnicoId) return instantaneaVacia(tecnicoId);
      return estructurar(snap);
    },
    async reemplazarInstantanea(siguiente) {
      snap = estructurar(siguiente);
    },
    async leerCatalogo() {
      return catalogo.map((d) => ({ ...d }));
    },
    async guardarCatalogo(defectos) {
      catalogo = defectos.map((d) => ({ ...d }));
    },
    async listarCola() {
      return [...cola.values()]
        .map((item) => ({ ...item, avance: { ...item.avance }, operacion: item.operacion }))
        .sort((a, b) => a.orden - b.orden);
    },
    async guardarItem(item) {
      cola.set(item.id, item);
    },
    async eliminarItem(id) {
      cola.delete(id);
    },
    async guardarArchivo(archivo) {
      archivos.set(archivo.id, archivo);
    },
    async leerArchivo(id) {
      return archivos.get(id) ?? null;
    },
    async listarArchivos() {
      return [...archivos.values()];
    },
    async eliminarArchivo(id) {
      archivos.delete(id);
    },
    async aplicarYEncolar(siguiente, item, nuevos) {
      snap = estructurar(siguiente);
      cola.set(item.id, item);
      for (const archivo of nuevos) archivos.set(archivo.id, archivo);
    },
    async limpiar() {
      sesion = null;
      meta.clear();
      snap = null;
      catalogo = [];
      cola.clear();
      archivos.clear();
    },
  };
}

function estructurar(snap: Instantanea): Instantanea {
  const defectos: Record<number, number[]> = {};
  for (const [clave, ids] of Object.entries(snap.defectosPorVisita)) {
    defectos[Number(clave)] = [...ids];
  }
  const firmas: Record<number, string> = {};
  for (const [clave, firma] of Object.entries(snap.firmas)) firmas[Number(clave)] = firma;
  const claves: Record<number, string> = {};
  for (const [clave, valor] of Object.entries(snap.clavesEvento)) claves[Number(clave)] = valor;
  return {
    tecnicoId: snap.tecnicoId,
    visitas: snap.visitas.map((v) => ({ ...v, dia_recurrente: v.dia_recurrente ? [...v.dia_recurrente] : null })),
    defectosPorVisita: defectos,
    firmas,
    clavesEvento: claves,
  };
}
