// Educational small population using EQUINOX's Euler-then-rotation update.
// Ring coupling is a controlled illustrative connectivity, not the frozen network.
export function initialOscillators() {
  return Array.from({length:12},(_,i)=>({x:.22+.06*Math.cos(i*2.1),y:.09*Math.sin(i*1.7)}));
}
export function oscillatorStep(states,{frequency,growth,coupling,stimulus,drives}) {
  const theta=2*Math.PI*frequency/1000, c=Math.cos(theta), s=Math.sin(theta);
  return states.map((z,i)=>{
    const left=states[(i+states.length-1)%states.length], right=states[(i+1)%states.length];
    const gain=growth-.04*(z.x*z.x+z.y*z.y);
    const x=z.x+gain*z.x+coupling*(left.x+right.x)/2+(.035 * (drives?.[i] ?? (i===0?stimulus:0)));
    const y=z.y+gain*z.y+coupling*(left.y+right.y)/2;
    return {x:x*c-y*s,y:x*s+y*c};
  });
}
