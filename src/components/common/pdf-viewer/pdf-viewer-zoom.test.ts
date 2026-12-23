import { describe, expect, it } from 'vitest';
import { clampPage, currentPage, fitScale, stepZoom, ZOOM_MAX, ZOOM_MIN } from './pdf-viewer-zoom';

describe('stepZoom', () => {
  it('moves to the next stop, from a stop or from between two', () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
    expect(stepZoom(1.33, 1)).toBe(1.5);
    expect(stepZoom(1.33, -1)).toBe(1.25);
  });

  it('holds at the ends', () => {
    expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
    expect(stepZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
  });
});

describe('clampPage', () => {
  it('keeps a page inside the document and reads junk as page 1', () => {
    expect(clampPage(3, 5)).toBe(3);
    expect(clampPage(0, 5)).toBe(1);
    expect(clampPage(99, 5)).toBe(5);
    expect(clampPage(2.6, 5)).toBe(3);
    expect(clampPage(Number.NaN, 5)).toBe(1);
    expect(clampPage(4, 0)).toBe(1);
  });
});

describe('fitScale', () => {
  it('fills the pane less its gutters, within the zoom range', () => {
    expect(fitScale(632, 600)).toBe(1);
    expect(fitScale(332, 600)).toBe(0.5);
    expect(fitScale(100000, 600)).toBe(ZOOM_MAX);
    expect(fitScale(40, 600)).toBe(0.25);
  });

  it('falls back to 100% before anything is measured', () => {
    expect(fitScale(0, 600)).toBe(1);
    expect(fitScale(600, 0)).toBe(1);
  });
});

describe('currentPage', () => {
  const tops = [0, 800, 1600];

  it('is the page that has reached a third of the way down the pane', () => {
    expect(currentPage(tops, 0, 600)).toBe(1);
    expect(currentPage(tops, 500, 600)).toBe(1);
    expect(currentPage(tops, 600, 600)).toBe(2);
    expect(currentPage(tops, 1400, 600)).toBe(3);
  });
});
