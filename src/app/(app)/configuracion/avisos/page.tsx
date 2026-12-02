import { exigirContexto } from '@/lib/sesion'
import { avisosModulosAccion } from '@/features/config/ajustes'
import { MODULOS, TIPOS_AVISO } from '@/domain/config'
import { FormAccion } from '@/components/Accion'

const NOMBRE_MOD: Record<string, string> = { engorde: 'Engorde a corral', reproduccion: 'Reproducción', sanidad: 'Sanidad', maquinaria: 'Maquinaria', manga: 'Manga', potreros: 'Potreros', reportes: 'Reportes' }
const NOMBRE_AV: Record<string, string> = { descarte: 'Vacas candidatas a descarte', servicio: 'Hembras con toro pariente', trabajos: 'Trabajos atrasados y de la semana', stock: 'Insumos con poco stock', mantenimiento: 'Service de máquinas', cheques: 'Cheques que vencen', encierre: 'Animales que llegan al peso objetivo', pesadas: 'Jóvenes sin pesar hace 4 meses', destete: 'Terneros sin destetar', calor: 'Estrés por calor' }

export default async function AvisosConfig() {
  const c = await exigirContexto(true), cfg = c.establecimiento.config
  return <FormAccion accion={avisosModulosAccion} limpiar={false} className="g2">
    <section className="card"><h2>Módulos</h2><p className="hint">Los que no uses se ocultan del menú. No se borra nada.</p>
      <div className="opciones">{MODULOS.map(m => <label key={m} className="chk1"><input type="checkbox" name={`m_${m}`} defaultChecked={cfg.modulos[m]} />{NOMBRE_MOD[m]}</label>)}</div></section>
    <section className="card"><h2>Avisos</h2><p className="hint">Aparecen en Inicio y en Avisos.</p>
      <div className="opciones">{TIPOS_AVISO.map(a => <label key={a} className="chk1"><input type="checkbox" name={`a_${a}`} defaultChecked={cfg.avisos[a]} />{NOMBRE_AV[a]}</label>)}</div>
      <p><button className="pri">Guardar</button></p></section>
  </FormAccion>
}
