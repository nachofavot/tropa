import type { Metadata, Viewport } from 'next'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@/styles/tokens.css'
import '@/styles/app.css'
import { SCRIPT_TEMA } from '@/components/Tema'

export const metadata: Metadata = { title: 'Tropa — gestión ganadera', description: 'Rodeo, genealogía, sanidad y plata del campo en un solo lugar' }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#3d5a2e' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} /></head>
      <body>{children}</body>
    </html>
  )
}
