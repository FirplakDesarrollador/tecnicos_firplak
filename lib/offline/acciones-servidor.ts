"use server";

import { createClient } from "@/lib/supabase/server";
import { obtenerSesionTecnico } from "@/lib/datos/agenda";
import type { TecnicoLocal } from "./tipos";

/** Perfil del técnico para guardarlo en el dispositivo. Null si no hay sesión. */
export async function leerContextoOffline(): Promise<{ usuarioAuthId: string; tecnico: TecnicoLocal } | null> {
  const sesion = await obtenerSesionTecnico();
  if (sesion.estado !== "ok") return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (typeof sub !== "string" || !/^[\w-]+$/.test(sub)) return null;
  const tecnico = sesion.tecnico;
  return {
    usuarioAuthId: sub,
    tecnico: {
      id: tecnico.id,
      nombre: tecnico.nombre,
      rol: tecnico.rol,
      correo: tecnico.correo,
      nombres: tecnico.nombres,
      apellidos: tecnico.apellidos,
    },
  };
}
