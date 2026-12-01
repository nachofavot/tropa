import { ImportarGastosBot } from '@/features/importar/ImportarGastosBot'
import { ImportarPlanilla } from '@/features/importar/ImportarPlanilla'

// importar un historial grande puede tardar: hasta 5 minutos
export const maxDuration = 300

export default function Importar() {
  return <div className="g2">
    <ImportarPlanilla />
    <ImportarGastosBot />
  </div>
}
