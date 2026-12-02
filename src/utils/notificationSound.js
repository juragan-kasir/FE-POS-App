const BEEP_LOW_HZ = 800;
const BEEP_HIGH_HZ = 1000;
const BEEP_GAIN = 0.3;
const BEEP_SECONDS = 0.15;
const SECOND_BEEP_DELAY_MS = 200;
const MS_PER_SECOND = 1000;

let audioContext = null;

const getAudioContext = () => {
  if (typeof window === "undefined") return null;
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!audioContext) audioContext = new AudioContextCtor();
  if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
  return audioContext;
};

const scheduleTone = (context, frequency, delayMs) => {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.frequency.value = frequency;
  oscillator.type = "sine";
  gain.gain.value = BEEP_GAIN;
  const startAt = context.currentTime + delayMs / MS_PER_SECOND;
  oscillator.start(startAt);
  oscillator.stop(startAt + BEEP_SECONDS);
};

export const playNotificationSound = () => {
  try {
    const context = getAudioContext();
    if (!context) return;
    scheduleTone(context, BEEP_LOW_HZ, 0);
    scheduleTone(context, BEEP_HIGH_HZ, SECOND_BEEP_DELAY_MS);
  } catch {
    audioContext = null;
  }
};
