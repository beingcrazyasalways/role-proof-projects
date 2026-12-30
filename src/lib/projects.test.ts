import { describe, expect, it } from 'vitest';
import { PROJECTS } from './projects';

describe('project catalogue', () => {
  it('has exactly seven projects, one per role family', () => {
    expect(PROJECTS).toHaveLength(7);
    expect(new Set(PROJECTS.map((p) => p.category)).size).toBe(7);
    expect(new Set(PROJECTS.map((p) => p.slug)).size).toBe(7);
  });
  it('uses no em dash in any copy', () => {
    for (const p of PROJECTS) expect(JSON.stringify(p)).not.toContain('\u2014');
  });
});
