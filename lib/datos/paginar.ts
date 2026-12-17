/**
 * Lee una consulta en páginas de 1000 filas: la API de Supabase devuelve como
 * máximo 1000 filas por petición aunque se pida un límite mayor.
 */
const PAGINA = 1000;

export async function paginar<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  maximo = 10000,
): Promise<{ datos: T[]; error: null } | { datos: null; error: string }> {
  const datos: T[] = [];
  for (let desde = 0; desde < maximo; desde += PAGINA) {
    const { data, error } = await pedir(desde, Math.min(desde + PAGINA, maximo) - 1);
    if (error) return { datos: null, error: error.message };
    datos.push(...(data ?? []));
    if (!data || data.length < PAGINA) break;
  }
  return { datos, error: null };
}
