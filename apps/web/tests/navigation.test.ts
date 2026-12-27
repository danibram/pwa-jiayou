import { describe, expect, it } from 'vitest';
import { screenToUrl, urlToScreen } from '../src/navigation';
import { homeScreen, initialBrowse, type Screen } from '../src/screen';

describe('screen urls', () => {
  // Every variant of Screen, as the URL gives it back.
  const canonical: Screen[] = [
    homeScreen,
    { page: 'vocabulario', topic: true },
    { page: 'vocabulario', browse: initialBrowse(false, 'restaurante') },
    { page: 'vocabulario', browse: initialBrowse(false, 'my-favorites') },
    { page: 'vocabulario', browse: initialBrowse(false, 'level-3') },
    { page: 'vocabulario' },
    { page: 'vocabulario', wordId: 'word-7231-ai4' },
    { page: 'vocabulary-review', resume: true },
    { page: 'vocabulary-review', resume: true, practiceId: 'word-7231-ai4' },
    { page: 'vocabulary-review', resume: true, practiceId: 'topic:food' },
    { page: 'vocabulary-review', resume: true, practiceId: '__all__' },
    { page: 'acerca' },
    { page: 'opciones' },
    { page: 'opciones', section: 'sin-internet' },
    { page: 'caracteres' },
    { page: 'trazos', focus: { kind: 'group', key: 'te-cuestan' }, from: { page: 'caracteres', filter: 'weak' } },
    { page: 'trazos', focus: { kind: 'level' }, from: homeScreen },
    { page: 'trazos', focus: { kind: 'character', char: '爱' }, from: homeScreen },
    { page: 'trazos', focus: { kind: 'group', key: 'practicouno' }, from: { page: 'vocabulario', browse: { ...initialBrowse(false, 'practicouno'), filter: [] } } },
    { page: 'trazos', focus: { kind: 'group', key: 'comida~23' }, from: { page: 'vocabulario', browse: { ...initialBrowse(false, 'comida'), filter: [2, 3] } } },
  ];

  it.each(canonical.map((screen) => [screenToUrl(screen), screen]))('reads %s back', (url, screen) => {
    expect(urlToScreen(url)).toEqual(screen);
  });

  it('uses readable paths', () => {
    expect(screenToUrl(homeScreen)).toBe('/');
    expect(screenToUrl({ page: 'vocabulario', wordId: 'word-7231-ai4' })).toBe('/palabras/word-7231-ai4');
    expect(screenToUrl({ page: 'trazos', focus: { kind: 'character', char: '爱' }, from: homeScreen })).toBe('/trazos/%E7%88%B1');
  });

  it('leaves tab-only state out of the url', () => {
    const from: Screen = { page: 'vocabulario', wordId: 'word-7231-ai4' };
    expect(urlToScreen(screenToUrl({ page: 'trazos', focus: { kind: 'character', char: '爱' }, from })))
      .toEqual({ page: 'trazos', focus: { kind: 'character', char: '爱' }, from: homeScreen });
    expect(urlToScreen(screenToUrl({ page: 'vocabulario', wordId: 'w', topic: true })))
      .toEqual({ page: 'vocabulario', wordId: 'w' });
    expect(urlToScreen(screenToUrl({ page: 'vocabulary-review', resume: false, practiceId: 'w' })))
      .toEqual({ page: 'vocabulary-review', resume: true, practiceId: 'w' });
  });

  it('accepts a trailing slash and ignores the hash', () => {
    expect(urlToScreen('/palabras/')).toEqual({ page: 'vocabulario' });
    expect(urlToScreen('/acerca#arriba')).toEqual({ page: 'acerca' });
  });

  it.each([
    '/temas/comida/restaurante',
    '/temas/a%2Fb',
    '/nada',
    '/palabras/a/b',
    '/palabras/%',
    '/acerca/extra',
    '/mis-palabras/w',
    '/home',
    '/vocabulary-review',
    '/opciones/otra',
    '/caracteres/1',
    '/trazos?tema=a%2Fb',
    '/trazos?tema=comida~9',
  ])('rejects %s', (url) => {
    expect(urlToScreen(url)).toBeUndefined();
  });
});
