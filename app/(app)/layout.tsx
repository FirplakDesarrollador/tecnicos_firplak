import { Suspense } from "react";
import { obtenerSesion } from "@/lib/datos/sesion";
import { agruparModulos } from "@/lib/navegacion";
import { modulosVisibles, type Modulo } from "@/lib/permisos";
import { MenuUsuario, TituloModulo, TituloModuloEstatico } from "./componentes/encabezado";
import { Marco } from "./componentes/marco";
import { ProveedorOffline } from "./componentes/proveedor-offline";
import {
  type Destino,
  type GrupoDestinos,
  MenuLateral,
  MenuLateralEstatico,
  NavegacionInferior,
  NavegacionInferiorEstatica,
} from "./componentes/navegacion";

export default function LayoutAplicacion({ children }: LayoutProps<"/">) {
  return (
    <Marco
      titulo={
        <Suspense fallback={<TituloModuloEstatico />}>
          <TituloModulo />
        </Suspense>
      }
      usuario={
        <Suspense fallback={<span className="h-12 w-12 shrink-0" aria-hidden="true" />}>
          <Usuario />
        </Suspense>
      }
      lateral={
        <Suspense fallback={<MenuLateralEstatico />}>
          <Lateral />
        </Suspense>
      }
      inferior={
        <Suspense fallback={<NavegacionInferiorEstatica />}>
          <Inferior />
        </Suspense>
      }
    >
      <ProveedorOffline>{children}</ProveedorOffline>
    </Marco>
  );
}

const aDestino = (m: Modulo): Destino => ({
  id: m.id,
  href: m.ruta,
  titulo: m.titulo,
  corto: m.corto,
  icono: m.icono,
  soloEscritorio: m.soloEscritorio,
});

/** Módulos del rol (el filtro de permisos no cambia), agrupados por tema. */
async function gruposDeSesion(): Promise<GrupoDestinos[]> {
  const sesion = await obtenerSesion();
  const rol = sesion.estado === "ok" ? sesion.usuario.rol : null;
  return agruparModulos(modulosVisibles(rol).map(aDestino));
}

async function Lateral() {
  return <MenuLateral grupos={await gruposDeSesion()} />;
}

async function Inferior() {
  return <NavegacionInferior grupos={await gruposDeSesion()} />;
}

async function Usuario() {
  const sesion = await obtenerSesion();
  const nombre =
    sesion.estado === "ok" || sesion.estado === "sin_rol"
      ? sesion.usuario.nombre
      : sesion.estado === "sin_perfil"
        ? sesion.correo
        : null;
  const rol = sesion.estado === "ok" ? sesion.usuario.rol : null;
  return <MenuUsuario nombre={nombre} rol={rol} />;
}
