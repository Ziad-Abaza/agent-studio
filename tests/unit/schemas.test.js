import { describe, it, expect } from 'vitest';
import { validateStageOutput, STAGE_SCHEMAS } from '../../server/schemas/stages.js';

describe('Stage Zod Schemas', () => {
  it('defines schemas for all 6 active pipeline stages', () => {
    expect(Object.keys(STAGE_SCHEMAS)).toEqual([
      'planning',
      'director',
      'motion',
      'montage',
      'covers',
      'export',
    ]);
  });

  it('validates a minimal planning stage output', () => {
    const valid = {
      summary: 'ملخص',
      hook: 'خطاف',
      totalDuration: 15,
      scenes: [
        {
          id: 1,
          title: 'المشهد الأول',
          startSec: 0,
          endSec: 5,
          narration: 'نص تجريبي',
          onScreenText: 'عنوان قصير',
        },
      ],
    };
    const parsed = validateStageOutput('planning', valid);
    expect(parsed.scenes).toHaveLength(1);
    expect(parsed.scenes[0].visualType).toBe('hero-hook');
  });

  it('rejects planning output with empty scenes', () => {
    expect(() =>
      validateStageOutput('planning', {
        summary: 'ملخص',
        hook: 'خطاف',
        totalDuration: 10,
        scenes: [],
      })
    ).toThrow(/planning/);
  });

  it('rejects unknown stage names', () => {
    expect(() => validateStageOutput('unknown_stage', {})).toThrow(/unknown_stage/);
  });
});
