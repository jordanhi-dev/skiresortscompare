export type InlineTokenType = 'text' | 'time' | 'price' | 'arrow' | 'nowrap' | 'group';

export interface InlineToken {
  type: InlineTokenType;
  value: string;
  /** 與金額／數值黏合不拆行的短前綴（例：「平日 」「折 」「S 」） */
  prefix?: string;
  /** type === 'group' 時的內部原子 token（整組以 white-space: nowrap 保護，不拆斷括弧或短引號） */
  children?: InlineToken[];
}

export interface FormattedBullet {
  label: string | null;
  lines: InlineToken[][];
}

const MAX_PAREN_GROUP_WIDTH = 17.5;
const MAX_QUOTE_GROUP_WIDTH = 12;
const MAX_STOP_ITEM_WIDTH = 21.5;

/** 估算字串視覺寬度（全形／中文 1.0、半形 ASCII 0.55），確保 nowrap 群組在 375px 手機絕不撐破版面 */
function estimateVisualWidth(str: string): number {
  let w = 0;
  for (let i = 0; i < str.length; i++) {
    w += str.charCodeAt(i) <= 127 ? 0.55 : 1.0;
  }
  return w;
}

/**
 * 依括弧外的分號「；」「;」切分字串，避免誤拆括弧內文字。
 */
export function splitBySemicolonOutsideParens(raw: string | null | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  const s = raw.trim();
  const segments: string[] = [];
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
      if (trimmed) segments.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = current.trim();
  if (tail) segments.push(tail);
  return segments;
}

/**
 * 匹配全站不可拆斷的原子詞組：
 * 1. 金額與短前綴／單位（S ¥10,000、折 ¥2,000、平日 ¥4,000、¥4,400／張、¥4,000–¥4,900）
 * 2. 時間與時間區間（08:18、08:30–15:30）
 * 3. 日期與日期區間（12/26–1/3、2026/12/31、2026/12/1–2027/3/31）
 * 4. 折扣百分比（27% OFF、20%–27% OFF）
 * 5. 兩字英文專有名詞（BunkLodge NEKOMA、Snow Liner、QR Code、MOBIRY DAYS）
 * 6. 路線箭頭（→、⇔）
 */
const INLINE_TOKEN_RE =
  /((?:(?<![A-Za-z])[A-Z]\s+|(?:折扣|折|滿|省|平日|假日|全日|大人|兒童|小學生|原價|押金|運費|單程|來回|合計|平均|約)\s*)?¥[\d,]+(?:\s*[–—-]\s*¥?[\d,]+)?(?:[／/][張日人趟組])?|\b\d{1,2}:\d{2}(?:\s*[–—-]\s*\d{1,2}:\d{2})?\b|\b(?:\d{4}\/)?\d{1,2}\/\d{1,2}(?:\s*[–—-]\s*(?:\d{4}\/)?\d{1,2}\/\d{1,2})?\b|\b\d{1,2}%?(?:\s*[–—-]\s*\d{1,2})?%\s*OFF\b|\b[A-Z][A-Za-z0-9&.-]*\s+[A-Z][A-Za-z0-9&.-]*\b|[→⇔])/g;

function tokenizeAtomic(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;

  for (const match of line.matchAll(INLINE_TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ type: 'text', value: line.slice(lastIndex, idx) });
    }
    const val = match[0];

    if (val === '→' || val === '⇔') {
      tokens.push({ type: 'arrow', value: val });
    } else if (val.includes('¥')) {
      const yenIdx = val.indexOf('¥');
      const prefix = yenIdx > 0 ? val.slice(0, yenIdx) : undefined;
      tokens.push({ type: 'price', prefix, value: val.slice(yenIdx) });
    } else if (/^\d{1,2}:\d{2}/.test(val)) {
      tokens.push({ type: 'time', value: val });
    } else {
      tokens.push({ type: 'nowrap', value: val });
    }

    lastIndex = idx + val.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'text', value: line.slice(lastIndex) });
  }

  return tokens;
}

/** 保護長括弧結尾的最後 3–4 字＋「）」，避免留下單字孤尾（如「制）」「用）」） */
function protectClosingParenTail(tokens: InlineToken[]): InlineToken[] {
  if (tokens.length === 0) return tokens;
  const last = tokens[tokens.length - 1];
  if (last.type === 'text' && /[）)]$/.test(last.value)) {
    const tailLen = Math.min(4, last.value.length);
    if (last.value.length > tailLen) {
      return [
        ...tokens.slice(0, -1),
        { type: 'text', value: last.value.slice(0, -tailLen) },
        { type: 'nowrap', value: last.value.slice(-tailLen) },
      ];
    }
    return [...tokens.slice(0, -1), { type: 'nowrap', value: last.value }];
  }
  return tokens;
}

/**
 * 處理單一頂層括弧片段：
 * - 短括弧（<= 17.5 視覺字寬）：整組 nowrap，絕不拆斷括弧。
 * - 長括弧（> 17.5 視覺字寬）：依內部「，」「、」「／」（不含「／張」等單位）切為保護子段，
 *   僅在標點處換行，且結尾不留單字孤尾。
 */
function tokenizeParenthetical(parenText: string): InlineToken[] {
  if (estimateVisualWidth(parenText) <= MAX_PAREN_GROUP_WIDTH) {
    return [{ type: 'group', value: parenText, children: tokenizeAtomic(parenText) }];
  }

  const openCh = parenText[0];
  const closeCh = parenText[parenText.length - 1];
  const inner = parenText.slice(1, -1);

  // Split inner clauses after ，、 or ／ (unless ／ is part of a unit like ／張 ／日)
  const clauses: string[] = [];
  let buf = '';
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    buf += ch;
    const isBreakPunct =
      ch === '，' ||
      ch === '、' ||
      (ch === '／' && !/[張日人趟組]/.test(inner[i + 1] ?? ''));
    if (isBreakPunct) {
      clauses.push(buf);
      buf = '';
    }
  }
  if (buf) clauses.push(buf);

  if (clauses.length === 0) {
    return [{ type: 'group', value: parenText, children: tokenizeAtomic(parenText) }];
  }

  clauses[0] = openCh + clauses[0];
  clauses[clauses.length - 1] = clauses[clauses.length - 1] + closeCh;

  const result: InlineToken[] = [];
  for (const clause of clauses) {
    if (estimateVisualWidth(clause) <= MAX_PAREN_GROUP_WIDTH) {
      result.push({ type: 'group', value: clause, children: tokenizeAtomic(clause) });
    } else {
      result.push(...protectClosingParenTail(tokenizeAtomic(clause)));
    }
  }
  return result;
}

/**
 * 全站行內詞組斷字保護與高亮解析：
 * - 短括弧「（…）」與短引號「『…』／「…」」整組不折行
 * - 長括弧僅於內部標點處折行、結尾不留孤字
 * - 金額（含短前綴與單位）、時間、日期區間、% OFF 皆不折行
 */
export function tokenizeInline(line: string): InlineToken[] {
  const result: InlineToken[] = [];
  let i = 0;
  let plain = '';

  const flushPlain = () => {
    if (plain) {
      result.push(...tokenizeAtomic(plain));
      plain = '';
    }
  };

  while (i < line.length) {
    const ch = line[i];

    // Top-level balanced parentheses （...） or (...)
    if (ch === '（' || ch === '(') {
      let depth = 0;
      let j = i;
      while (j < line.length) {
        if (line[j] === '（' || line[j] === '(') depth++;
        else if (line[j] === '）' || line[j] === ')') {
          depth--;
          if (depth === 0) break;
        }
        j++;
      }
      if (j < line.length && depth === 0) {
        flushPlain();
        result.push(...tokenizeParenthetical(line.slice(i, j + 1)));
        i = j + 1;
        continue;
      }
    }

    // Short quotes 「...」 kept together when <= 12 visual width
    if (ch === '「') {
      const closeIdx = line.indexOf('」', i + 1);
      if (closeIdx > i) {
        const quoted = line.slice(i, closeIdx + 1);
        if (!/[（()）]/.test(quoted) && estimateVisualWidth(quoted) <= MAX_QUOTE_GROUP_WIDTH) {
          flushPlain();
          result.push({ type: 'group', value: quoted, children: tokenizeAtomic(quoted) });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    plain += ch;
    i++;
  }

  flushPlain();
  return result;
}

/**
 * 將以括弧外分號「；」分隔的項目拆成條列結構；
 * 同一項目內可用「\n」換行（無需使用 <br>），
 * 並自動擷取開頭短標籤（例「平日時刻：」）與高亮／保護時間、金額、日期區間、短括弧與箭頭。
 */
export function parseFormattedBullets(raw: string | null | undefined): FormattedBullet[] {
  const segments = splitBySemicolonOutsideParens(raw);
  if (segments.length === 0) return [];

  return segments.map((segment) => {
    const labelMatch = segment.match(/^((?:[^：\n（）()]|（[^（）\n]*）|\([^()\n]*\)){2,20})：\s*([\s\S]*)$/);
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

/** 將「停靠：站A、站B（說明）」依括弧外頓號切為每站一個不可拆斷的群組，只在「、」處換行 */
function tokenizeStopListLine(line: string): InlineToken[] {
  const body = line.slice('停靠：'.length);
  const items: string[] = [];
  let depth = 0;
  let buf = '';

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    buf += ch;
    if (ch === '（' || ch === '(') depth++;
    else if (ch === '）' || ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && ch === '、') {
      items.push(buf);
      buf = '';
    }
  }
  if (buf) items.push(buf);

  const tokens: InlineToken[] = [{ type: 'nowrap', value: '停靠：' }];
  for (const item of items) {
    if (estimateVisualWidth(item) <= MAX_STOP_ITEM_WIDTH) {
      tokens.push({ type: 'group', value: item, children: tokenizeAtomic(item) });
    } else {
      tokens.push(...tokenizeInline(item));
    }
  }
  return tokens;
}

/**
 * 依括弧外的全形／半形直線「｜」「|」切分多段票價明細，
 * 讓前端以段落為單位彈性換行，避免把「｜戶河內 IC 接駁免費」從中間劈斷。
 */
export function splitPipeSegments(raw: string | null | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  const s = raw.trim();
  const segments: string[] = [];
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
    } else if (depth === 0 && (ch === '｜' || ch === '|')) {
      const trimmed = current.trim();
      if (trimmed) segments.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = current.trim();
  if (tail) segments.push(tail);
  return segments;
}

/**
 * 將備註依括弧外的分號「；」拆成多行並套用全站不拆行 token 保護。
 * 以「停靠：」開頭的停靠站清單會將每一站（含該站專屬時間或營業日備註）視為完整單元，僅在「、」處換行。
 */
export function parseNoteLines(raw: string | null | undefined): InlineToken[][] {
  return splitBySemicolonOutsideParens(raw).map((line) =>
    line.startsWith('停靠：') ? tokenizeStopListLine(line) : tokenizeInline(line)
  );
}
