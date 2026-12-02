/**
 * Gráficos SVG propios: un solo eje, marcas finas, leyenda cuando hay 2 o más series,
 * tooltip nativo por marca y la tabla con los mismos datos para leerlos sin el gráfico.
 */
export interface Serie { nombre: string; valores: (number | null)[]; color?: 1 | 2 | 3 }

const W = 640, H = 220, L = 56, R = 12, T = 12, B = 28
const COLOR = (i: number, c?: number) => `var(--c${c ?? (i % 3) + 1})`

function escala(series: Serie[], cero = true) {
  const vs = series.flatMap(s => s.valores).filter((v): v is number => v != null)
  let min = cero ? Math.min(0, ...vs) : Math.min(...vs), max = Math.max(0, ...vs)
  if (!vs.length) { min = 0; max = 1 }
  if (!cero && vs.length) { const pad = (max - min) * 0.1 || 1; min -= pad; max += pad }
  if (max === min) max = min + 1
  const paso = bonito((max - min) / 4)
  min = Math.floor(min / paso) * paso; max = Math.ceil(max / paso) * paso
  const y = (v: number) => T + (H - T - B) * (1 - (v - min) / (max - min))
  const marcas: number[] = []; for (let v = min; v <= max + paso / 2; v += paso) marcas.push(v)
  return { y, marcas, min }
}
function bonito(x: number) { const e = Math.pow(10, Math.floor(Math.log10(x || 1))), f = x / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e }
const corto = (v: number) => Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toLocaleString('es-AR', { maximumFractionDigits: 1 })} mil` : v.toLocaleString('es-AR', { maximumFractionDigits: 1 })

function Ejes({ marcas, y, etiquetas, x, fmt }: { marcas: number[]; y: (v: number) => number; etiquetas: string[]; x: (i: number) => number; fmt: (v: number) => string }) {
  const cada = Math.ceil(etiquetas.length / 12)
  return <g className="ejes">
    {marcas.map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--cgrid)" strokeWidth={v === 0 ? 1.5 : 1} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
    {etiquetas.map((e, i) => i % cada === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor="middle">{e}</text>)}
  </g>
}

function Leyenda({ series }: { series: Serie[] }) {
  if (series.length < 2) return null
  return <div className="leyenda">{series.map((s, i) => <span key={s.nombre}><i style={{ background: COLOR(i, s.color) }} />{s.nombre}</span>)}</div>
}

function Tabla({ etiquetas, series, fmt }: { etiquetas: string[]; series: Serie[]; fmt: (v: number) => string }) {
  return <details className="vtabla"><summary>Ver como tabla</summary><div className="scroll"><table className="stack"><thead><tr><th></th>{series.map(s => <th key={s.nombre} className="n">{s.nombre}</th>)}</tr></thead>
    <tbody>{etiquetas.map((e, i) => <tr key={i}><td>{e}</td>{series.map(s => <td key={s.nombre} className="n">{s.valores[i] == null ? '—' : fmt(s.valores[i]!)}</td>)}</tr>)}</tbody></table></div></details>
}

export function Barras({ etiquetas, series, fmt = v => v.toLocaleString('es-AR'), titulo }: { etiquetas: string[]; series: Serie[]; fmt?: (v: number) => string; titulo: string }) {
  const { y, marcas } = escala(series)
  const banda = (W - L - R) / Math.max(1, etiquetas.length), g = 2
  const ancho = Math.max(3, Math.min(28, (banda * 0.7 - g * (series.length - 1)) / series.length))
  const x = (i: number) => L + banda * (i + 0.5)
  return <figure className="graf">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titulo}>
      <Ejes marcas={marcas} y={y} etiquetas={etiquetas} x={x} fmt={corto} />
      {series.map((s, si) => s.valores.map((v, i) => {
        if (v == null) return null
        const x0 = x(i) - (ancho * series.length + g * (series.length - 1)) / 2 + si * (ancho + g)
        const y0 = y(Math.max(0, v)), h = Math.max(1, Math.abs(y(v) - y(0))), r = Math.min(4, ancho / 2, h)
        const d = v >= 0 ? `M${x0},${y0 + h}V${y0 + r}q0,-${r} ${r},-${r}h${ancho - 2 * r}q${r},0 ${r},${r}V${y0 + h}z` : `M${x0},${y(0)}h${ancho}V${y(0) + h - r}q0,${r} -${r},${r}h-${ancho - 2 * r}q-${r},0 -${r},-${r}z`
        return <path key={`${si}-${i}`} d={d} fill={COLOR(si, s.color)} className="marca"><title>{`${etiquetas[i]} · ${s.nombre}: ${fmt(v)}`}</title></path>
      }))}
    </svg>
    <Leyenda series={series} /><Tabla etiquetas={etiquetas} series={series} fmt={fmt} />
  </figure>
}

export function Lineas({ etiquetas, series, fmt = v => v.toLocaleString('es-AR'), titulo, cero = true }: { etiquetas: string[]; series: Serie[]; fmt?: (v: number) => string; titulo: string; cero?: boolean }) {
  const { y, marcas } = escala(series, cero)
  const x = (i: number) => L + ((W - L - R) * i) / Math.max(1, etiquetas.length - 1)
  return <figure className="graf">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titulo}>
      <Ejes marcas={marcas} y={y} etiquetas={etiquetas} x={x} fmt={corto} />
      {series.map((s, si) => {
        const pts = s.valores.map((v, i) => (v == null ? null : [x(i), y(v)] as const))
        const d = pts.reduce((acc, p, i) => (p ? acc + `${acc && pts[i - 1] ? 'L' : 'M'}${p[0]},${p[1]}` : acc), '')
        return <g key={s.nombre}>
          <path d={d} fill="none" stroke={COLOR(si, s.color)} strokeWidth={2} strokeLinejoin="round" />
          {pts.map((p, i) => p && <g key={i} className="marca"><circle cx={p[0]} cy={p[1]} r={9} fill="transparent" /><circle cx={p[0]} cy={p[1]} r={pts.length > 24 ? 2.5 : 4} fill={COLOR(si, s.color)} stroke="var(--card)" strokeWidth={2} /><title>{`${etiquetas[i]} · ${s.nombre}: ${fmt(s.valores[i]!)}`}</title></g>)}
        </g>
      })}
    </svg>
    <Leyenda series={series} /><Tabla etiquetas={etiquetas} series={series} fmt={fmt} />
  </figure>
}
