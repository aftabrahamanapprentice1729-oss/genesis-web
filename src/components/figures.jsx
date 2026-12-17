import {useMemo} from 'react';

export function Plot({series, label, xLabel, yLabel, cursor, reference, dots = [], aspect = '640 / 256'}) {
  const model = useMemo(() => {
    const points = series.flatMap(line => line.points).filter(([x,y]) => Number.isFinite(x) && Number.isFinite(y));
    if (!points.length) return null;
    const [lowX,highX,lowY,highY] = points.reduce(([a,b,c,d],[x,y]) => [Math.min(x,a),Math.max(x,b),Math.min(y,c),Math.max(y,d)],
      [Infinity,-Infinity,reference ?? Infinity,reference ?? -Infinity]);
    const pad = (highY-lowY || Math.max(.01, Math.abs(lowY)*.1))*.11;
    const x = value => 59+(value-lowX)/(highX-lowX || 1)*555;
    const y = value => 209-(value-lowY+pad)/(highY-lowY+pad*2)*181;
    return {lowX,highX,lowY,highY,x,y};
  },[series,reference]);
  if (!model) return <p className="muted">No finite samples for this series.</p>;
  const {lowX,highX,lowY,highY,x,y} = model;
  const number = n => Number(n.toPrecision(4)).toString();
  return <figure className="plot">
    <svg viewBox="0 0 640 256" style={{aspectRatio:aspect}} role="img" aria-label={label}>
      {[0,1,2,3,4].map(i => {
        const value = lowY+(highY-lowY)*(i/4); const py = y(value);
        return <g key={i}><line className="gridline" x1="59" x2="614" y1={py} y2={py}/><text x="50" y={py+4} textAnchor="end">{number(value)}</text></g>;
      })}
      {[0,1,2,3,4].map(i => {
        const value = lowX+(highX-lowX)*(i/4); const px = x(value);
        return <g key={i}><line className="gridline" x1={px} x2={px} y1="23" y2="215"/><text x={px} y="230" textAnchor="middle">{number(value)}</text></g>;
      })}
      {reference != null && <line className="reference" x1="59" x2="614" y1={y(reference)} y2={y(reference)}/>}
      {series.map(line => <polyline key={line.name} stroke={line.color ?? 'var(--accent)'} strokeWidth="1.8" vectorEffect="non-scaling-stroke"
        fill="none" points={line.points.filter(([a,b]) => Number.isFinite(a)&&Number.isFinite(b)).map(([a,b]) => `${x(a)},${y(b)}`).join(' ')}/>)}
      {dots.map(([a,b], i) => <circle key={i} cx={x(a)} cy={y(b)} r="3" fill="var(--warm)"/>)}
      {cursor != null && <line className="cursor" x1={x(cursor)} x2={x(cursor)} y1="23" y2="215"/>}
      <text x="59" y="15">{yLabel}</text><text x="614" y="249" textAnchor="end">{xLabel}</text>
    </svg>
    <figcaption>{label} {series.length > 1 && <span>{series.map(line => <span key={line.name} style={{color:line.color}}>{line.name} </span>)}</span>}</figcaption>
  </figure>;
}

export function Bars({values, names, label, color='var(--accent)', format = value => value.toFixed(3)}) {
  const maximum = Math.max(...values.filter(Number.isFinite).map(Math.abs), 1e-12);
  return <div className="bars" role="group" aria-label={label}>
    {values.map((value, index) => <div key={index} className="bar-row">
      <span>{names?.[index] ?? index}</span>
      <span className="bar-track" aria-hidden="true"><i style={{width:`${Math.abs(value ?? 0) / maximum * 100}%`,background:color}}/></span>
      <code>{value == null ? '—' : format(value)}</code>
    </div>)}
  </div>;
}

export function Coordinates({values, title}) {
  if (!values?.length) return null;
  return <section className="coordinates"><h3>{title}</h3>
    <div className="heat-strip" aria-hidden="true">{values.map((value,i) => <i key={i} style={{background:value < 0 ? 'var(--imagine)' : 'var(--memory)', opacity:Math.max(.10, Math.min(1,Math.abs(value)))}}/>)}</div>
    <details><summary>Inspect all {values.length} coordinates</summary><div className="coord-values">
      {values.map((x,i) => <code key={i}>{i} · {x.toFixed(5)}</code>)}
    </div></details>
  </section>;
}

export function HeroFigure() {
  const curves = Array.from({length:29}, (_, i) => {
    const t = (i-14) / 14;
    const y = 245+t*156;
    return {d:`M 35 ${y+20*Math.sin(i)} C 147 ${238+t*125}, 165 ${248+t*22}, 234 ${247+t*14}
      S 311 ${215+t*158}, 389 ${223+t*149} S 476 ${244+t*169}, 515 ${219+t*155}`, opacity: .39+ .36*(1-Math.abs(t)), i};
  });
  return <figure className="hero-figure">
    <svg viewBox="0 0 550 505" role="img" aria-label="Conceptual illustration of trajectories converging at a neural event and diverging into possible futures">
      <defs>
        <pattern id="hero-grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#afcad5" strokeOpacity=".105" strokeWidth="1"/></pattern>
        <radialGradient id="hero-field" cx=".43" cy=".51" r=".7"><stop stopColor="#284859"/><stop offset="1" stopColor="#142431"/></radialGradient>
        <linearGradient id="hero-flow"><stop stopColor="#5f8ba8" stopOpacity=".08"/><stop offset=".39" stopColor="#78b6c9"/><stop offset=".53" stopColor="#e8e6b8"/><stop offset=".77" stopColor="#92b9b5"/><stop offset="1" stopColor="#84a6bf" stopOpacity=".15"/></linearGradient>
        <radialGradient id="hero-spark"><stop stopColor="#f3ebbd" stopOpacity=".38"/><stop offset="1" stopColor="#fde39d" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="550" height="505" rx="17" fill="url(#hero-field)"/>
      <rect x="18" y="18" width="514" height="469" fill="url(#hero-grid)"/>
      <path d="M35 68V37h31m418 0h31v31m0 369v31h-31m-418 0H35v-31" stroke="#99afb9" strokeOpacity=".45" fill="none"/>
      <g fill="none" stroke="#94b3bc" strokeOpacity=".24"><circle cx="234" cy="247" r="45"/><circle cx="234" cy="247" r="87"/><circle cx="234" cy="247" r="129" strokeDasharray="2 6"/><circle cx="234" cy="247" r="170"/><path d="M234 64v370M35 247h480" strokeDasharray="3 6"/></g>
      <g className="hero-flow">{curves.map(item => <path key={item.i} d={item.d} stroke="url(#hero-flow)" strokeWidth={item.i===14?2:1} opacity={item.opacity} fill="none"/>)}</g>
      <circle cx="234" cy="247" r="53" fill="url(#hero-spark)"/>
      <circle cx="234" cy="247" r="8" fill="#f6e5b8" opacity=".25"/>
      <circle cx="234" cy="247" r="3.5" fill="#fff2cc"/>
      <path d="M239 239l35-41h40" stroke="#e0d4af" strokeOpacity=".8" fill="none"/>
      <text x="316" y="201" fill="#f4e6bd" className="hero-svg-label">EVENT</text>
      <g fill="#acbdc7" className="hero-svg-label"><text x="42" y="57">NEURAL EVENT / TRAJECTORIES</text><text x="42" y="460">INPUT</text><text x="507" y="460" textAnchor="end">POSSIBLE STATES</text></g>
    </svg>
    <figcaption><span>Conceptual illustration</span><span>Event to trajectory</span></figcaption>
  </figure>;
}
