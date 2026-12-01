import postgres from 'postgres'

export type Sql = postgres.Sql
export type Tx = postgres.TransactionSql

let cliente: Sql | null = null

/** Conexión al Postgres de Supabase (solo servidor). */
export function sqlCliente(url = process.env.SUPABASE_DB_URL): Sql {
  if (!url) throw new Error('Falta SUPABASE_DB_URL')
  if (!cliente) cliente = postgres(url, { prepare: false, max: 5, idle_timeout: 20 })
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
