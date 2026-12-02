import { conUsuario } from '@/lib/db'
import { exigirContexto } from '@/lib/sesion'
import { hoyAR } from '@/lib/hoy'
import { listarPrecios } from '@/features/finanzas/avanzadas'
import { precioAccion } from '@/features/finanzas/avanzadas-acciones'
import { objetivosAccion, ubicacionAccion } from '@/features/config/ajustes'
import { dolar } from '@/features/externos/datos'
import { FormAccion } from '@/components/Accion'
import { formatoFecha, formatoPlata } from '@/lib/formato'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export default async function Precios() {
  const c = await exigirContexto(true), hoy = hoyAR(), cfg = c.establecimiento.config
  const [ps, usd] = await Promise.all([conUsuario(c.usuario.id, tx => listarPrecios(tx, c.establecimiento.id)), dolar()])
  const p = (v: number | null) => (v ? formatoPlata(v) : '—')
  return <div className="g2">
    <section className="card"><h2>Precios de referencia</h2>
      <p className="hint">Sirven para ver la plata en dólares o en kilos de ternero y para valorizar el rodeo. Cargá uno cada tanto (por ejemplo, el del remate o el del mercado de cada mes).</p>
      <FormAccion accion={precioAccion}>
        <label>Fecha<input name="fecha" type="date" defaultValue={hoy} required /></label>
        <label>Dólar{usd?.oficial ? ` (hoy oficial ${formatoPlata(usd.oficial)})` : ''}<input name="dolar" inputMode="decimal" defaultValue={usd?.oficial ? String(usd.oficial).replace('.', ',') : ''} /></label>
        <label>Ternero por kg<input name="ternero" inputMode="decimal" /></label>
        <label>Novillo por kg<input name="novillo" inputMode="decimal" /></label>
        <label>Vaca por kg<input name="vaca" inputMode="decimal" /></label>
        <p><button className="pri">Guardar precios</button></p></FormAccion>
      {ps.length > 0 && <div className="scroll"><table className="stack"><thead><tr><th>Fecha</th><th className="n">Dólar</th><th className="n">Ternero</th><th className="n">Novillo</th><th className="n">Vaca</th></tr></thead><tbody>{[...ps].reverse().slice(0, 24).map(x => <tr key={x.fecha}><td>{formatoFecha(x.fecha)}</td><td className="n">{p(x.dolar)}</td><td className="n">{p(x.terneroKg)}</td><td className="n">{p(x.novilloKg)}</td><td className="n">{p(x.vacaKg)}</td></tr>)}</tbody></table></div>}
    </section>
    <div>
      <section className="card"><h2>Objetivos del campo</h2><FormAccion accion={objetivosAccion} limpiar={false}>
        <label>Peso objetivo del encierre (kg)<input name="objetivo" inputMode="numeric" defaultValue={cfg.encierre.objetivo} /></label>
        <label>Ganancia diaria esperada en el encierre (kg)<input name="gdp" inputMode="decimal" defaultValue={String(cfg.encierre.gdp).replace('.', ',')} /></label>
        <label>Precio del balanceado por kg<input name="balanceado" inputMode="decimal" defaultValue={cfg.encierre.precioBalanceado || ''} /></label>
        <label>Mes de inicio del servicio<select name="mes" defaultValue={cfg.servicio.mesInicio}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
        <label>Duración del servicio (días)<input name="dias" inputMode="numeric" defaultValue={cfg.servicio.dias} /></label>
        <label>Peso de venta del ternero (kg)<input name="pesoVenta" inputMode="numeric" defaultValue={cfg.venta.pesoTernero} /></label>
        <label>Costo anual por vaca (para el simulador)<input name="costoVaca" inputMode="decimal" defaultValue={cfg.simulador.costoVaca || ''} /></label>
        <p><button className="pri">Guardar objetivos</button></p></FormAccion></section>
      <section className="card"><h2>Ubicación para el pronóstico</h2>
        <p className="hint">{cfg.ubicacion ? `Usando ${cfg.ubicacion.nombre}.` : c.establecimiento.localidad ? `Usando la localidad del campo: ${c.establecimiento.localidad}.` : 'Poné la localidad para ver el pronóstico y el estrés por calor.'}</p>
        <FormAccion accion={ubicacionAccion}><label>Localidad<input name="lugar" placeholder="Ej: Esperanza, Santa Fe" /></label><p><button>Buscar y guardar</button></p></FormAccion></section>
    </div>
  </div>
}
