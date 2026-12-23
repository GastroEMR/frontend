/**
 * A check-in document's paragraphs as blocks. The backend (`scheduling/checkin_documents.py`)
 * marks structure inside the strings: `## ` a section heading, `### ` a sub-heading, `- ` a
 * bullet (runs of bullets become one list). Anything else is prose.
 */
export type ConsentBlock =
  | { kind: 'section' | 'subsection' | 'text'; text: string }
  | { kind: 'list'; items: string[] };

export function consentBlocks(paragraphs: readonly string[]): ConsentBlock[] {
  const blocks: ConsentBlock[] = [];
  for (const p of paragraphs) {
    if (p.startsWith('- ')) {
      const last = blocks.at(-1);
      if (last?.kind === 'list') last.items.push(p.slice(2));
      else blocks.push({ kind: 'list', items: [p.slice(2)] });
    } else if (p.startsWith('### ')) blocks.push({ kind: 'subsection', text: p.slice(4) });
    else if (p.startsWith('## ')) blocks.push({ kind: 'section', text: p.slice(3) });
    else blocks.push({ kind: 'text', text: p });
  }
  return blocks;
}
