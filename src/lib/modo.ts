/** Modo de prueba para e2e locales: nunca activo en Vercel. */
export const modoPrueba = () => process.env.AUTH_MODO === 'prueba' && process.env.VERCEL !== '1'
export const COOKIE_PRUEBA = 'tropa_uid'
