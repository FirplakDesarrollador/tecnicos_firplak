"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { mensajeErrorIngreso } from "@/lib/errores-ingreso";

export function FormularioIngreso({ siguiente }: { siguiente: string }) {
  const router = useRouter();
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const correo = String(datos.get("correo") ?? "").trim();
    const contrasena = String(datos.get("contrasena") ?? "");

    if (!correo || !contrasena) {
      setError("Escriba su correo y su contraseña.");
      return;
    }

    setCargando(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: errorIngreso } = await supabase.auth.signInWithPassword({
        email: correo,
        password: contrasena,
      });

      if (errorIngreso) {
        setError(mensajeErrorIngreso(errorIngreso));
        setCargando(false);
        return;
      }

      router.replace(siguiente);
      router.refresh();
    } catch {
      setError(
        "No pudimos conectarnos. Revise su conexión a internet e intente de nuevo.",
      );
      setCargando(false);
    }
  }

  return (
    <form onSubmit={alEnviar} className="mt-6 flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
        Correo
        <input
          name="correo"
          type="email"
          autoComplete="email"
          required
          disabled={cargando}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base font-normal text-black outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-300"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
        Contraseña
        <input
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          disabled={cargando}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base font-normal text-black outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-300"
        />
      </label>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={cargando}
        aria-busy={cargando}
        className="mt-2 flex h-11 items-center justify-center rounded-full bg-zinc-900 px-5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-wait disabled:opacity-70 dark:bg-zinc-50 dark:text-black dark:hover:bg-zinc-200"
      >
        {cargando ? "Ingresando…" : "Iniciar sesión"}
      </button>
    </form>
  );
}
