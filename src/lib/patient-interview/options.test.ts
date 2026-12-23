import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INTERVIEW_OPTIONS } from './options';

/**
 * The backend validates answers against ITS copy of these lists; the form
 * renders from this one. They are the same file by construction
 * (`npm run interview:sync`), and this is what says so when someone edits
 * one and forgets the other.
 *
 * Skipped where the backend repo is not checked out beside this one (CI for
 * the frontend alone) — a missing sibling is not a drift.
 */
describe('interview options', () => {
  const backendFile = new URL(
    '../../../../dakota-backend/patients/chart/interview_options.json',
    import.meta.url,
  );

  it('match the backend copy', () => {
    let source: string;
    try {
      source = readFileSync(backendFile, 'utf8');
    } catch {
      return;
    }
    expect(INTERVIEW_OPTIONS).toEqual(JSON.parse(source));
  });

  it('give every option a code and a label', () => {
    for (const [section, options] of Object.entries(INTERVIEW_OPTIONS)) {
      if (section === '_comment') continue;
      for (const option of options as { code: string; label: string }[]) {
        expect(option.code, section).toBeTruthy();
        expect(option.label, section).toBeTruthy();
      }
    }
  });
});
