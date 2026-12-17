import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  BoldMode,
  clampFontSize,
  parseRichTextSegments,
  PRESET_TEXT_COLORS,
  sanitizeHexColor,
  TextAlignMode,
  TextStyleConfig,
} from '../utils/richTextFormatting';

export type SyncStatusKind = 'idle' | 'syncing' | 'synced' | 'local_only' | 'error';

export interface CatalogSyncInfo {
  status: SyncStatusKind;
  lastSyncedAt?: string;
  cloudConnected?: boolean;
}

export const SyncStatusBadge: React.FC<{ syncInfo?: CatalogSyncInfo; compact?: boolean }> = ({
  syncInfo,
  compact = false,
}) => {
  if (!syncInfo) return null;
  const { status, lastSyncedAt, cloudConnected } = syncInfo;
  if (status === 'idle' && !lastSyncedAt && !cloudConnected) return null;

  let bgClass = 'bg-zinc-800/80 border-white/15 text-zinc-300';
  let iconClass = 'fa-cloud text-zinc-400';
  let label = cloudConnected ? 'ক্লাউড ডাটাবেস যুক্ত ✓' : 'সিঙ্ক প্রস্তুত';

  if (status === 'syncing') {
    bgClass = 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200';
    iconClass = 'fa-arrows-rotate fa-spin text-cyan-300';
    label = cloudConnected ? 'ক্লাউডে সেভ হচ্ছে...' : 'অটো-সিঙ্ক হচ্ছে...';
  } else if (status === 'synced') {
    bgClass = 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200';
    iconClass = 'fa-cloud-arrow-up text-emerald-300';
    const baseText = cloudConnected ? 'ক্লাউড ডাটাবেসে সেভ ✓' : 'সার্ভারে সিঙ্ক সম্পন্ন ✓';
    label = lastSyncedAt ? `${baseText} (${lastSyncedAt})` : baseText;
  } else if (status === 'local_only') {
    bgClass = 'bg-amber-500/15 border-amber-400/40 text-amber-200';
    iconClass = 'fa-triangle-exclamation text-amber-300';
    label = 'শুধু লোকাল/সাময়িক সেভ (ক্লাউডে সিঙ্ক হয়নি)';
  } else if (status === 'error') {
    bgClass = 'bg-red-500/15 border-red-400/40 text-red-200';
    iconClass = 'fa-circle-exclamation text-red-300';
    label = 'সিঙ্ক ব্যর্থ হয়েছে — পুনরায় চেষ্টা করুন';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${bgClass}`}
    >
      <i className={`fa-solid ${iconClass} text-[10px]`}></i>
      <span>{label}</span>
    </span>
  );
};

export interface SelectionStyleMetrics {
  hasSelection: boolean;
  selectedCharCount: number;
  minFontSizePx: number;
  maxFontSizePx: number;
  isMixedFontSize: boolean;
  style: TextStyleConfig;
}

export type ToolbarStyleAction =
  | { type: 'bold' }
  | { type: 'unbold' }
  | { type: 'color'; hex: string }
  | { type: 'clearColor' }
  | { type: 'sizeDelta'; delta: number }
  | { type: 'setSize'; size: number }
  | { type: 'align'; align: TextAlignMode }
  | { type: 'resetAll' };

const FONT_SIZE_PRESETS = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48];

interface CharRun {
  ch: string;
  bold?: 'bold' | 'normal';
  color?: string;
  fontSize?: number;
}

function sameRunStyle(a: CharRun, b: CharRun): boolean {
  return a.bold === b.bold && a.color === b.color && a.fontSize === b.fontSize;
}

function tokensToRuns(value: string): CharRun[] {
  const segs = parseRichTextSegments(value);
  const runs: CharRun[] = [];
  for (const seg of segs) {
    for (let i = 0; i < seg.text.length; i += 1) {
      runs.push({
        ch: seg.text[i],
        ...(seg.bold ? { bold: seg.bold } : {}),
        ...(seg.color ? { color: seg.color } : {}),
        ...(seg.fontSize ? { fontSize: seg.fontSize } : {}),
      });
    }
  }
  return runs;
}

function runsToTokens(runs: CharRun[]): string {
  if (runs.length === 0) return '';
  let out = '';
  let i = 0;
  while (i < runs.length) {
    const first = runs[i];
    let text = first.ch;
    let j = i + 1;
    while (j < runs.length && sameRunStyle(first, runs[j])) {
      text += runs[j].ch;
      j += 1;
    }

    let wrapped = text;
    if (first.bold === 'bold') wrapped = `[b]${wrapped}[/b]`;
    else if (first.bold === 'normal') wrapped = `[n]${wrapped}[/n]`;
    if (first.color) wrapped = `[c=${first.color}]${wrapped}[/c]`;
    if (first.fontSize) wrapped = `[s=${first.fontSize}]${wrapped}[/s]`;
    out += wrapped;
    i = j;
  }
  return out;
}

function parseInheritedElementStyle(el: HTMLElement, inherited: Omit<CharRun, 'ch'>): Omit<CharRun, 'ch'> {
  const next: Omit<CharRun, 'ch'> = { ...inherited };
  if (el.dataset.richBold === 'bold' || el.dataset.richBold === 'normal') {
    next.bold = el.dataset.richBold;
  } else if (el.tagName === 'B' || el.tagName === 'STRONG') {
    next.bold = 'bold';
  } else if (el.style.fontWeight) {
    const fw = el.style.fontWeight.trim().toLowerCase();
    const num = Number(fw);
    if (fw === 'bold' || (Number.isFinite(num) && num >= 600)) {
      next.bold = 'bold';
    } else if (fw === 'normal' || (Number.isFinite(num) && num > 0 && num < 500)) {
      next.bold = 'normal';
    }
  }

  if (el.dataset.richColor) {
    const valid = sanitizeHexColor(el.dataset.richColor);
    if (valid) next.color = valid;
  } else if (el.style.color) {
    const valid = rgbOrHexToHex(el.style.color);
    if (valid) next.color = valid;
  }

  if (el.dataset.richSize) {
    const sz = clampFontSize(Number(el.dataset.richSize));
    if (sz) next.fontSize = sz;
  } else if (el.style.fontSize) {
    const parsed = parseFloat(el.style.fontSize);
    const sz = clampFontSize(parsed);
    if (sz) next.fontSize = sz;
  }

  return next;
}

function rgbOrHexToHex(raw: string): string | undefined {
  const trimmed = raw.trim();
  const hexValid = sanitizeHexColor(trimmed);
  if (hexValid) return hexValid;
  const m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(trimmed);
  if (!m) return undefined;
  const r = Math.min(255, Number(m[1])).toString(16).padStart(2, '0');
  const g = Math.min(255, Number(m[2])).toString(16).padStart(2, '0');
  const b = Math.min(255, Number(m[3])).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

function extractRunsAndSelection(root: HTMLElement): {
  runs: CharRun[];
  selStart: number;
  selEnd: number;
  hasSelectionInRoot: boolean;
} {
  const runs: CharRun[] = [];
  const selection = window.getSelection();
  const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
  const hasSelectionInRoot = Boolean(range && root.contains(range.commonAncestorContainer));

  let selStart = -1;
  let selEnd = -1;

  const checkBoundary = (container: Node, offset: number) => {
    if (!range || !hasSelectionInRoot) return;
    if (container === range.startContainer && offset === range.startOffset && selStart === -1) {
      selStart = runs.length;
    }
    if (container === range.endContainer && offset === range.endOffset && selEnd === -1) {
      selEnd = runs.length;
    }
  };

  const walk = (node: Node, inherited: Omit<CharRun, 'ch'>, isRootChild: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.nodeValue || '';
      for (let i = 0; i < text.length; i += 1) {
        checkBoundary(node, i);
        runs.push({ ch: text[i], ...inherited });
      }
      checkBoundary(node, text.length);
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;

    if (el.tagName === 'BR') {
      // Ignore synthetic trailing sentinel BR inside empty block or root end
      if (el.dataset.richSentinel === 'true') {
        checkBoundary(el, 0);
        return;
      }
      checkBoundary(el, 0);
      runs.push({ ch: '\n', ...inherited });
      return;
    }

    const nextStyle = el === root ? inherited : parseInheritedElementStyle(el, inherited);
    const isBlock = el.tagName === 'DIV' || el.tagName === 'P';

    // Handle block element newlines added by Enter in contentEditable
    if (isBlock && !isRootChild && runs.length > 0 && runs[runs.length - 1]?.ch !== '\n') {
      runs.push({ ch: '\n', ...inherited });
    } else if (isBlock && el !== root && runs.length > 0 && runs[runs.length - 1]?.ch !== '\n') {
      runs.push({ ch: '\n', ...inherited });
    }

    const children = Array.from(el.childNodes);
    for (let idx = 0; idx < children.length; idx += 1) {
      checkBoundary(el, idx);
      const child = children[idx];
      // If a DIV/P contains solely a BR (blank line from pressing Enter), treat it as single newline, not two
      if (
        child.nodeType === Node.ELEMENT_NODE &&
        (child as HTMLElement).tagName === 'BR' &&
        children.length === 1 &&
        isBlock &&
        el !== root
      ) {
        checkBoundary(child, 0);
        // Block entry already appended '\n' if runs.length > 0; if runs.length === 0, append '\n'
        if (runs.length === 0 || runs[runs.length - 1]?.ch !== '\n') {
          runs.push({ ch: '\n', ...nextStyle });
        } else if (el.previousSibling) {
          runs.push({ ch: '\n', ...nextStyle });
        }
        continue;
      }
      walk(child, nextStyle, el === root);
    }
    checkBoundary(el, children.length);
  };

  walk(root, {}, true);

  if (selStart === -1) selStart = 0;
  if (selEnd === -1) selEnd = selStart;
  if (selEnd < selStart) {
    const tmp = selStart;
    selStart = selEnd;
    selEnd = tmp;
  }

  return { runs, selStart, selEnd, hasSelectionInRoot };
}

function renderRunsToDom(
  root: HTMLElement,
  runs: CharRun[],
  restoreStart?: number,
  restoreEnd?: number
) {
  while (root.firstChild) {
    root.removeChild(root.firstChild);
  }

  let startNode: Node | null = null;
  let startOffset = 0;
  let endNode: Node | null = null;
  let endOffset = 0;

  let globalIdx = 0;

  const appendTextSegment = (text: string, style: Omit<CharRun, 'ch'>) => {
    const textNode = document.createTextNode(text);
    const segStart = globalIdx;
    const segEnd = globalIdx + text.length;

    if (typeof restoreStart === 'number' && startNode === null && restoreStart >= segStart && restoreStart <= segEnd) {
      startNode = textNode;
      startOffset = restoreStart - segStart;
    }
    if (typeof restoreEnd === 'number' && endNode === null && restoreEnd >= segStart && restoreEnd <= segEnd) {
      endNode = textNode;
      endOffset = restoreEnd - segStart;
    }

    const hasFormatting = Boolean(style.bold || style.color || style.fontSize);
    if (!hasFormatting) {
      root.appendChild(textNode);
    } else {
      const span = document.createElement('span');
      if (style.bold === 'bold') {
        span.dataset.richBold = 'bold';
        span.style.fontWeight = '700';
      } else if (style.bold === 'normal') {
        span.dataset.richBold = 'normal';
        span.style.fontWeight = '400';
      }
      if (style.color) {
        span.dataset.richColor = style.color;
        span.style.color = style.color;
      }
      if (style.fontSize) {
        span.dataset.richSize = String(style.fontSize);
        span.style.fontSize = `${style.fontSize}px`;
        span.style.lineHeight = '1.45';
      }
      span.appendChild(textNode);
      root.appendChild(span);
    }

    globalIdx = segEnd;
  };

  let i = 0;
  while (i < runs.length) {
    if (runs[i].ch === '\n') {
      const br = document.createElement('br');
      if (typeof restoreStart === 'number' && startNode === null && restoreStart === globalIdx) {
        startNode = root;
        startOffset = root.childNodes.length;
      }
      if (typeof restoreEnd === 'number' && endNode === null && restoreEnd === globalIdx) {
        endNode = root;
        endOffset = root.childNodes.length;
      }
      root.appendChild(br);
      globalIdx += 1;
      i += 1;
      continue;
    }

    const first = runs[i];
    let text = first.ch;
    let j = i + 1;
    while (j < runs.length && runs[j].ch !== '\n' && sameRunStyle(first, runs[j])) {
      text += runs[j].ch;
      j += 1;
    }
    appendTextSegment(text, {
      ...(first.bold ? { bold: first.bold } : {}),
      ...(first.color ? { color: first.color } : {}),
      ...(first.fontSize ? { fontSize: first.fontSize } : {}),
    });
    i = j;
  }

  // If content ends with newline, browsers require a trailing sentinel <br> to show the empty last line
  if (runs.length > 0 && runs[runs.length - 1]?.ch === '\n') {
    const sentinel = document.createElement('br');
    sentinel.dataset.richSentinel = 'true';
    root.appendChild(sentinel);
  }

  if (typeof restoreStart === 'number' && typeof restoreEnd === 'number') {
    try {
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        if (startNode && endNode) {
          range.setStart(startNode, startOffset);
          range.setEnd(endNode, endOffset);
        } else {
          range.selectNodeContents(root);
          range.collapse(false);
        }
        sel.removeAllRanges();
        sel.addRange(range);
      }
    } catch {
      // ignore selection restore errors
    }
  }
}

interface TextStyleToolbarProps {
  styleConfig: TextStyleConfig;
  onChangeStyle: (next: TextStyleConfig) => void;
  onSelectionAction?: (action: ToolbarStyleAction) => boolean;
  activeSelectionStyle?: TextStyleConfig | null;
  selectionMetrics?: SelectionStyleMetrics | null;
  defaultFontSizePx?: number;
  defaultBold?: boolean;
  compact?: boolean;
}

export const TextStyleToolbar: React.FC<TextStyleToolbarProps> = ({
  styleConfig,
  onChangeStyle,
  onSelectionAction,
  activeSelectionStyle,
  selectionMetrics,
  defaultFontSizePx = 14,
  defaultBold = false,
  compact = false,
}) => {
  const [showColors, setShowColors] = useState(false);

  const effectiveBold: BoldMode =
    activeSelectionStyle?.bold ?? styleConfig.bold ?? (defaultBold ? 'bold' : null);
  const isMixedSize = Boolean(selectionMetrics?.hasSelection && selectionMetrics.isMixedFontSize);
  const currentSize =
    selectionMetrics && !selectionMetrics.isMixedFontSize
      ? selectionMetrics.minFontSizePx
      : activeSelectionStyle?.fontSize ?? styleConfig.fontSize ?? defaultFontSizePx;
  const currentColor = activeSelectionStyle?.color ?? styleConfig.color ?? '#ffffff';

  const sizeOptions = Array.from(
    new Set(isMixedSize ? FONT_SIZE_PRESETS : [...FONT_SIZE_PRESETS, currentSize])
  ).sort((a, b) => a - b);

  const handleAction = (action: ToolbarStyleAction) => {
    if (onSelectionAction && onSelectionAction(action)) {
      return;
    }

    switch (action.type) {
      case 'bold': {
        const nextBold: BoldMode = styleConfig.bold === 'bold' ? null : 'bold';
        onChangeStyle({ ...styleConfig, bold: nextBold });
        break;
      }
      case 'unbold': {
        const nextBold: BoldMode = styleConfig.bold === 'normal' ? null : 'normal';
        onChangeStyle({ ...styleConfig, bold: nextBold });
        break;
      }
      case 'color': {
        const valid = sanitizeHexColor(action.hex);
        if (valid) {
          onChangeStyle({ ...styleConfig, color: valid });
        }
        break;
      }
      case 'clearColor': {
        const { color: _removed, ...rest } = styleConfig;
        onChangeStyle(rest);
        break;
      }
      case 'sizeDelta': {
        const nextSize =
          clampFontSize((styleConfig.fontSize ?? defaultFontSizePx) + action.delta) ??
          defaultFontSizePx;
        onChangeStyle({ ...styleConfig, fontSize: nextSize });
        break;
      }
      case 'setSize': {
        const nextSize = clampFontSize(action.size) ?? defaultFontSizePx;
        onChangeStyle({ ...styleConfig, fontSize: nextSize });
        break;
      }
      case 'align': {
        if (styleConfig.align === action.align) {
          const { align: _removed, ...rest } = styleConfig;
          onChangeStyle(rest);
        } else {
          onChangeStyle({ ...styleConfig, align: action.align });
        }
        break;
      }
      case 'resetAll': {
        onChangeStyle({});
        break;
      }
    }
  };

  const hasAnyStyle = Boolean(
    styleConfig.bold ||
      styleConfig.color ||
      styleConfig.fontSize ||
      styleConfig.align ||
      activeSelectionStyle?.bold ||
      activeSelectionStyle?.color ||
      activeSelectionStyle?.fontSize
  );

  return (
    <div
      className={`rounded-xl bg-[#121224] border border-white/15 ${
        compact ? 'p-1.5' : 'p-2'
      } space-y-1.5`}
    >
      <div className="flex items-center flex-wrap gap-1.5">
        {/* Bold */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => handleAction({ type: 'bold' })}
          title="বোল্ড (Bold)"
          className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer flex items-center gap-1 ${
            effectiveBold === 'bold'
              ? 'bg-[#00d2ff] text-[#0b0b18] border-[#00d2ff]'
              : 'bg-white/5 hover:bg-white/15 text-zinc-200 border-white/10'
          }`}
        >
          <i className="fa-solid fa-bold text-[10px]"></i>
          <span>বোল্ড</span>
        </button>

        {/* Unbold */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => handleAction({ type: 'unbold' })}
          title="আনবোল্ড / স্বাভাবিক ওজন (Unbold)"
          className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1 ${
            effectiveBold === 'normal'
              ? 'bg-emerald-400 text-[#062118] border-emerald-400 font-bold'
              : 'bg-white/5 hover:bg-white/15 text-zinc-200 border-white/10'
          }`}
        >
          <span className="line-through font-bold text-[10px]">B</span>
          <span>আনবোল্ড</span>
        </button>

        {/* Color Toggle & Native Picker */}
        <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg px-1.5 py-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShowColors((prev) => !prev)}
            title="টেক্সট রঙ বাছাই করুন"
            className="flex items-center gap-1 text-[11px] font-semibold text-zinc-200 hover:text-white cursor-pointer py-0.5"
          >
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
              style={{ backgroundColor: currentColor }}
            ></span>
            <span>রঙ</span>
          </button>
          <input
            type="color"
            value={currentColor.length === 7 ? currentColor : '#ffffff'}
            onChange={(e) => handleAction({ type: 'color', hex: e.target.value })}
            title="কাস্টম রঙ বেছে নিন"
            aria-label="কাস্টম রঙ"
            className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
          />
          {(styleConfig.color || activeSelectionStyle?.color) && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleAction({ type: 'clearColor' })}
              title="রঙ রিসেট"
              className="text-[10px] text-zinc-400 hover:text-red-300 px-1 cursor-pointer"
            >
              &times;
            </button>
          )}
        </div>

        {/* Font Size - / Direct Size Dropdown / + */}
        <div className="flex items-center bg-white/5 border border-white/10 rounded-lg overflow-hidden">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAction({ type: 'sizeDelta', delta: -1 })}
            title="টেক্সট ছোট করুন"
            className="px-2 py-1 text-[11px] font-bold text-zinc-200 hover:bg-white/15 cursor-pointer"
          >
            A-
          </button>
          <select
            aria-label="ফন্ট সাইজ নির্বাচন করুন"
            title="সিলেক্টকৃত বা বর্তমান টেক্সটের ফন্ট সাইজ"
            value={isMixedSize ? '' : String(currentSize)}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed) && parsed > 0) {
                handleAction({ type: 'setSize', size: parsed });
              }
            }}
            className={`bg-[#121224] text-[11px] font-mono font-bold tabular-nums px-1.5 py-1 border-x border-white/10 outline-none cursor-pointer hover:bg-white/10 ${
              isMixedSize ? 'text-amber-300' : 'text-cyan-300'
            }`}
          >
            {isMixedSize && selectionMetrics && (
              <option value="" disabled className="bg-[#121224] text-amber-300">
                {selectionMetrics.minFontSizePx}–{selectionMetrics.maxFontSizePx}px
              </option>
            )}
            {sizeOptions.map((sz) => (
              <option key={sz} value={String(sz)} className="bg-[#121224] text-zinc-100">
                {sz}px
              </option>
            ))}
          </select>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAction({ type: 'sizeDelta', delta: 1 })}
            title="টেক্সট বড় করুন"
            className="px-2 py-1 text-[11px] font-bold text-zinc-200 hover:bg-white/15 cursor-pointer"
          >
            A+
          </button>
        </div>

        {/* Text Alignment (Left / Center / Right / Justify) */}
        <div className="flex items-center bg-white/5 border border-white/10 rounded-lg overflow-hidden">
          {(
            [
              { align: 'left', icon: 'fa-align-left', title: 'বাম দিক (Align Left)' },
              { align: 'center', icon: 'fa-align-center', title: 'মাঝে (Align Center)' },
              { align: 'right', icon: 'fa-align-right', title: 'ডান দিক (Align Right)' },
              { align: 'justify', icon: 'fa-align-justify', title: 'দুই পাশে সমান (Justify)' },
            ] as const
          ).map((item) => {
            const isActive = (styleConfig.align || 'left') === item.align && Boolean(styleConfig.align);
            return (
              <button
                key={item.align}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleAction({ type: 'align', align: item.align })}
                title={item.title}
                className={`px-2 py-1 text-[11px] cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#00d2ff] text-[#0b0b18]'
                    : 'text-zinc-200 hover:bg-white/15'
                }`}
              >
                <i className={`fa-solid ${item.icon}`}></i>
              </button>
            );
          })}
        </div>

        {hasAnyStyle && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAction({ type: 'resetAll' })}
            title="সব স্টাইল রিসেট করুন"
            className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-red-500/15 hover:bg-red-500/30 text-red-300 border border-red-500/25 cursor-pointer"
          >
            স্টাইল রিসেট
          </button>
        )}
      </div>

      {/* Live Selected Text Font Size Readout */}
      <div
        className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] border ${
          selectionMetrics?.hasSelection
            ? 'bg-[#00d2ff]/10 border-[#00d2ff]/35 text-cyan-100'
            : 'bg-white/[0.03] border-white/10 text-zinc-300'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <i
            className={`fa-solid fa-text-height text-[10px] shrink-0 ${
              selectionMetrics?.hasSelection ? 'text-[#00d2ff]' : 'text-zinc-400'
            }`}
          ></i>
          {selectionMetrics?.hasSelection ? (
            <span className="truncate">
              সিলেক্টকৃত টেক্সটের ফন্ট সাইজ:{' '}
              <strong className="font-mono text-[#00d2ff] tabular-nums">
                {selectionMetrics.isMixedFontSize
                  ? `${selectionMetrics.minFontSizePx}px – ${selectionMetrics.maxFontSizePx}px`
                  : `${selectionMetrics.minFontSizePx}px`}
              </strong>
              <span className="text-zinc-300/90 ml-1">
                ({selectionMetrics.isMixedFontSize ? 'মিশ্র সাইজ · ' : ''}
                {selectionMetrics.selectedCharCount} অক্ষর)
              </span>
            </span>
          ) : selectionMetrics ? (
            <span className="truncate">
              কার্সার পজিশনের ফন্ট সাইজ:{' '}
              <strong className="font-mono text-cyan-300 tabular-nums">
                {selectionMetrics.minFontSizePx}px
              </strong>
              <span className="text-zinc-400 ml-1">(লেখা সিলেক্ট করলে তার সাইজ এখানে দেখাবে)</span>
            </span>
          ) : (
            <span className="truncate">
              বর্তমান ফন্ট সাইজ:{' '}
              <strong className="font-mono text-cyan-300 tabular-nums">{currentSize}px</strong>
            </span>
          )}
        </div>
      </div>

      {/* Expandable Swatches Palette */}
      {showColors && (
        <div className="flex items-center flex-wrap gap-1.5 pt-1 border-t border-white/10">
          {PRESET_TEXT_COLORS.map((swatch) => (
            <button
              key={swatch.hex}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleAction({ type: 'color', hex: swatch.hex })}
              title={swatch.label}
              className={`w-5 h-5 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                currentColor.toLowerCase() === swatch.hex.toLowerCase()
                  ? 'border-white ring-2 ring-[#00d2ff]'
                  : 'border-white/30'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export interface WordEditableHandle {
  applyToolbarAction: (action: ToolbarStyleAction) => boolean;
}

interface WordEditableSurfaceProps {
  value: string;
  onChangeValue: (val: string) => void;
  styleConfig: TextStyleConfig;
  onChangeStyle: (next: TextStyleConfig) => void;
  onSelectionStyleChange?: (selStyle: TextStyleConfig | null) => void;
  onSelectionMetricsChange?: (metrics: SelectionStyleMetrics | null) => void;
  onFocusSurface?: () => void;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  defaultFontSizePx?: number;
  defaultBold?: boolean;
  className?: string;
}

export const WordEditableSurface = React.forwardRef<WordEditableHandle, WordEditableSurfaceProps>(
  (
    {
      value,
      onChangeValue,
      styleConfig,
      onChangeStyle,
      onSelectionStyleChange,
      onSelectionMetricsChange,
      onFocusSurface,
      multiline = false,
      rows = 3,
      placeholder,
      defaultFontSizePx = 14,
      defaultBold = false,
      className = '',
    },
    ref
  ) => {
    const editorRef = useRef<HTMLDivElement | null>(null);
    const lastValueRef = useRef<string | null>(null);
    const savedRangeOffsetsRef = useRef<{ start: number; end: number; hasSelection: boolean }>({
      start: 0,
      end: 0,
      hasSelection: false,
    });
    const [isEmpty, setIsEmpty] = useState(!value);

    // Populate WYSIWYG DOM cleanly when value changes from outside (initial open or external reset)
    useEffect(() => {
      const el = editorRef.current;
      if (!el) return;
      setIsEmpty(!value);
      if (lastValueRef.current === value) return;
      const runs = tokensToRuns(value);
      renderRunsToDom(el, runs);
      lastValueRef.current = value;
    }, [value]);

    const updateSelectionState = () => {
      const el = editorRef.current;
      if (!el) return;
      const { runs, selStart, selEnd, hasSelectionInRoot } = extractRunsAndSelection(el);
      const baseFieldSize = styleConfig.fontSize ?? defaultFontSizePx;

      if (hasSelectionInRoot) {
        savedRangeOffsetsRef.current = {
          start: selStart,
          end: selEnd,
          hasSelection: true,
        };
      } else {
        return;
      }

      if (selEnd > selStart) {
        const slice = runs.slice(selStart, selEnd);
        const nonNewlineRuns = slice.filter((r) => r.ch !== '\n');
        const targetRuns = nonNewlineRuns.length > 0 ? nonNewlineRuns : slice;
        const first = targetRuns[0];
        const allSameBold = first && targetRuns.every((r) => r.bold === first.bold);
        const allSameColor = first && targetRuns.every((r) => r.color === first.color);
        const sizes = targetRuns.map((r) => r.fontSize ?? baseFieldSize);
        const minSize = Math.min(...sizes);
        const maxSize = Math.max(...sizes);
        const isMixed = minSize !== maxSize;

        const selStyle: TextStyleConfig = {
          ...(allSameBold && first.bold ? { bold: first.bold } : {}),
          ...(allSameColor && first.color ? { color: first.color } : {}),
          ...(!isMixed ? { fontSize: minSize } : {}),
        };

        onSelectionStyleChange?.(selStyle);
        onSelectionMetricsChange?.({
          hasSelection: true,
          selectedCharCount: targetRuns.length,
          minFontSizePx: minSize,
          maxFontSizePx: maxSize,
          isMixedFontSize: isMixed,
          style: selStyle,
        });
      } else {
        const caretIdx = selStart > 0 ? selStart - 1 : 0;
        const caretRun = runs[caretIdx];
        const caretSize = caretRun?.fontSize ?? baseFieldSize;
        const caretStyle: TextStyleConfig = {
          ...(caretRun?.bold ? { bold: caretRun.bold } : {}),
          ...(caretRun?.color ? { color: caretRun.color } : {}),
          fontSize: caretSize,
        };
        onSelectionStyleChange?.(null);
        onSelectionMetricsChange?.({
          hasSelection: false,
          selectedCharCount: 0,
          minFontSizePx: caretSize,
          maxFontSizePx: caretSize,
          isMixedFontSize: false,
          style: caretStyle,
        });
      }
    };

    const updateSelectionStateRef = useRef(updateSelectionState);
    updateSelectionStateRef.current = updateSelectionState;

    // Listen to global selectionchange so mouse drags, double clicks, Ctrl+A, and mobile touch handles update immediately
    useEffect(() => {
      const onDocSelectionChange = () => {
        const el = editorRef.current;
        if (!el) return;
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (el.contains(range.commonAncestorContainer)) {
          updateSelectionStateRef.current();
        }
      };
      document.addEventListener('selectionchange', onDocSelectionChange);
      return () => {
        document.removeEventListener('selectionchange', onDocSelectionChange);
      };
    }, []);

    // Keep live metrics synced if base field font size changes while caret/selection is inside this editor
    useEffect(() => {
      const el = editorRef.current;
      if (!el) return;
      const sel = window.getSelection();
      const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
      if (range && el.contains(range.commonAncestorContainer)) {
        updateSelectionStateRef.current();
      }
    }, [styleConfig.fontSize, defaultFontSizePx]);

    const emitFromDom = () => {
      const el = editorRef.current;
      if (!el) return;
      const { runs } = extractRunsAndSelection(el);
      const serialized = runsToTokens(runs);
      lastValueRef.current = serialized;
      setIsEmpty(runs.length === 0);
      onChangeValue(serialized);
    };

    useImperativeHandle(
      ref,
      () => ({
        applyToolbarAction(action: ToolbarStyleAction): boolean {
          const el = editorRef.current;
          if (!el) return false;
          const live = extractRunsAndSelection(el);
          const start = live.hasSelectionInRoot ? live.selStart : savedRangeOffsetsRef.current.start;
          const end = live.hasSelectionInRoot ? live.selEnd : savedRangeOffsetsRef.current.end;

          // If resetting everything without an active selection, reset both block style and all inline runs
          if (action.type === 'resetAll' && end <= start) {
            const stripped = live.runs.map((r) => ({ ch: r.ch }));
            const nextVal = runsToTokens(stripped);
            lastValueRef.current = nextVal;
            renderRunsToDom(el, stripped);
            onChangeValue(nextVal);
            onChangeStyle({});
            onSelectionStyleChange?.(null);
            onSelectionMetricsChange?.({
              hasSelection: false,
              selectedCharCount: 0,
              minFontSizePx: defaultFontSizePx,
              maxFontSizePx: defaultFontSizePx,
              isMixedFontSize: false,
              style: { fontSize: defaultFontSizePx },
            });
            return true;
          }

          if (action.type === 'align') {
            return false; // Alignment always applies to the whole field block
          }

          if (end <= start) {
            return false; // No selected text -> let parent toolbar update whole block style cleanly
          }

          const runs = live.runs.map((r) => ({ ...r }));
          const slice = runs.slice(start, end);
          const effectiveBaseBold = styleConfig.bold ?? (defaultBold ? 'bold' : null);

          for (let k = start; k < end; k += 1) {
            const r = runs[k];
            switch (action.type) {
              case 'bold': {
                const allBold = slice.every((x) => (x.bold ?? effectiveBaseBold) === 'bold');
                if (allBold) {
                  r.bold = styleConfig.bold === 'bold' || defaultBold ? 'normal' : undefined;
                } else {
                  r.bold = 'bold';
                }
                break;
              }
              case 'unbold': {
                const allNormal = slice.every((x) => (x.bold ?? effectiveBaseBold) === 'normal');
                r.bold = allNormal ? undefined : 'normal';
                break;
              }
              case 'color': {
                const valid = sanitizeHexColor(action.hex);
                if (valid) r.color = valid;
                break;
              }
              case 'clearColor': {
                delete r.color;
                break;
              }
              case 'sizeDelta': {
                const baseSz = r.fontSize ?? styleConfig.fontSize ?? defaultFontSizePx;
                const nextSz = clampFontSize(baseSz + action.delta) ?? defaultFontSizePx;
                r.fontSize = nextSz;
                break;
              }
              case 'setSize': {
                const nextSz = clampFontSize(action.size) ?? defaultFontSizePx;
                r.fontSize = nextSz;
                break;
              }
              case 'resetAll': {
                delete r.bold;
                delete r.color;
                delete r.fontSize;
                break;
              }
            }
          }

          const nextVal = runsToTokens(runs);
          lastValueRef.current = nextVal;
          if (document.activeElement !== el) {
            el.focus({ preventScroll: true });
          }
          renderRunsToDom(el, runs, start, end);
          savedRangeOffsetsRef.current = { start, end, hasSelection: true };
          onChangeValue(nextVal);
          updateSelectionState();
          return true;
        },
      }),
      [
        styleConfig,
        defaultBold,
        defaultFontSizePx,
        onChangeValue,
        onChangeStyle,
        onSelectionStyleChange,
        onSelectionMetricsChange,
      ]
    );

    const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const plainRaw = e.clipboardData.getData('text/plain') || '';
      const plain = multiline ? plainRaw.replace(/\r\n?/g, '\n') : plainRaw.replace(/[\r\n]+/g, ' ');
      if (!plain) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const node = document.createTextNode(plain);
      range.insertNode(node);
      range.setStartAfter(node);
      range.setEndAfter(node);
      sel.removeAllRanges();
      sel.addRange(range);
      emitFromDom();
      updateSelectionState();
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!multiline) return;
        const el = editorRef.current;
        if (!el) return;
        const live = extractRunsAndSelection(el);
        const start = live.hasSelectionInRoot ? live.selStart : live.runs.length;
        const end = live.hasSelectionInRoot ? live.selEnd : live.runs.length;
        const caretStyleSrc = start > 0 ? live.runs[start - 1] : live.runs[start];
        const newlineRun: CharRun = {
          ch: '\n',
          ...(caretStyleSrc?.bold ? { bold: caretStyleSrc.bold } : {}),
          ...(caretStyleSrc?.color ? { color: caretStyleSrc.color } : {}),
          ...(caretStyleSrc?.fontSize ? { fontSize: caretStyleSrc.fontSize } : {}),
        };
        const nextRuns = [
          ...live.runs.slice(0, start),
          newlineRun,
          ...live.runs.slice(end),
        ];
        const nextVal = runsToTokens(nextRuns);
        lastValueRef.current = nextVal;
        setIsEmpty(nextRuns.length === 0);
        renderRunsToDom(el, nextRuns, start + 1, start + 1);
        savedRangeOffsetsRef.current = { start: start + 1, end: start + 1, hasSelection: true };
        onChangeValue(nextVal);
        updateSelectionState();
      }
    };

    const baseCssStyle: React.CSSProperties = {
      minHeight: multiline ? `${Math.max(rows, 2) * 24 + 16}px` : '40px',
      fontWeight:
        styleConfig.bold === 'bold'
          ? 700
          : styleConfig.bold === 'normal'
            ? 400
            : defaultBold
              ? 700
              : undefined,
      color: styleConfig.color || '#f4f4f5',
      fontSize: styleConfig.fontSize ? `${styleConfig.fontSize}px` : `${defaultFontSizePx}px`,
      textAlign: styleConfig.align || 'left',
      lineHeight: 1.55,
      whiteSpace: multiline ? 'pre-wrap' : 'nowrap',
      overflowX: multiline ? 'hidden' : 'auto',
      overflowY: multiline ? 'auto' : 'hidden',
    };

    return (
      <div className="relative">
        {isEmpty && placeholder && (
          <div className="pointer-events-none absolute left-3 top-2.5 text-xs text-zinc-500 select-none">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline={multiline}
          onInput={() => {
            emitFromDom();
            updateSelectionState();
          }}
          onKeyDown={handleKeyDown}
          onKeyUp={updateSelectionState}
          onMouseUp={updateSelectionState}
          onFocus={() => {
            onFocusSurface?.();
            updateSelectionState();
          }}
          onPaste={handlePaste}
          style={baseCssStyle}
          className={`form-control w-full outline-none focus:ring-2 focus:ring-[#00d2ff]/50 break-words ${className}`}
        />
      </div>
    );
  }
);

WordEditableSurface.displayName = 'WordEditableSurface';

interface RichTextEditorFieldProps {
  label: string;
  value: string;
  onChangeValue: (val: string) => void;
  styleConfig: TextStyleConfig;
  onChangeStyle: (next: TextStyleConfig) => void;
  onSelectionStyleChangeExternal?: (selStyle: TextStyleConfig | null) => void;
  onSelectionMetricsChangeExternal?: (metrics: SelectionStyleMetrics | null) => void;
  onFocusField?: () => void;
  hideToolbar?: boolean;
  isActiveField?: boolean;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  defaultFontSizePx?: number;
  defaultBold?: boolean;
}

export const RichTextEditorField = React.forwardRef<WordEditableHandle, RichTextEditorFieldProps>(
  (
    {
      label,
      value,
      onChangeValue,
      styleConfig,
      onChangeStyle,
      onSelectionStyleChangeExternal,
      onSelectionMetricsChangeExternal,
      onFocusField,
      hideToolbar = false,
      isActiveField = false,
      multiline = false,
      rows = 3,
      placeholder,
      defaultFontSizePx = 14,
      defaultBold = false,
    },
    ref
  ) => {
    const innerSurfaceRef = useRef<WordEditableHandle | null>(null);
    const [selectionStyle, setSelectionStyle] = useState<TextStyleConfig | null>(null);
    const [selectionMetrics, setSelectionMetrics] = useState<SelectionStyleMetrics | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        applyToolbarAction(action: ToolbarStyleAction) {
          return innerSurfaceRef.current?.applyToolbarAction(action) ?? false;
        },
      }),
      []
    );

    const handleSelStyle = (selStyle: TextStyleConfig | null) => {
      setSelectionStyle(selStyle);
      onSelectionStyleChangeExternal?.(selStyle);
    };

    const handleSelMetrics = (metrics: SelectionStyleMetrics | null) => {
      setSelectionMetrics(metrics);
      onSelectionMetricsChangeExternal?.(metrics);
    };

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
            <span>{label}</span>
            {isActiveField && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00d2ff]/20 text-[#00d2ff] font-semibold">
                সক্রিয়
              </span>
            )}
          </label>
          {!hideToolbar && (
            <span className="text-[10px] text-zinc-400">
              লেখা সিলেক্ট করে Word-এর মতো সরাসরি ফরম্যাট করুন
            </span>
          )}
        </div>

        {!hideToolbar && (
          <TextStyleToolbar
            styleConfig={styleConfig}
            onChangeStyle={onChangeStyle}
            activeSelectionStyle={selectionStyle}
            selectionMetrics={selectionMetrics}
            onSelectionAction={(action) =>
              innerSurfaceRef.current?.applyToolbarAction(action) ?? false
            }
            defaultFontSizePx={defaultFontSizePx}
            defaultBold={defaultBold}
            compact
          />
        )}

        <WordEditableSurface
          ref={innerSurfaceRef}
          value={value}
          onChangeValue={onChangeValue}
          styleConfig={styleConfig}
          onChangeStyle={onChangeStyle}
          onSelectionStyleChange={handleSelStyle}
          onSelectionMetricsChange={handleSelMetrics}
          onFocusSurface={onFocusField}
          multiline={multiline}
          rows={rows}
          placeholder={placeholder}
          defaultFontSizePx={defaultFontSizePx}
          defaultBold={defaultBold}
          className={isActiveField ? 'border-[#00d2ff]/60' : ''}
        />
      </div>
    );
  }
);

RichTextEditorField.displayName = 'RichTextEditorField';
