import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isPendingImage, readPendingImage } from './pending-image';

/**
 * The step that puts a picked image into the payload.
 *
 * Pinned because the failure is silent: an unread preview saves a `blob:` URL
 * that means nothing to the server, and the record comes back with no picture
 * and no error anywhere. That is exactly how the signature kept arriving empty.
 */
describe('isPendingImage', () => {
  it('knows a preview from a stored URL', () => {
    expect(isPendingImage('blob:http://localhost/abc')).toBe(true);
    expect(isPendingImage('https://bucket.s3.amazonaws.com/avatars/a.png')).toBe(false);
    expect(isPendingImage('data:image/png;base64,AAAA')).toBe(false);
    expect(isPendingImage('')).toBe(false);
  });
});

describe('readPendingImage', () => {
  const blob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ blob: () => Promise.resolve(blob) })));
    vi.stubGlobal('URL', { revokeObjectURL: vi.fn() });
    /* The vitest env is `node`, which has `Blob` but not `FileReader` — the
       browser API the real read uses, because it does base64 without the
       stack overflow a spread over a 2MB array would cause. */
    vi.stubGlobal(
      'FileReader',
      class {
        result = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        async readAsDataURL(source: Blob) {
          const bytes = new Uint8Array(await source.arrayBuffer());
          this.result = `data:${source.type};base64,${Buffer.from(bytes).toString('base64')}`;
          this.onload?.();
        }
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it('turns a preview into a data URL the record can carry', async () => {
    const value = await readPendingImage('blob:http://localhost/abc');

    expect(value.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('keeps the preview readable, so a refused save can be retried', async () => {
    await readPendingImage('blob:http://localhost/abc');
    await readPendingImage('blob:http://localhost/abc');

    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });

  it('hands back an already-stored URL untouched, so re-saving re-sends nothing', async () => {
    const stored = 'https://bucket/avatars/a.png';

    expect(await readPendingImage(stored)).toBe(stored);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('hands back an empty field untouched', async () => {
    expect(await readPendingImage('')).toBe('');
    expect(fetch).not.toHaveBeenCalled();
  });

  describe('with maxEdge', () => {
    const constructed: Array<[number, number]> = [];
    const converted: Array<{ type: string }> = [];

    beforeEach(() => {
      constructed.length = 0;
      converted.length = 0;
      vi.stubGlobal('createImageBitmap', vi.fn(() => Promise.resolve({ width: 2000, height: 1000, close: vi.fn() })));
      vi.stubGlobal(
        'OffscreenCanvas',
        class {
          constructor(public width: number, public height: number) {
            constructed.push([width, height]);
          }
          getContext() {
            return { drawImage: vi.fn() };
          }
          convertToBlob(options: { type: string }) {
            converted.push(options);
            return Promise.resolve(new Blob([new Uint8Array([1])], { type: options.type }));
          }
        },
      );
    });

    it('caps the long edge and keeps a PNG a PNG', async () => {
      const value = await readPendingImage('blob:http://localhost/abc', { maxEdge: 512 });

      expect(constructed).toEqual([[512, 256]]);
      expect(converted).toEqual([{ type: 'image/png', quality: 0.85 }]);
      expect(value.startsWith('data:image/png;base64,')).toBe(true);
    });

    it('sends the original where the browser cannot resize', async () => {
      vi.stubGlobal('createImageBitmap', undefined);

      const value = await readPendingImage('blob:http://localhost/abc', { maxEdge: 512 });

      expect(constructed).toEqual([]);
      expect(value).toBe(`data:image/png;base64,${Buffer.from([137, 80, 78, 71]).toString('base64')}`);
    });
  });
});
