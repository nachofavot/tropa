import postgres from 'postgres'

export type Sql = postgres.Sql
export type Tx = postgres.TransactionSql

let cliente: Sql | null = null

/** Conexión al Postgres de Supabase (solo servidor). */
/** Arregla el error más común al copiar de Supabase: dejar los corchetes de [YOUR-PASSWORD]. */
export function limpiarUrl(url: string): string {
  return url.trim().replace(/^(postgres(?:ql)?:\/\/[^:/@]+:)\[([^\]@]*)\](@)/, '$1$2$3')
}

export function sqlCliente(entrada = process.env.SUPABASE_DB_URL): Sql {
  if (!entrada) throw new Error('Falta SUPABASE_DB_URL')
  const url = limpiarUrl(entrada)
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
  // Supabase exige SSL; el Postgres local de las pruebas no lo tiene
  if (!cliente) cliente = postgres(url, { prepare: false, max: 5, idle_timeout: 20, connect_timeout: 10, ssl: local ? false : 'require' })
  return cliente
}

/**
 * Ejecuta fn dentro de una transacción con el rol `authenticated` y el usuario `uid`,
 * igual que Supabase: así RLS se aplica siempre.
 */
export async function conUsuario<T>(uid: string, fn: (tx: Tx) => Promise<T>, sql: Sql = sqlCliente()): Promise<T> {
  return sql.begin(async tx => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: uid, role: 'authenticated' })}, true)`
    await tx`set local role authenticated`
    return fn(tx)
  }) as Promise<T>
}
