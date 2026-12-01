/** Fecha de hoy en Argentina (AAAA-MM-DD). */
export const hoyAR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
