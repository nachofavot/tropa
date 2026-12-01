import { z } from 'zod'

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida')
const num = (msg: string) => z.coerce.number({ message: msg })
const opt = z.string().trim().optional().transform(v => v || undefined)

export const seleccion = z.object({
  modo: z.enum(['ids', 'caravanas', 'categoria', 'potrero']),
  valor: z.string().default(''),
})

export const esquemas = {
  nacimiento: z.object({ madre: z.string().min(1, 'Elegí la madre'), fecha, sexo: z.enum(['H', 'M']), pesoNacer: num('Poné el peso al nacer'), caravana: opt, padreId: opt, tipoParto: z.enum(['Normal', 'Asistido', 'Cesárea']), obs: opt }),
  pesada: z.object({ caravana: z.string().min(1, 'Escribí la caravana'), fecha, kg: num('Poné el peso') }),
  sanidad: z.object({ fecha, producto: z.string().trim().min(1, 'Falta el producto'), tipo: z.enum(['vacuna', 'tratamiento', 'antiparasitario']), dosis: opt }),
  potrero: z.object({ fecha, potreroId: z.string().min(1, 'Elegí el potrero') }),
  tacto: z.object({ caravana: z.string().min(1, 'Escribí la caravana'), fecha, prenada: z.enum(['si', 'no']), cc: z.coerce.number().min(1).max(5) }),
  destete: z.object({ fecha, kgPromedio: num('Poné el peso promedio') }),
  compra: z.object({ cantidad: num('Poné la cantidad').int(), categoria: z.enum(['Vaca', 'Vaquillona', 'Ternera', 'Ternero', 'Toro']), raza: z.string().trim().min(1), kgPromedio: num('Poné el peso promedio'), precioKg: num('Poné el precio por kilo'), primeraCaravana: z.string().trim().min(1, 'Poné la primera caravana'), potreroId: z.string().min(1, 'Elegí el potrero'), fecha, vendedor: opt, dte: opt }),
  venta: z.object({ fecha, kgTotal: z.coerce.number().optional().catch(undefined), precioKg: num('Poné el precio por kilo'), contraparte: opt, comisionPct: z.coerce.number().min(0).max(20).default(0), dte: opt }),
  baja: z.object({ caravana: z.string().min(1, 'Escribí la caravana'), fecha, causa: z.string().min(1), detalle: opt }),
  caravana: z.object({ fecha, caravana: z.string().trim().min(1, 'Escribí la caravana nueva') }),
  observacion: z.object({ caravana: z.string().min(1, 'Escribí la caravana'), fecha, texto: z.string().trim().min(1, 'Escribí la observación') }),
}

export const deForm = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>
export const primerError = (e: z.ZodError) => e.issues[0]?.message || 'Revisá los datos'
