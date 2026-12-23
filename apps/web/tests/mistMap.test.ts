import { describe, expect, it } from 'vitest';
import { waters } from '../src/data/waters';
import { clearingScale, waterView } from '../src/utils/mistMap';

describe('the mist map', () => {
  it('stays whole without words, opens visibly with one and clears with all of them', () => {
    expect(clearingScale(0, 2500)).toBe(0);
    expect(clearingScale(1, 2500)).toBeGreaterThan(0.2);
    expect(clearingScale(150, 150)).toBe(1);
    expect(clearingScale(0, 0)).toBe(0);
  });

  it('never closes when another word is seen or recalled', () => {
    const scales = Array.from({ length: 151 }, (_, words) => clearingScale(words, 150));
    expect(scales.every((scale, i) => i === 0 || scale > scales[i - 1])).toBe(true);
  });

  it('thins with words seen from the first day and opens only with words recalled', () => {
    const seen = waterView(waters[0], { met: 10, recalled: 0, total: 158 });
    expect(seen.thin).toBeGreaterThan(0);
    expect(seen.clear).toBe(0);
    expect(waterView(waters[0], { met: 158, recalled: 158, total: 158 })).toMatchObject({ thin: 1, clear: 1 });
  });
});
