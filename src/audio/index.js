export const audioDefaults = {enabled:false, muted:false, volume:.25, interface:true, scientific:false};
let context;
const notes = {
  select:[440, .07], confirm:[600,.13], start:[350,.15], stop:[260,.16], write:[480,.11],
  retrieve:[550,.14], error:[180,.17], theme:[510,.13],
};

export function readAudio() {
  try { return {...audioDefaults,...JSON.parse(localStorage.getItem('genesis-audio') || '{}')}; }
  catch { return audioDefaults; }
}

export function playSound(settings, event, measurement) {
  const scientific = event === 'spike' || event === 'oscillator';
  if (!settings.enabled || settings.muted || !(scientific ? settings.scientific : settings.interface)
    || typeof AudioContext === 'undefined') return;
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') context.resume().catch(() => {});
    const [frequency,duration] = scientific
      ? [event === 'spike' ? 720 : Math.min(1100, 150 + 1500*measurement),.09]
      : notes[event] ?? notes.select;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.frequency.setValueAtTime(frequency,now);
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0001,.075*settings.volume),now+.016);
    gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now+duration+.01);
    oscillator.onended = () => {oscillator.disconnect();gain.disconnect();};
  } catch { /* A browser without an active output remains silent. */ }
}
