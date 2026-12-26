import { KEYS } from '../src/persistence/keys';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeAudio {
  static srcs: string[] = [];
  static instances: FakeAudio[] = [];
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(public src: string) {
    FakeAudio.srcs.push(src);
    FakeAudio.instances.push(this);
  }

  play(): Promise<void> {
    return Promise.resolve();
  }

  pause(): void {}

  end(): void {
    this.onended?.();
  }
}

type Spoken = {
  text: string;
  voice?: { name: string; lang: string } | null;
  onend?: () => void;
  onerror?: () => void;
};

async function fixedVoice() {
  const speech = await import('../src/utils/speech');
  speech.setRotateVoices(false);
  return speech;
}

describe('listen button voice modes', () => {
  beforeEach(() => {
    vi.resetModules();
    sessionStorage.clear();
    localStorage.clear();
    FakeAudio.srcs = [];
    FakeAudio.instances = [];
    vi.stubGlobal('Audio', FakeAudio);
  });

  it('keeps China continental on a single clip voice', async () => {
    const { currentVoiceLabel, speak } = await fixedVoice();

    expect(currentVoiceLabel()).toBe('China continental');
    speak('wǒ', '我');
    FakeAudio.instances.at(-1)?.end();
    speak('wǒ', '我');
    expect(FakeAudio.srcs).toEqual(['/audio/c/wo3.mp3', '/audio/c/wo3.mp3']);
  });

  it('rotates recordings online by default and keeps the selected mode for previews and offline use', async () => {
    const { setVoiceMode, rotateVoices, speak } = await import('../src/utils/speech');
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    try {
      expect(rotateVoices()).toBe(true);
      setVoiceMode('taiwan');
      speak('wǒ', '我');
      speak('wǒ', '我');
      speak('wǒ', '我', false);
      online.mockReturnValue(false);
      speak('wǒ', '我');
      online.mockReturnValue(true);
      speak('wǒ', '我');
      speak('wǒ', '我');
      expect(FakeAudio.srcs).toEqual([
        '/audio/c/wo3.mp3', '/audio/f/wo3.mp3', '/audio/f/wo3.mp3',
        '/audio/f/wo3.mp3', '/audio/m/wo3.mp3', '/audio/c/wo3.mp3',
      ]);
      vi.resetModules();
      const restored = await import('../src/utils/speech');
      expect(restored.rotateVoices()).toBe(true);
      expect(restored.currentVoiceMode()).toBe('taiwan');
      restored.setRotateVoices(false);
      vi.resetModules();
      const reopened = await import('../src/utils/speech');
      expect(reopened.rotateVoices()).toBe(false);
      reopened.speak('wǒ', '我');
      expect(FakeAudio.srcs.at(-1)).toBe('/audio/f/wo3.mp3');
    } finally {
      online.mockRestore();
    }
  });

  it('skips recordings missing a syllable instead of repeating a fallback voice', async () => {
    vi.useFakeTimers();
    try {
      const { setRotateVoices, speakWord } = await import('../src/utils/speech');
      setRotateVoices(true);
      for (let i = 0; i < 3; i++) {
        speakWord('bà ba', '爸爸');
        FakeAudio.instances.at(-1)?.end();
        vi.runAllTimers();
      }
      expect(FakeAudio.srcs).toEqual(['f', 'm', 'f'].flatMap(voice => [
        `/audio/${voice}/ba4.mp3`, `/audio/${voice}/ba5.mp3`,
      ]));
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores a saved Hàndiǎn choice without the local recordings', async () => {
    localStorage.setItem('hsk-voice-mode', 'handian');
    const { currentVoiceMode, voices } = await import('../src/utils/speech');
    expect(voices.map(voice => voice.id)).toEqual(['mainland', 'taiwan', 'tts']);
    expect(currentVoiceMode()).toBe('mainland');
  });

  it('tries Chen Wang when Konae cannot return the requested Hàndiǎn clip', async () => {
    vi.stubEnv('VITE_KONAE_MEDIA_ROOT', 'https://example.test/');
    vi.stubGlobal('__HANDIAN__', ['wo3']);
    const call = vi.fn().mockRejectedValueOnce(new Error('missing'))
      .mockResolvedValue([{ path: 'audio/c/wo3.mp3', payload: btoa('wo') }]);
    vi.stubGlobal('miniapp', { actions: { call } });
    vi.stubGlobal('URL', class extends URL { static createObjectURL() { return 'blob:wo'; } });
    try {
      const { setVoiceMode, speak } = await fixedVoice();
      setVoiceMode('handian');
      speak('wǒ', '我');
      await vi.waitFor(() => expect(FakeAudio.srcs).toEqual(['blob:wo']));
      expect(call.mock.calls.map(([, input]) => JSON.parse(input.paths))).toEqual([
        ['audio/h/wo3.mp3'], ['audio/c/wo3.mp3'],
      ]);
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });

  describe('with the local Hàndiǎn recordings', () => {
    beforeEach(() => {
      vi.stubGlobal('__HANDIAN__', ['ni3', 'hao3', 'wo3', 'chong4']);
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });

    it('uses each complete recording once per word, even if a tap interrupts playback', async () => {
      const { speak, speakWord } = await import('../src/utils/speech');
      speak('wǒ', '我');
      speakWord('nǐ hǎo', '你好');
      FakeAudio.instances[0].end();
      FakeAudio.instances[1].end();
      vi.runAllTimers();
      for (let i = 0; i < 3; i++) speak('wǒ', '我');
      expect(FakeAudio.srcs).toEqual([
        '/audio/c/wo3.mp3', '/handian/ni3.mp3', '/handian/hao3.mp3',
        '/audio/f/wo3.mp3', '/audio/m/wo3.mp3', '/audio/c/wo3.mp3',
      ]);
    });

    it('keeps the default and restores the local voice after selection', async () => {
      const { currentVoiceMode, setVoiceMode, voices } = await import('../src/utils/speech');
      expect(currentVoiceMode()).toBe('mainland');
      expect(voices.some(voice => voice.id === 'handian')).toBe(true);
      setVoiceMode('handian');
      vi.resetModules();
      const { currentVoiceLabel, speak } = await import('../src/utils/speech');
      expect(currentVoiceLabel()).toBe('Hàndiǎn');
      speak('nǐ hǎo', '你好', false);
      FakeAudio.instances[0].end();
      vi.runAllTimers();
      expect(FakeAudio.srcs).toEqual(['/handian/ni3.mp3', '/handian/hao3.mp3']);
    });

    it('plays extra syllables and falls back only for the missing part', async () => {
      const { setVoiceMode, speak, speakWord } = await fixedVoice();
      setVoiceMode('handian');
      speak('chòng', '冲');
      speakWord('wǒ men', '我们');
      FakeAudio.instances.at(-1)?.end();
      vi.runAllTimers();
      expect(FakeAudio.srcs).toEqual(['/handian/chong4.mp3', '/handian/wo3.mp3', '/audio/f/men5.mp3']);
    });

    it('retries a broken clip once and ignores errors after stopping', async () => {
      const { setVoiceMode, speak, stopSpeech } = await fixedVoice();
      setVoiceMode('handian');
      speak('wǒ', '我');
      FakeAudio.instances[0].onerror?.();
      FakeAudio.instances[0].onerror?.();
      speak('nǐ', '你');
      stopSpeech();
      FakeAudio.instances.at(-1)?.onerror?.();
      expect(FakeAudio.srcs).toEqual(['/handian/wo3.mp3', '/audio/c/wo3.mp3', '/handian/ni3.mp3']);
    });
  });

  it('uses the available shéi recording for 谁 in either recorded mode', async () => {
    const { setVoiceMode, speak } = await fixedVoice();
    for (const mode of ['mainland', 'taiwan'] as const) {
      setVoiceMode(mode);
      speak('shéi', '谁');
      FakeAudio.instances.at(-1)?.end();
    }
    expect(FakeAudio.srcs).toEqual(['/audio/c/shei2.mp3', '/audio/c/shei2.mp3']);
  });

  it('alternates Taiwan woman then man on each tap', async () => {
    const { setVoiceMode, speak, speakWord } = await fixedVoice();
    setVoiceMode('taiwan');

    speak('wǒ', '我');
    FakeAudio.instances.at(-1)?.end();
    speak('wǒ', '我');
    expect(FakeAudio.srcs).toEqual(['/audio/f/wo3.mp3', '/audio/m/wo3.mp3']);

    speakWord('bà ba', '爸爸');
    expect(FakeAudio.srcs.at(-1)).toBe('/audio/f/ba4.mp3');
  });

  it('maps a legacy speaker choice onto a mode', async () => {
    sessionStorage.setItem('hsk-voice-index', '1');
    const { currentVoiceMode, speak } = await fixedVoice();

    expect(currentVoiceMode()).toBe('taiwan');
    speak('wǒ', '我');
    expect(FakeAudio.srcs.at(-1)).toBe('/audio/f/wo3.mp3');
  });

  it('stores a chosen mode across visits', async () => {
    const { setVoiceMode, speak } = await fixedVoice();
    setVoiceMode('taiwan');
    expect(localStorage.getItem('hsk-voice-mode')).toBe('taiwan');
    speak('wǒ', '我');
    expect(FakeAudio.srcs.at(-1)).toBe('/audio/f/wo3.mp3');
  });

  it('reports what is playing until the clip ends', async () => {
    const { isSpeaking, speak, stopSpeech } = await import('../src/utils/speech');

    speak('wǒ', '我');
    expect(isSpeaking('wǒ', '我')).toBe(true);
    expect(isSpeaking('nǐ', '你')).toBe(false);
    FakeAudio.instances.at(-1)?.end();
    expect(isSpeaking('wǒ', '我')).toBe(false);

    speak('wǒ', '我');
    stopSpeech();
    expect(isSpeaking('wǒ', '我')).toBe(false);
  });
});

describe('TTS mode', () => {
  const spoken: Spoken[] = [];
  const cancel = vi.fn();
  const voices = [
    { name: 'Microsoft Yunyang Online (Natural)', lang: 'zh-CN' },
    { name: 'Microsoft Xiaoxiao Online (Natural)', lang: 'zh-CN' },
    { name: 'Google US English', lang: 'en-US' },
  ];

  beforeEach(() => {
    vi.resetModules();
    sessionStorage.clear();
    localStorage.clear();
    localStorage.setItem(KEYS.rotateVoices, '0');
    FakeAudio.srcs = [];
    FakeAudio.instances = [];
    spoken.length = 0;
    cancel.mockClear();
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';
      rate = 1;
      voice: { name: string; lang: string } | null = null;
      onend?: () => void;
      onerror?: () => void;
      constructor(public text: string) {}
    });
    vi.stubGlobal('speechSynthesis', {
      cancel,
      getVoices: () => voices,
      speak: (utterance: Spoken & { voice?: { name: string; lang: string } | null }) => {
        spoken.push({ text: utterance.text, voice: utterance.voice ?? null, onend: utterance.onend, onerror: utterance.onerror });
      },
    });
  });

  it('uses device TTS and alternates man then woman', async () => {
    const { setVoiceMode, speak, speakWord } = await import('../src/utils/speech');
    setVoiceMode('tts');

    speak('wǒ', '我');
    expect(FakeAudio.srcs).toEqual([]);
    expect(spoken.map((item) => [item.text, item.voice?.name])).toEqual([
      ['我', 'Microsoft Yunyang Online (Natural)'],
    ]);
    spoken[0].onend?.();

    speakWord('朋友', '朋友');
    expect(spoken.map((item) => item.voice?.name)).toEqual([
      'Microsoft Yunyang Online (Natural)',
      'Microsoft Xiaoxiao Online (Natural)',
    ]);
  });

  it('reports when TTS mode has no Chinese voice', async () => {
    vi.stubGlobal('speechSynthesis', {
      cancel,
      getVoices: () => [{ name: 'Samantha', lang: 'en-US' }],
      speak: vi.fn(),
    });
    const { setVoiceMode, speakWord } = await import('../src/utils/speech');
    setVoiceMode('tts');
    const unavailable = vi.fn();
    speakWord('朋友', '朋友', unavailable);
    expect(unavailable).toHaveBeenCalledOnce();
  });
});

describe('word playback', () => {
  const spoken: { text: string; onend?: () => void }[] = [];
  const cancel = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    sessionStorage.clear();
    localStorage.clear();
    FakeAudio.srcs = [];
    FakeAudio.instances = [];
    spoken.length = 0;
    cancel.mockClear();
    localStorage.setItem('hsk-voice-mode', 'taiwan');
    localStorage.setItem(KEYS.rotateVoices, '0');
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';
      rate = 1;
      voice: unknown;
      onend?: () => void;
      onerror?: () => void;
      constructor(public text: string) {}
    });
    vi.stubGlobal('speechSynthesis', {
      cancel,
      getVoices: () => [],
      speak: (utterance: { text: string; onend?: () => void }) => spoken.push(utterance),
    });
  });

  it('uses the citation tone when a neutral-tone clip is missing', async () => {
    vi.useFakeTimers();
    const { speakWord } = await import('../src/utils/speech');
    speakWord('péng you', '朋友');
    expect(FakeAudio.srcs).toEqual(['/audio/f/peng2.mp3']);
    FakeAudio.instances[0].end();
    vi.runAllTimers();
    expect(FakeAudio.srcs).toEqual(['/audio/f/peng2.mp3', '/audio/f/you3.mp3']);
    expect(spoken).toEqual([]);
    vi.useRealTimers();
  });

  it('plays the citation clip for each syllable when the neutral is missing', async () => {
    vi.useFakeTimers();
    const { speakWord } = await import('../src/utils/speech');
    speakWord('xiè xie', '谢谢');
    expect(FakeAudio.srcs).toEqual(['/audio/f/xie4.mp3']);
    FakeAudio.instances[0].end();
    vi.runAllTimers();
    expect(FakeAudio.srcs).toEqual(['/audio/f/xie4.mp3', '/audio/f/xie4.mp3']);
    expect(spoken).toEqual([]);
    vi.useRealTimers();
  });

  it('synthesizes the whole word when no clip or citation exists', async () => {
    const { speakWord } = await import('../src/utils/speech');
    speakWord('zz zz', '〇〇');
    expect(FakeAudio.srcs).toEqual([]);
    expect(spoken.map(item => item.text)).toEqual(['〇〇']);
  });

  it('plays exact available syllables in order', async () => {
    vi.useFakeTimers();
    const { speakWord } = await import('../src/utils/speech');
    speakWord('bà ba', '爸爸');
    expect(FakeAudio.srcs).toEqual(['/audio/f/ba4.mp3']);
    FakeAudio.instances[0].end();
    vi.runAllTimers();
    expect(FakeAudio.srcs).toEqual(['/audio/f/ba4.mp3', '/audio/f/ba5.mp3']);
    vi.useRealTimers();
  });

  it('uses the female recording for mainland’s defective neutral ba', async () => {
    vi.useFakeTimers();
    localStorage.setItem('hsk-voice-mode', 'mainland');
    const { speakWord } = await import('../src/utils/speech');
    speakWord('bà ba', '爸爸');
    expect(FakeAudio.srcs).toEqual(['/audio/c/ba4.mp3']);
    FakeAudio.instances[0].end();
    vi.runAllTimers();
    expect(FakeAudio.srcs).toEqual(['/audio/c/ba4.mp3', '/audio/f/ba5.mp3']);
    vi.useRealTimers();
  });

  it('falls back to the complete word on audio failure and ignores stale playback', async () => {
    const { speakWord, currentVoiceLabel } = await import('../src/utils/speech');
    speakWord('bà ba', '爸爸');
    FakeAudio.instances[0].onerror?.();
    expect(spoken.map(item => item.text)).toEqual(['爸爸']);
    speakWord('zz zz', '〇〇');
    expect(cancel).toHaveBeenCalled();
    spoken[0].onend?.();
    expect(currentVoiceLabel()).toBe('Taiwán');
    expect(spoken.map(item => item.text)).toEqual(['爸爸', '〇〇']);
  });

  it('reports when word synthesis has no Chinese voice', async () => {
    vi.stubGlobal('speechSynthesis', { cancel, getVoices: () => [{ lang: 'en-US' }], speak: vi.fn() });
    const { speakWord } = await import('../src/utils/speech');
    const unavailable = vi.fn();
    speakWord('zz zz', '〇〇', unavailable);
    expect(unavailable).toHaveBeenCalledOnce();
  });
});
