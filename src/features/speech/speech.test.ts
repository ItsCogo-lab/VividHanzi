import { afterEach, describe, expect, it, vi } from 'vitest';
import { SLOW_RATE, canSpeak, pickChineseVoice, speak } from './speech';

const voice = (lang: string, name = lang) => ({ lang, name }) as SpeechSynthesisVoice;

class FakeUtterance {
  lang = '';
  rate = 1;
  voice: unknown = null;
  text: string;
  constructor(text: string) {
    this.text = text;
  }
}

function install(voices: SpeechSynthesisVoice[]) {
  const listeners: Record<string, () => void> = {};
  const fake = {
    getVoices: vi.fn(() => voices),
    speak: vi.fn(),
    cancel: vi.fn(),
    addEventListener: vi.fn((type: string, cb: () => void) => {
      listeners[type] = cb;
    }),
  };
  Object.assign(globalThis, { speechSynthesis: fake, SpeechSynthesisUtterance: FakeUtterance });
  return { fake, listeners, voices };
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'speechSynthesis');
  Reflect.deleteProperty(globalThis, 'SpeechSynthesisUtterance');
});

describe('pickChineseVoice', () => {
  it('prefers zh-CN, then other zh-*, else undefined', () => {
    const tw = voice('zh-TW');
    const cn = voice('zh-CN');
    expect(pickChineseVoice([voice('en-US'), tw, cn])).toBe(cn);
    expect(pickChineseVoice([voice('en-US'), tw])).toBe(tw);
    expect(pickChineseVoice([voice('en-US')])).toBeUndefined();
  });
  it('normalises lang case and underscores', () => {
    const cn = voice('zh_CN');
    expect(pickChineseVoice([voice('zh-TW'), cn])).toBe(cn);
    const upper = voice('ZH-cn');
    expect(pickChineseVoice([voice('zh-TW'), upper])).toBe(upper);
  });
  it('ranks zh-TW and cmn above other zh, and zh-HK / yue last', () => {
    const hk = voice('zh-HK');
    const tw = voice('zh-TW');
    expect(pickChineseVoice([hk, tw])).toBe(tw);
    const cmn = voice('cmn-Hans-CN');
    expect(pickChineseVoice([hk, cmn])).toBe(cmn);
    const other = voice('zh-SG');
    expect(pickChineseVoice([hk, other])).toBe(other);
    expect(pickChineseVoice([voice('en-US'), hk])).toBe(hk);
  });
});

describe('canSpeak / speak', () => {
  it('is false without speechSynthesis and speak does nothing', () => {
    const m = { canSpeak, speak };
    expect(m.canSpeak()).toBe(false);
    expect(() => m.speak('你好')).not.toThrow();
  });

  it('is false with no Chinese voice', () => {
    const { fake } = install([voice('en-US')]);
    const m = { canSpeak, speak };
    expect(m.canSpeak()).toBe(false);
    m.speak('你好');
    expect(fake.speak).not.toHaveBeenCalled();
  });

  it('cancels then speaks with zh-CN voice and rate', () => {
    const cn = voice('zh-CN');
    const { fake } = install([voice('en-US'), cn]);
    const m = { canSpeak, speak };
    expect(m.canSpeak()).toBe(true);
    m.speak('你好', { rate: SLOW_RATE });
    expect(fake.cancel).toHaveBeenCalled();
    const u = fake.speak.mock.calls[0]?.[0] as FakeUtterance;
    expect(u).toMatchObject({ text: '你好', lang: 'zh-CN', rate: 0.6, voice: cn });
  });

  it('refreshes voices on voiceschanged', () => {
    const list: SpeechSynthesisVoice[] = [];
    const { listeners } = install(list);
    const m = { canSpeak, speak };
    expect(m.canSpeak()).toBe(false);
    list.push(voice('zh-CN'));
    listeners.voiceschanged?.();
    expect(m.canSpeak()).toBe(true);
  });
});
