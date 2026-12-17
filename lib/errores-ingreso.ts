type ErrorDeIngreso = { code?: string; message?: string; status?: number };

/** Traduce los errores de Supabase Auth a mensajes en español de Colombia. */
export function mensajeErrorIngreso(error: ErrorDeIngreso): string {
  const codigo = error.code ?? "";
  const mensaje = (error.message ?? "").toLowerCase();

  if (codigo === "invalid_credentials" || mensaje.includes("invalid login credentials")) {
    return "El correo o la contraseña no son correctos.";
  }
  if (codigo === "email_not_confirmed" || mensaje.includes("email not confirmed")) {
    return "Su correo aún no está confirmado. Revise su bandeja de entrada o comuníquese con el administrador.";
  }
  if (codigo === "user_banned") {
    return "Su usuario está bloqueado. Comuníquese con el administrador.";
  }
  if (codigo === "over_request_rate_limit" || error.status === 429) {
    return "Hizo demasiados intentos. Espere unos minutos e intente de nuevo.";
  }
  if (error.status === 0 || mensaje.includes("fetch")) {
    return "No pudimos conectarnos. Revise su conexión a internet e intente de nuevo.";
  }
  return "No pudimos iniciar sesión. Intente de nuevo en unos minutos.";
}
