/** Крошечный WebAudio-синтезатор: только отклик на видимые действия оператора. */
type Cue = "tick" | "select" | "open" | "close" | "wire" | "alert" | "success";

let ctx: AudioContext | null = null;
let muted = false;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(value: boolean) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function blip(
  ac: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gain: number,
  delay = 0,
  slideTo?: number,
) {
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(4200, t0);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(filter).connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

export function play(cue: Cue) {
  if (typeof window !== "undefined") {
    const tg = (window as unknown as { Telegram?: { WebApp?: { HapticFeedback?: { impactOccurred: (s: string) => void } } } }).Telegram?.WebApp;
    if (tg?.HapticFeedback && (cue === "tick" || cue === "select")) {
      tg.HapticFeedback.impactOccurred("light");
    }
  }
  if (muted) return;
  const ac = context();
  if (!ac) return;
  switch (cue) {
    case "tick":
      blip(ac, 1180, 0.05, "square", 0.022);
      break;
    case "select":
      blip(ac, 660, 0.07, "triangle", 0.05);
      blip(ac, 990, 0.06, "triangle", 0.03, 0.045);
      break;
    case "open":
      blip(ac, 420, 0.16, "sine", 0.06, 0, 780);
      break;
    case "close":
      blip(ac, 620, 0.14, "sine", 0.05, 0, 300);
      break;
    case "wire":
      blip(ac, 1560, 0.045, "square", 0.02);
      blip(ac, 1560, 0.045, "square", 0.02, 0.12);
      blip(ac, 2080, 0.07, "square", 0.022, 0.24);
      break;
    case "success":
      blip(ac, 523, 0.1, "triangle", 0.05);
      blip(ac, 784, 0.12, "triangle", 0.045, 0.09);
      blip(ac, 1046, 0.16, "triangle", 0.04, 0.18);
      break;
    case "alert":
      blip(ac, 220, 0.18, "sawtooth", 0.035);
      blip(ac, 174, 0.22, "sawtooth", 0.03, 0.14);
      break;
  }
}