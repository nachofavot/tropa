import { Icono } from '@/components/Icono'

export default function Exportar() {
  return <div className="g2">
    <section className="card"><h2>Exportar todo a Excel</h2>
      <p className="hint" style={{ margin: '-6px 0 12px' }}>Bajá un Excel con todos los animales, eventos, potreros y movimientos de plata. Tiene el mismo formato que la planilla de importación, así que sirve también como copia para volver a cargar.</p>
      <a className="btn pri" href="/api/exportar" download><Icono n="down" />Bajar Excel completo</a>
    </section>
    <section className="card"><h2>Respaldo automático</h2>
      <p className="hint" style={{ margin: '-6px 0 0' }}>Todas las noches, a las 3:17, se guarda una copia completa de la base de datos que se conserva 30 días. Ese respaldo está en GitHub (pestaña Actions del repositorio). Para tener otra copia en tu compu, bajá el Excel completo de vez en cuando.</p>
    </section>
  </div>
}
