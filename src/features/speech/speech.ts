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

/** Every Chinese voice of the device, the best one first. */
function chineseVoices(): SpeechSynthesisVoice[] {
  const best = pickChineseVoice(voices);
  if (!best) return [];
  const others = voices.filter((v) => v !== best && /^(zh|cmn)/i.test(v.lang) && !/hk/i.test(v.lang));
  return [best, ...others];
}

/**
 * Reads the lines one after another, each speaker in their own voice while the
 * device has enough Chinese voices; `onEnd` runs once when all are read or reading stops.
 */
export function speakLines(lines: readonly { text: string; speaker: string }[], onEnd: () => void): void {
  const s = current();
  const pool = chineseVoices();
  if (!s || pool.length === 0 || lines.length === 0) return onEnd();
  s.cancel();
  const bySpeaker = new Map<string, SpeechSynthesisVoice>();
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    onEnd();
  };
  lines.forEach((line, i) => {
    if (!bySpeaker.has(line.speaker)) bySpeaker.set(line.speaker, pool[bySpeaker.size % pool.length]!);
    const u = new SpeechSynthesisUtterance(line.text);
    u.lang = LANG;
    u.voice = bySpeaker.get(line.speaker)!;
    if (i === lines.length - 1) u.onend = end;
    u.onerror = end;
    s.speak(u);
  });
}

export function stopSpeaking(): void {
  current()?.cancel();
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
