import {forwardRef,useId} from 'react';
import reference from './reference-art.json';

const vessel = new Set(['adam','chronos','equinox','rate','memory']);

function conduit(edge, from, to) {
  const points=[[from.x,from.y],...edge.via,[to.x,to.y]];
  function toward(a,b,length) {
    const d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    return [a[0]+(b[0]-a[0])*Math.min(length/d,.45),a[1]+(b[1]-a[1])*Math.min(length/d,.45)];
  }
  function port(node,a,b){
    if(vessel.has(node.id))return toward(a,b,47);
    const dx=Math.abs(b[0]-a[0]),dy=Math.abs(b[1]-a[1]);
    return toward(a,b,Math.min(dx?52*Math.hypot(dx,dy)/dx:Infinity,dy?25*Math.hypot(dx,dy)/dy:Infinity));
  }
  points[0]=port(from,points[0],points[1]);
  points[points.length-1]=port(to,points.at(-1),points.at(-2));
  return `M ${points[0].join(' ')} `+points.slice(1,-1).map((p,i)=>
    `L ${toward(p,points[i],17).join(' ')} Q ${p.join(' ')} ${toward(p,points[i+2],17).join(' ')}`).join(' ')+` L ${points.at(-1).join(' ')}`;
}

export default forwardRef(function Pathway({architecture,core,stage=-1,selected,choose,measured},ref){
  const id=useId();
  const art=reference[architecture].modules;
  const nodes=Object.fromEntries(core.nodes.map(node=>[node.id,node]));
  return <svg ref={ref} className={`core-svg ${measured?'sample-view':''}`} viewBox={`0 0 1200 ${architecture==='AEON'?647:555}`}
    aria-label={`${architecture} ${core.tag.toLowerCase()} architecture`}>
    <defs>
      <linearGradient id={`${id}-metal`} x2="0" y2="1"><stop stopColor="var(--core-face)"/><stop offset="1" stopColor="var(--core-shell)"/></linearGradient>
      <radialGradient id={`${id}-lens`} cx=".4" cy=".28" r=".72"><stop stopColor="var(--core-face)"/><stop offset=".82" stopColor="var(--core-shell)"/><stop offset="1" stopColor="var(--core-rim)"/></radialGradient>
      <marker id={`${id}-direction`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto" markerUnits="strokeWidth"><path d="M1 1l7 4-7 4" fill="none" stroke="var(--core-muted)" strokeWidth="1.4"/></marker>
      <pattern id={`${id}-grid`} width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" className="core-grid"/></pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#${id}-grid)`}/>
    {core.links.map((edge,index)=>{
      const from=nodes[edge.from],to=nodes[edge.to],d=conduit(edge,from,to);
      return <g key={index} className={`conduit tone-${from.tone} ${edge.feedback?'return-path':''} ${selected===from.id||selected===to.id?'related':''} ${stage>=to.stage&&!edge.feedback?'energized':''}`}>
        <path d={d} className="pipe-shadow"/><path d={d} className="pipe-housing"/><path d={d} className="pipe-inner"/>
        <path d={d} className="pipe-highlight" markerEnd={`url(#${id}-direction)`}/>
        {!edge.feedback&&<circle data-pulse={index} r="5" className="core-pulse" visibility="hidden"/>}
      </g>;
    })}
    {core.nodes.map(node=>{
      const glyph=art[node.id];
      const current=measured?measured(node.id):null;
      return <g key={node.id} transform={`translate(${node.x} ${node.y})`}
        className={`core-unit tone-${node.tone} ${selected===node.id?'selected':''} ${stage>=node.stage?'active':''}`}
        data-component={node.id} role={choose?'button':undefined} tabIndex={choose?0:undefined}
        aria-label={choose?node.label:undefined} aria-pressed={choose?selected===node.id:undefined}
        onClick={choose?()=>choose(node.id):undefined} onKeyDown={choose?event=>{
          if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(node.id);}
        }:undefined}>
        {glyph?<><circle r="52" className="vessel-rim"/>
          <circle r="46" fill={`url(#${id}-lens)`} className="unit-face"/>
          <circle r="39" className="vessel-ring"/><circle r="29" className="vessel-ring"/>
          <path d={glyph.positive} className="glyph-positive"/><path d={glyph.negative} className="glyph-negative"/>
          {glyph.nodes.map(([x,y],i)=>{
            const value=current?.[i];
            return <circle key={i} cx={x} cy={y} r={value==null?1.65:1.4+Math.min(2.2,Math.abs(value)*2)}
              className={`glyph-dot ${value!==undefined&&value<0?'negative-value':''}`}
              opacity={value==null?.72:.19+Math.min(.81,Math.abs(value)*.81)}/>;
          })}
          <text y="65" className="unit-label">{node.label}</text><text y="81" className="unit-subtitle">{node.subtitle}</text>
        </>:<><rect x="-53" y="-27" width="106" height="56" rx="12" className="unit-frame"/>
          <rect x="-50" y="-24" width="100" height="48" rx="9" fill={`url(#${id}-metal)`} className="unit-face"/>
          <path d="M-34 -14h68" className="unit-seam"/><circle cx="-42" cy="-13" r="2.4" className="unit-led"/>
          <text y="3" className="unit-label">{node.label}</text><text y="17" className="unit-subtitle">{node.subtitle}</text>
          {current&&<path className="sample-strip" d={current.slice(0,24).map((value,i)=>`M${-45+i*4} 27v${-Math.min(6,Math.abs(value)*6)}`).join('')}/>}
        </>}
      </g>;
    })}
  </svg>;
});
