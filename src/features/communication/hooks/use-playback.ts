import { useEffect, useState } from 'react';

const SECONDS_PER_WORD = 0.42;
const secondsOf = (line: string) => Math.max(1.2, line.split(' ').length * SECONDS_PER_WORD);

/** How long a message takes to say, as m:ss. */
export function lengthOf(lines: string[]): string {
  const seconds = Math.round(lines.reduce((sum, line) => sum + secondsOf(line), 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Plays a sample message. There is no recording, so the browser's own voice reads it, one sentence at a time; where
 * it has no voice, the sentences move on in silence. Sample messages only: some browsers send the words to an online
 * voice, so a real message must never come through here. `at` is the sentence being said, -1 when stopped.
 */
export function usePlayback(lines: string[]) {
  const [at, setAt] = useState(-1);

  useEffect(() => {
    if (at < 0) return;
    const next = () => setAt(at + 1 < lines.length ? at + 1 : -1);
    let timer = setTimeout(next, secondsOf(lines[at]) * 1000);
    const speech = 'speechSynthesis' in window ? window.speechSynthesis : undefined;
    const words = speech && new SpeechSynthesisUtterance(lines[at].replaceAll('(unclear)', '...'));
    if (speech && words) {
      words.lang = 'en-US';
      // A voice sets the pace itself. The long wait is for one that starts and never says it has finished.
      words.onstart = () => {
        clearTimeout(timer);
        timer = setTimeout(next, secondsOf(lines[at]) * 3000);
      };
      words.onend = next;
      speech.speak(words);
    }
    return () => {
      clearTimeout(timer);
      if (words) { words.onstart = null; words.onend = null; }
      speech?.cancel();
    };
  }, [at, lines]);

  return { at, playing: at >= 0, toggle: () => setAt(at < 0 ? 0 : -1) };
}
