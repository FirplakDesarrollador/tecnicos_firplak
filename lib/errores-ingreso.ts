type ErrorDeIngreso = { code?: string; message?: string; status?: number };

/**
 * Traduce los errores de Supabase Auth a mensajes en español de Colombia:
 * qué pasó y qué hacer (manual de identidad web, sección 9).
 */
export function mensajeErrorIngreso(error: ErrorDeIngreso): string {
  const codigo = error.code ?? "";
  const mensaje = (error.message ?? "").toLowerCase();

  if (codigo === "invalid_credentials" || mensaje.includes("invalid login credentials")) {
    return "El correo o la contraseña no son correctos. Revísalos e intenta de nuevo.";
  }
  if (codigo === "email_not_confirmed" || mensaje.includes("email not confirmed")) {
    return "Tu correo aún no está confirmado. Revisa tu bandeja de entrada o pide ayuda al administrador.";
  }
  if (codigo === "user_banned") {
    return "Tu usuario está bloqueado. Pide ayuda al administrador.";
  }
  if (codigo === "over_request_rate_limit" || error.status === 429) {
    return "Hiciste demasiados intentos. Espera unos minutos e intenta de nuevo.";
  }
  if (error.status === 0 || mensaje.includes("fetch")) {
    return "No pudimos conectarnos. Revisa tu conexión a internet e intenta de nuevo.";
  }
  return "No pudimos iniciar sesión. Intenta de nuevo en unos minutos.";
}
