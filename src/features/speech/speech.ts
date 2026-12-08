export const SLOW_RATE = 0.6;

const LANG = 'zh-CN';

export function pickChineseVoice(
  voices: readonly SpeechSynthesisVoice[],
): SpeechSynthesisVoice | undefined {
  return (
    voices.find((v) => v.lang.replace('_', '-') === LANG) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('zh'))
  );
}

// Voices can arrive late: cache per synth object and refresh on `voiceschanged`.
let synth: SpeechSynthesis | undefined;
let voices: readonly SpeechSynthesisVoice[] = [];

function current(): SpeechSynthesis | undefined {
  const s = (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
  if (s && s !== synth) {
    synth = s;
    s.addEventListener('voiceschanged', () => {
      voices = s.getVoices();
    });
  }
  if (s) voices = s.getVoices();
  return s;
}

export function canSpeak(): boolean {
  return current() !== undefined && pickChineseVoice(voices) !== undefined;
}

export function speak(text: string, options: { rate?: number } = {}): void {
  const s = current();
  const voice = pickChineseVoice(voices);
  if (!s || !voice) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LANG;
  u.voice = voice;
  u.rate = options.rate ?? 1;
  s.speak(u);
}
