// A recipe's steps, one per line; a number at the start of a line is dropped, since the list numbers them. A first
// line that is all in parentheses, like «(claude)», says who wrote the steps (Ángela, 24/11): it goes next to the
// title, not as a step.
export function readInstructions(text: string): { byline: string; steps: string[] } {
  const lines = text.split('\n').map(line => line.replace(/^\s*\d+[.)-]\s*/, '').trim()).filter(Boolean);
  const byline = /^\([^()]+\)$/.test(lines[0] ?? '') ? lines[0] : '';
  return { byline, steps: byline ? lines.slice(1) : lines };
}
