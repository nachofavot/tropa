'use client'
import { FormAccion } from '@/components/Accion'
import { editarAnimal, subirFoto } from './acciones'

export interface DatosEditables { id: string; sexo: 'H' | 'M'; senasa: string | null; apodo: string | null; raza: string | null; nacimiento: string; aprox: boolean; madre: string; padre: string; pesoNacer: number | null; esToro: boolean; reposicion: boolean }

export function FichaExtras({ d, foto }: { d: DatosEditables; foto: string | null }) {
  return <div className="g2" style={{ marginTop: 16 }}>
    <section className="card"><h2>Foto</h2>
      {foto ? <img src={foto} alt="Foto del animal" className="foto" /> : <p className="hint">Todavía no tiene foto.</p>}
      <FormAccion accion={subirFoto.bind(null, d.id)}><label>Subir foto<input type="file" name="foto" accept="image/*" capture="environment" /></label><p><button>Guardar foto</button></p></FormAccion>
    </section>
    <section className="card"><details><summary><b>Editar datos del animal</b></summary>
      <FormAccion accion={editarAnimal.bind(null, d.id)} limpiar={false}>
        <label>Caravana SENASA<input name="senasa" defaultValue={d.senasa ?? ''} /></label>
        <label>Apodo<input name="apodo" defaultValue={d.apodo ?? ''} /></label>
        <label>Raza<input name="raza" defaultValue={d.raza ?? ''} /></label>
        <label>Nacimiento<input name="nacimiento" type="date" defaultValue={d.nacimiento} required /></label>
        <label className="chk1"><input type="checkbox" name="aprox" defaultChecked={d.aprox} />Fecha aproximada</label>
        <label>Madre (caravana)<input name="madre" defaultValue={d.madre} /></label>
        <label>Padre (caravana o nombre)<input name="padre" defaultValue={d.padre} /></label>
        <label>Peso al nacer (kg)<input name="pesoNacer" inputMode="decimal" defaultValue={d.pesoNacer ?? ''} /></label>
        {d.sexo === 'M' && <label className="chk1"><input type="checkbox" name="toro" defaultChecked={d.esToro} />Es toro (reproductor)</label>}
        {d.sexo === 'H' && <label className="chk1"><input type="checkbox" name="repo" defaultChecked={d.reposicion} />Elegida para reposición</label>}
        <p><button className="pri">Guardar cambios</button></p>
        <p className="note">La caravana visual se cambia con el botón «Cambiar caravana» de arriba, así queda el historial.</p>
      </FormAccion></details></section>
  </div>
}
