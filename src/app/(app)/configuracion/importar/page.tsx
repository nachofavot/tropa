import { ImportarGastosBot } from '@/features/importar/ImportarGastosBot'
import { ImportarPlanilla } from '@/features/importar/ImportarPlanilla'

export default function Importar() {
  return <div className="g2">
    <ImportarPlanilla />
    <ImportarGastosBot />
  </div>
}
