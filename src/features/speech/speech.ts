export const SLOW_RATE = 0.6;

const LANG = 'zh-CN';

export function pickChineseVoice(
  voices: readonly SpeechSynthesisVoice[],
): SpeechSynthesisVoice | undefined {
  const lang = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-');
  const tiers: ((l: string) => boolean)[] = [
    (l) => l === 'zh-cn',
    (l) => l === 'zh-tw' || l.startsWith('cmn'),
    (l) => l.startsWith('zh') && l !== 'zh-hk',
    (l) => l.startsWith('zh') || l.startsWith('yue'),
  ];
  for (const tier of tiers) {
    const found = voices.find((v) => tier(lang(v)));
    if (found) return found;
  }
  return undefined;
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
