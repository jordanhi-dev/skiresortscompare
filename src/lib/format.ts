export type InlineTokenType = 'text' | 'time' | 'price' | 'arrow';

export interface InlineToken {
  type: InlineTokenType;
  value: string;
}

export interface FormattedBullet {
  label: string | null;
  lines: InlineToken[][];
}

// Match prices (¥1,500 / ¥11,500–¥13,300), times (08:18 / 24:00), or route arrows (→ / ⇔)
const INLINE_TOKEN_RE = /(¥[\d,]+(?:\s*[–—-]\s*¥?[\d,]+)?|\b\d{1,2}:\d{2}\b|[→⇔])/g;

export function tokenizeInline(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;

  for (const match of line.matchAll(INLINE_TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ type: 'text', value: line.slice(lastIndex, idx) });
    }
    const val = match[0];
    let type: InlineTokenType = 'text';
    if (val.startsWith('¥')) {
      type = 'price';
    } else if (val === '→' || val === '⇔') {
      type = 'arrow';
    } else {
      type = 'time';
    }
    tokens.push({ type, value: val });
    lastIndex = idx + val.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'text', value: line.slice(lastIndex) });
  }

  return tokens;
}

/**
 * 將以分號「；」分隔的項目拆成條列結構；
 * 同一項目內可用「\n」換行（無需使用 <br>），
 * 並自動擷取開頭短標籤（例「平日時刻：」）與高亮時間、金額與箭頭。
 */
export function parseFormattedBullets(raw: string | null | undefined): FormattedBullet[] {
  if (!raw || !raw.trim()) return [];

  return raw
    .split(/[；;]/)
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => {
      const labelMatch = segment.match(/^([^：\n]{2,36})：\s*([\s\S]*)$/);
      const label = labelMatch ? labelMatch[1].trim() : null;
      const body = labelMatch ? labelMatch[2].trim() : segment;

      const rawLines = body
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      return {
        label,
        lines: rawLines.map(tokenizeInline),
      };
    });
}

export interface RouteChunk {
  sep: string;
  text: string;
}

/**
 * 將路線字串依括弧外的「→」「⇔」「・」切為不可拆字的片段，
 * 讓前端換行只發生在箭頭或頓點處，不切斷地名或「站名＋時間」。
 */
export function splitRouteChunks(raw: string | null | undefined): RouteChunk[] {
  if (!raw || !raw.trim()) return [];
  const s = raw.trim();
  const chunks: RouteChunk[] = [];
  let depth = 0;
  let current = '';
  let pendingSep = '';

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '（' || ch === '(') {
      depth++;
      current += ch;
    } else if (ch === '）' || ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (depth === 0 && (ch === '→' || ch === '⇔' || ch === '・')) {
      const trimmed = current.trim();
      if (trimmed) {
        chunks.push({ sep: pendingSep, text: trimmed });
      }
      pendingSep = ch === '・' ? '・' : `${ch} `;
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = current.trim();
  if (tail) {
    chunks.push({ sep: pendingSep, text: tail });
  }
  return chunks;
}

export interface NoteSegment {
  text: string;
  nowrap: boolean;
}

/**
 * 將備註依括弧外的分號「；」拆成多行，
 * 並保護金額組合（如 B ¥11,300、¥600）不拆斷換行。
 */
export function parseNoteLines(raw: string | null | undefined): NoteSegment[][] {
  if (!raw || !raw.trim()) return [];
  const s = raw.trim();
  const lines: string[] = [];
  let depth = 0;
  let current = '';

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '（' || ch === '(') {
      depth++;
      current += ch;
    } else if (ch === '）' || ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (depth === 0 && (ch === '；' || ch === ';')) {
      const trimmed = current.trim();
      if (trimmed) lines.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) lines.push(current.trim());

  const NOWRAP_RE = /([A-Z]\s+¥[\d,]+|¥[\d,]+(?:\s*[–—-]\s*¥?[\d,]+)?)/g;
  return lines.map((line) => {
    const segs: NoteSegment[] = [];
    let last = 0;
    for (const m of line.matchAll(NOWRAP_RE)) {
      const idx = m.index ?? 0;
      if (idx > last) segs.push({ text: line.slice(last, idx), nowrap: false });
      segs.push({ text: m[0], nowrap: true });
      last = idx + m[0].length;
    }
    if (last < line.length) segs.push({ text: line.slice(last), nowrap: false });
    return segs;
  });
}
