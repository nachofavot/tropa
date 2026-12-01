import { describe, it, expect } from 'vitest'
import { limpiarUrl } from '../../src/lib/db'

describe('limpiarUrl', () => {
  it('saca los corchetes que quedan de [YOUR-PASSWORD]', () => {
    expect(limpiarUrl(' postgresql://postgres.abc:[clave123]@aws-0-sa-east-1.pooler.supabase.com:6543/postgres '))
      .toBe('postgresql://postgres.abc:clave123@aws-0-sa-east-1.pooler.supabase.com:6543/postgres')
  })
  it('no toca una dirección correcta', () => {
    const u = 'postgresql://postgres.abc:clave123@aws-0-sa-east-1.pooler.supabase.com:6543/postgres'
    expect(limpiarUrl(u)).toBe(u)
  })
})
