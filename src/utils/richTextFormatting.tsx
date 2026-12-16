import React from 'react';

export type BoldMode = 'bold' | 'normal' | null;
export type TextAlignMode = 'left' | 'center' | 'right' | 'justify';

export interface TextStyleConfig {
  bold?: BoldMode;
  color?: string;
  fontSize?: number;
  align?: TextAlignMode;
}

export interface RichTextSegment {
  text: string;
  bold?: 'bold' | 'normal';
  color?: string;
  fontSize?: number;
}

export const PRESET_TEXT_COLORS: { label: string; hex: string }[] = [
  { label: 'সাদা', hex: '#ffffff' },
  { label: 'হালকা ধূসর', hex: '#d4d4d8' },
  { label: 'সায়ান', hex: '#00d2ff' },
  { label: 'সবুজ', hex: '#34d399' },
  { label: 'হলুদ', hex: '#fbbf24' },
  { label: 'সোনালী', hex: '#f3d574' },
  { label: 'গোলাপী', hex: '#f472b6' },
  { label: 'লাল', hex: '#fb7185' },
  { label: 'বেগুনি', hex: '#a78bfa' },
  { label: 'কমলা', hex: '#fb923c' },
  { label: 'নীল', hex: '#38bdf8' },
];

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function sanitizeHexColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : undefined;
}

export function clampFontSize(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  const rounded = Math.round(raw);
  if (rounded < 10) return 10;
  if (rounded > 48) return 48;
  return rounded;
}

export function sanitizeBoldMode(raw: unknown): BoldMode {
  if (raw === 'bold' || raw === 'normal') return raw;
  return null;
}

export function sanitizeTextAlign(raw: unknown): TextAlignMode | undefined {
  if (raw === 'left' || raw === 'center' || raw === 'right' || raw === 'justify') {
    return raw;
  }
  return undefined;
}

export function sanitizeTextStyleConfig(raw: unknown): TextStyleConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const bold = sanitizeBoldMode(obj.bold);
  const color = sanitizeHexColor(obj.color);
  const fontSize = clampFontSize(obj.fontSize);
  const align = sanitizeTextAlign(obj.align);
  if (!bold && !color && !fontSize && !align) return undefined;
  return {
    ...(bold ? { bold } : {}),
    ...(color ? { color } : {}),
    ...(fontSize ? { fontSize } : {}),
    ...(align ? { align } : {}),
  };
}

interface ActiveFrame {
  bold?: 'bold' | 'normal';
  color?: string;
  fontSize?: number;
}

const OPEN_TAG_RE = /^\[(b|n|c=(#[0-9a-fA-F]{3,8})|s=(\d{1,2}))\]/i;
const CLOSE_TAG_RE = /^\[\/(b|n|c|s)\]/i;

export function parseRichTextSegments(input: string): RichTextSegment[] {
  if (!input) return [];
  const stack: ActiveFrame[] = [{}];
  const segments: RichTextSegment[] = [];
  let buffer = '';
  let i = 0;

  const flush = () => {
    if (!buffer) return;
    const top = stack[stack.length - 1];
    segments.push({
      text: buffer,
      ...(top.bold ? { bold: top.bold } : {}),
      ...(top.color ? { color: top.color } : {}),
      ...(top.fontSize ? { fontSize: top.fontSize } : {}),
    });
    buffer = '';
  };

  while (i < input.length) {
    if (input[i] === '[') {
      const slice = input.slice(i, i + 24);
      const openMatch = OPEN_TAG_RE.exec(slice);
      if (openMatch) {
        const fullTag = openMatch[0];
        const kind = openMatch[1].toLowerCase();
        const prev = stack[stack.length - 1];
        if (kind === 'b') {
          flush();
          stack.push({ ...prev, bold: 'bold' });
          i += fullTag.length;
          continue;
        }
        if (kind === 'n') {
          flush();
          stack.push({ ...prev, bold: 'normal' });
          i += fullTag.length;
          continue;
        }
        if (kind.startsWith('c=')) {
          const validColor = sanitizeHexColor(openMatch[2]);
          if (validColor) {
            flush();
            stack.push({ ...prev, color: validColor });
            i += fullTag.length;
            continue;
          }
        }
        if (kind.startsWith('s=')) {
          const parsedSize = clampFontSize(Number(openMatch[3]));
          if (parsedSize) {
            flush();
            stack.push({ ...prev, fontSize: parsedSize });
            i += fullTag.length;
            continue;
          }
        }
      }

      const closeMatch = CLOSE_TAG_RE.exec(slice);
      if (closeMatch && stack.length > 1) {
        flush();
        stack.pop();
        i += closeMatch[0].length;
        continue;
      }
    }

    buffer += input[i];
    i += 1;
  }

  flush();
  return segments;
}

export function stripRichTextTokens(input: string): string {
  return parseRichTextSegments(input)
    .map((s) => s.text)
    .join('');
}

export function wrapSelectionWithTag(
  value: string,
  selStart: number,
  selEnd: number,
  tagType: 'b' | 'n' | 'c' | 's',
  tagParam?: string
): { nextValue: string; nextStart: number; nextEnd: number } | null {
  const start = Math.max(0, Math.min(selStart, selEnd));
  const end = Math.min(value.length, Math.max(selStart, selEnd));
  if (end <= start) return null;

  const selected = value.slice(start, end);
  if (!selected) return null;

  const openTag =
    tagType === 'b'
      ? '[b]'
      : tagType === 'n'
        ? '[n]'
        : tagType === 'c'
          ? `[c=${tagParam}]`
          : `[s=${tagParam}]`;
  const closeTag = `[/${tagType}]`;

  // If the selected string is already wrapped directly in the exact same tag for b/n, unwrap it
  if ((tagType === 'b' || tagType === 'n') && selected.startsWith(openTag) && selected.endsWith(closeTag)) {
    const inner = selected.slice(openTag.length, selected.length - closeTag.length);
    const nextValue = value.slice(0, start) + inner + value.slice(end);
    return { nextValue, nextStart: start, nextEnd: start + inner.length };
  }

  // Also check if surrounding text immediately wraps the selection with [b]...[/b]
  if (
    (tagType === 'b' || tagType === 'n') &&
    start >= openTag.length &&
    value.slice(start - openTag.length, start) === openTag &&
    value.slice(end, end + closeTag.length) === closeTag
  ) {
    const nextValue =
      value.slice(0, start - openTag.length) +
      selected +
      value.slice(end + closeTag.length);
    const newStart = start - openTag.length;
    return { nextValue, nextStart: newStart, nextEnd: newStart + selected.length };
  }

  const wrapped = `${openTag}${selected}${closeTag}`;
  const nextValue = value.slice(0, start) + wrapped + value.slice(end);
  return {
    nextValue,
    nextStart: start,
    nextEnd: start + wrapped.length,
  };
}

interface RichFormattedTextProps {
  text: string;
  baseStyle?: TextStyleConfig;
  className?: string;
  style?: React.CSSProperties;
}

export const RichFormattedText: React.FC<RichFormattedTextProps> = ({
  text,
  baseStyle,
  className,
  style,
}) => {
  const segments = parseRichTextSegments(text);
  const rootStyle: React.CSSProperties = {
    whiteSpace: 'pre-wrap',
    ...style,
    ...(baseStyle?.bold === 'bold'
      ? { fontWeight: 700 }
      : baseStyle?.bold === 'normal'
        ? { fontWeight: 400 }
        : {}),
    ...(baseStyle?.color ? { color: baseStyle.color } : {}),
    ...(baseStyle?.fontSize ? { fontSize: `${baseStyle.fontSize}px`, lineHeight: 1.55 } : {}),
    ...(baseStyle?.align ? { display: 'block', textAlign: baseStyle.align, width: '100%' } : {}),
  };

  if (segments.length === 0) {
    return (
      <span className={className} style={rootStyle}>
        {text}
      </span>
    );
  }

  return (
    <span className={className} style={rootStyle}>
      {segments.map((seg, idx) => {
        const hasSegStyle = Boolean(seg.bold || seg.color || seg.fontSize);
        if (!hasSegStyle) {
          return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
        }
        const segStyle: React.CSSProperties = {
          ...(seg.bold === 'bold'
            ? { fontWeight: 700 }
            : seg.bold === 'normal'
              ? { fontWeight: 400 }
              : {}),
          ...(seg.color ? { color: seg.color } : {}),
          ...(seg.fontSize ? { fontSize: `${seg.fontSize}px`, lineHeight: 1.45 } : {}),
        };
        return (
          <span key={idx} style={segStyle}>
            {seg.text}
          </span>
        );
      })}
    </span>
  );
};
