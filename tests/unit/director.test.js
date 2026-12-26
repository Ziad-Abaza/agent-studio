import { describe, it, expect } from 'vitest';
import { buildSubShotsForScene } from '../../server/agents/director.js';

describe('Director sub-shot builder (characterization)', () => {
  const sampleScene = {
    id: 1,
    title: 'المشهد الرئيسي',
    startSec: 0,
    endSec: 9,
    narration: 'أهلا بكم في هذا الفيديو السريع حول الذكاء الاصطناعي.',
    onScreenText: 'الذكاء الاصطناعي',
    visualType: 'hero-hook',
  };

  it('splits a 9s scene into 3 sub-shots covering [0, 9]', () => {
    const shots = buildSubShotsForScene(sampleScene, 0, 3, []);
    expect(shots.length).toBeGreaterThanOrEqual(2);
    expect(shots[0].startSec).toBe(0);
    expect(shots[shots.length - 1].endSec).toBe(9);
    for (let i = 1; i < shots.length; i++) {
      expect(shots[i].startSec).toBe(shots[i - 1].endSec);
    }
  });

  it('snaps shot boundaries to nearby subtitleCues when cues are available', () => {
    const cues = [
      { index: 1, start: 0, end: 2.8, text: 'أهلا بكم في هذا' },
      { index: 2, start: 2.9, end: 5.9, text: 'الفيديو السريع حول' },
      { index: 3, start: 6.1, end: 9.0, text: 'الذكاء الاصطناعي' },
    ];
    const shots = buildSubShotsForScene(sampleScene, 0, 3, cues);
    expect(shots.some((s) => s.startSec === 2.9 || s.startSec === 6.1)).toBe(true);
  });
});
