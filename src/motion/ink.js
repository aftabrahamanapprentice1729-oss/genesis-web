const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let active;
const duration = 840;
const tau = Math.PI * 2;

// Several expanding lobes share a front. High-frequency ridges follow the
// expanding edge, while the low frequencies determine where pigment leads.
function front(t, x, y, extent) {
  const r = Math.max(1, extent * (1 - (1 - t) ** 1.6) * 1.44);
  return Array.from({length:104}, (_, i) => {
    const a = i * tau / 104;
    const growth = 1 + .17*Math.sin(3*a + 1.6*t) + .12*Math.cos(5*a - t)
      + .073*Math.sin(8*a + 2*t) + .035*Math.cos(15*a - 4*t) + .018*Math.sin(23*a + t);
    return [x + Math.cos(a)*r*growth, y + Math.sin(a)*r*growth];
  });
}

export function finishInk() {
  active?.finish();
}

export function inkFrom(element, dark, apply) {
  finishInk();
  if (reduced() || document.hidden || !element) {apply();return;}
  const rect = element.getBoundingClientRect();
  const x = rect.left + rect.width/2, y = rect.top + rect.height/2;
  const width = innerWidth, height = innerHeight;
  const extent = Math.hypot(Math.max(x,width-x), Math.max(y,height-y));
  const root = document.documentElement;
  let raf, transition, overlay, applied = false;
  const pigment = dark ? '#202e39' : '#e8e9de';
  const update = () => {if(!applied){applied = true; apply();}};
  const finish = () => {
    if (active?.finish !== finish) return;
    active = null;
    cancelAnimationFrame(raf);
    transition?.skipTransition();
    overlay?.remove();
    root.classList.remove('ink-running');
    root.style.removeProperty('--ink-front');
    root.style.removeProperty('--ink-mask');
    update();
  };
  active = {finish};
  root.classList.add('ink-running');
  const polygon = points => `polygon(${points.map(([px,py])=>`${px.toFixed(1)}px ${py.toFixed(1)}px`).join(',')})`;
  function reveal(t) {
    const points=front(t,x,y,extent);
    const outline=points.map(point=>point.map(value=>Math.round(value)).join(',')).join(' ');
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4.5"/></filter><polygon points="${outline}" filter="url(#f)" fill="white"/></svg>`;
    root.style.setProperty('--ink-front',polygon(points));
    root.style.setProperty('--ink-mask',`url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }
  reveal(0);
  function animate(draw) {
    const start = performance.now();
    const step = now => {
      if(active?.finish !== finish) return;
      const t = Math.min(1,(now-start)/duration);
      if(t===1){finish();return;}
      draw(t);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  if (document.startViewTransition) {
    transition = document.startViewTransition(update);
    transition.ready.then(()=>animate(reveal)).catch(finish);
    transition.finished.then(finish);
  } else {
    overlay = document.createElement('canvas');
    overlay.className = 'ink-fallback';
    overlay.setAttribute('aria-hidden','true');
    const ratio = Math.min(devicePixelRatio || 1,1.4);
    overlay.width = width*ratio; overlay.height = height*ratio;
    const ctx = overlay.getContext('2d');
    if(!ctx){finish();return;}
    ctx.scale(ratio,ratio);
    document.body.append(overlay);
    animate(t=>{
      const coverage = Math.min(1,t/.74);
      if(coverage===1) update();
      ctx.clearRect(0,0,width,height);
      ctx.globalAlpha = t<.74 ? 1 : (1-t)/.26;
      ctx.fillStyle = pigment;
      const points = front(coverage,x,y,extent*1.23);
      ctx.beginPath();ctx.moveTo(...points[0]);
      points.slice(1).forEach(point=>ctx.lineTo(...point));
      ctx.closePath();
      ctx.shadowColor = pigment;ctx.shadowBlur = 22;
      ctx.fill();
    });
  }
}
