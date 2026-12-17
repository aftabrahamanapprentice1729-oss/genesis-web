export const audioDefaults = {enabled:false, muted:false, volume:.25, interface:true, scientific:false,
  ambient:true, ambientVolume:.42, interfaceVolume:.55};
let context, bed, timer, cycle = 0;
const chords = [[130.81,196,261.63,329.63],[146.83,220,293.66,349.23],
  [110,164.81,261.63,329.63],[174.61,220,261.63,349.23]];
const notes = {
  select:[440,.07],confirm:[600,.13],start:[350,.15],stop:[260,.16],write:[480,.11],
  retrieve:[550,.14],error:[180,.17],theme:[510,.13],
};

export function readAudio() {
  try { return {...audioDefaults,...JSON.parse(localStorage.getItem('genesis-audio') || '{}')}; }
  catch { return audioDefaults; }
}

function voice(frequency, start, attack, hold, release, level, destination) {
  const oscillator=context.createOscillator(), gain=context.createGain();
  oscillator.frequency.value=frequency;
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.linearRampToValueAtTime(level,start+attack);
  gain.gain.setValueAtTime(level,start+attack+hold);
  gain.gain.exponentialRampToValueAtTime(.0001,start+attack+hold+release);
  oscillator.connect(gain).connect(destination);
  oscillator.start(start);
  oscillator.stop(start+attack+hold+release+.02);
  oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
}

function phrase() {
  const notes=chords[cycle%chords.length], now=context.currentTime;
  notes.forEach((frequency,index)=>voice(frequency, now+index*.62, 2.5+index*.32, 2, 4.5, .13, bed));
  if(cycle%3!==1) voice(notes[2]*2,now+3.2,1.2,0,3.6,.043,bed);
  cycle++;
}

export function syncAtmosphere(settings, gesture=false) {
  try {
    if(gesture&&settings.enabled&&typeof AudioContext!=='undefined'){
      context??=new AudioContext();
      context.resume().catch(()=>{});
    }
    if(!context)return;
    const audible=settings.enabled&&!settings.muted&&settings.ambient&&settings.volume>0&&settings.ambientVolume>0;
    if(!bed){
      bed=context.createGain();bed.gain.value=0;bed.connect(context.destination);
    }
    bed.gain.setTargetAtTime(audible?.24*settings.volume*settings.ambientVolume:0,context.currentTime,.26);
    if(audible&&!timer){phrase();timer=setInterval(phrase,7200);}
    if(!audible&&timer){clearInterval(timer);timer=null;}
  } catch { /* Unsupported output remains silent. */ }
}

export function playSound(settings,event,measurement) {
  const scientific=event==='spike'||event==='oscillator';
  if(event==='select'||!settings.enabled||settings.muted||!(scientific?settings.scientific:settings.interface)
    || !context || context.state!=='running' || settings.volume*settings.interfaceVolume===0)return;
  const [frequency,duration]=scientific
    ? [event==='spike'?720:Math.min(1100,150+1500*measurement),.09]
    : notes[event]??notes.select;
  voice(frequency,context.currentTime,.016,0,duration,.07*settings.volume*settings.interfaceVolume,context.destination);
}
