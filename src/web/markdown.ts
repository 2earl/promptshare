/**
 * Markdown for agents (docs/DESIGN.md §9c): the two public pages as Markdown, for a request that
 * asks with `Accept: text/markdown`. Browsers never ask for it, so they keep getting HTML.
 *
 * The page's own HTML is converted after it was translated, so the Markdown is in the reader's
 * language and can't drift from the page. The converter knows only the elements those pages
 * use: headings, paragraphs, lists, one table, links, code, bold and the name of a folded part.
 */

const SITE = 'https://promptshare.cc';

/** Whether the request asks for Markdown (and doesn't rule it out with q=0). */
export function wantsMarkdown(accept: string | undefined): boolean {
  if (!accept) return false;
  return accept.split(',').some((part) => {
    const [type = '', ...params] = part.split(';').map((p) => p.trim().toLowerCase());
    if (type !== 'text/markdown') return false;
    const q = params.find((p) => p.startsWith('q='));
    return q === undefined || Number(q.slice(2)) > 0;
  });
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code: string) => {
    if (code.startsWith('#')) {
      const point =
        code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isInteger(point) && point > 0 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

/** Removes what `pattern` matches until nothing is left: one pass can leave a tag put together
 *  from the pieces around a removed one (`<scr<b>ipt>`). */
function without(html: string, pattern: RegExp): string {
  let before: string;
  let after = html;
  do {
    before = after;
    after = before.replace(pattern, '');
  } while (after !== before);
  return after;
}

const TAG = /<[^>]*>/g;

/** Text for a Markdown document: entities decoded, but never a raw `<` a renderer could take for
 *  HTML. */
const plain = (html: string) => decode(without(html, TAG)).replace(/</g, '&lt;');

const absolute = (href: string) => (href.startsWith('/') ? `${SITE}${href}` : href);

/** Links, code and bold inside one block; every other tag is dropped. */
function inline(html: string): string {
  const text = html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<code\b[^>]*>(.*?)<\/code>/gis, (_, code: string) => `\`${without(code, TAG)}\``)
    .replace(/<(strong|b)\b[^>]*>(.*?)<\/\1>/gis, (_, _tag, bold: string) => `**${bold.trim()}**`)
    .replace(
      /<a\b[^>]*\shref="([^"]*)"[^>]*>(.*?)<\/a>/gis,
      (_, href: string, label: string) =>
        `[${without(label, TAG).trim()}](${absolute(decode(href))})`,
    );
  // Two links side by side (a row of buttons) stay two links.
  return plain(text).replace(/\)\[/g, ') [').replace(/\s+/g, ' ').trim();
}

function table(html: string): string {
  const rows = [...html.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gis)].map((row) =>
    [...(row[1] ?? '').matchAll(/<(th|td)\b([^>]*)>(.*?)<\/\1>/gis)].map((cell) => ({
      text: inline(cell[3] ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/\|/g, '\\|'),
      group: /scope="rowgroup"/.test(cell[2] ?? ''),
    })),
  );
  const width = Math.max(...rows.map((r) => r.length), 1);
  const line = (cells: string[]) =>
    `| ${[...cells, ...Array<string>(width - cells.length).fill('')].join(' | ')} |`;
  const [head, ...body] = rows;
  if (!head) return '';
  return [
    line(head.map((c) => c.text)),
    line(Array<string>(width).fill('---')),
    ...body.map((r) => line(r.map((c) => (c.group ? `**${c.text}**` : c.text)))),
  ].join('\n');
}

function list(html: string, ordered: boolean): string {
  return [...html.matchAll(/<li\b[^>]*>(.*?)<\/li>/gis)]
    .map((item, index) => {
      const inner = item[1] ?? '';
      // A step: a heading and its text.
      const heading = /<h[23]\b[^>]*>(.*?)<\/h[23]>/is.exec(inner);
      const text = heading
        ? `**${inline(heading[1] ?? '')}** ${inline(inner.replace(heading[0], ''))}`.trim()
        : inline(inner);
      return `${ordered ? `${String(index + 1)}.` : '-'} ${text}`;
    })
    .join('\n');
}

function blocks(html: string): string {
  const out: string[] = [];
  const kept: string[] = [];
  // Lists and tables first, kept aside so their inner tags aren't read as paragraphs.
  const keep = (text: string) => `\n<x-kept ${String(kept.push(text) - 1)}>\n`;
  const rest = html
    .replace(/<table\b[^>]*>(.*?)<\/table>/gis, (_, inner: string) => keep(table(inner)))
    .replace(/<ol\b[^>]*>(.*?)<\/ol>/gis, (_, inner: string) => keep(list(inner, true)))
    .replace(/<ul\b[^>]*>(.*?)<\/ul>/gis, (_, inner: string) => keep(list(inner, false)));
  // A summary names what it opens (an assistant, the table of tools): a bold line.
  const pattern = /<x-kept (\d+)>|<(h[1-3]|p|summary)\b[^>]*>(.*?)<\/\2>/gis;
  for (const match of rest.matchAll(pattern)) {
    if (match[1] !== undefined) {
      out.push(kept[Number(match[1])] ?? '');
      continue;
    }
    const text = inline(match[3] ?? '');
    if (!text) continue;
    const tag = (match[2] ?? 'p').toLowerCase();
    out.push(
      tag === 'p'
        ? text
        : tag === 'summary'
          ? `**${text}**`
          : `${'#'.repeat(Number(tag[1]))} ${text}`,
    );
  }
  return out.filter(Boolean).join('\n\n');
}

const attribute = (html: string, pattern: RegExp) => decode(pattern.exec(html)?.[1] ?? '');

/** A finished page as Markdown: what it is (front matter), then its main content. */
export function toMarkdown(page: string): string {
  const main = without(
    without(
      /<main\b[^>]*>(.*?)<\/main>/is.exec(page)?.[1] ?? '',
      // Controls say nothing in a document: forms, menus, and the Copy buttons with their status.
      /<(script|style|form|nav|button|output)\b[^>]*>.*?<\/\1\s*>/gis,
    ),
    // Drawings that repeat the text for sighted readers.
    /<(figure|div|span|svg)\b[^>]*\saria-hidden="true"[^>]*>.*?<\/\1\s*>/gis,
  );
  const quoted = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  const front = [
    ['title', attribute(page, /<title>(.*?)<\/title>/is)],
    ['description', attribute(page, /<meta name="description" content="([^"]*)"/i)],
    ['url', attribute(page, /<link rel="canonical" href="([^"]*)"/i)],
  ]
    .filter(([, value]) => value)
    .map(([key, value]) => `${key ?? ''}: ${quoted(value ?? '')}`);
  return `---\n${front.join('\n')}\n---\n\n${blocks(main)}\n`;
}

/** A rough size for agents that budget their context: about four characters a token. */
export const tokenEstimate = (markdown: string) => Math.ceil(markdown.length / 4);
