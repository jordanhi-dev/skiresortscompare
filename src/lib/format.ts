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
