import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface SiteTextRule {
  id: string;
  original: string;
  replacement: string;
  updatedAt?: string;
}

interface SiteTextManagerProps {
  scopeRef: React.RefObject<HTMLElement | null>;
  rules: SiteTextRule[];
  isAdmin: boolean;
  isEditMode: boolean;
  onSetEditMode: (active: boolean) => void;
  isModalOpen: boolean;
  onCloseModal: () => void;
  onSaveRules: (nextRules: SiteTextRule[]) => Promise<void> | void;
  showToast: (msg: string) => void;
}

const SKIP_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE']);

function shouldSkipNode(node: Node): boolean {
  let el: HTMLElement | null = node.parentElement;
  while (el) {
    if (el.hasAttribute('data-site-editor-ui') || SKIP_TAGS.has(el.tagName)) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

function collectTextNodes(root: HTMLElement): Text[] {
  const result: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.TEXT_NODE && !shouldSkipNode(current)) {
      const val = current.nodeValue || '';
      if (val.trim().length > 0) {
        result.push(current as Text);
      }
    }
    current = walker.nextNode();
  }
  return result;
}

function preserveWhitespaceReplace(rawValue: string, nextTrimmed: string): string {
  const leadingMatch = rawValue.match(/^\s*/);
  const trailingMatch = rawValue.match(/\s*$/);
  const leading = leadingMatch ? leadingMatch[0] : '';
  const trailing = trailingMatch ? trailingMatch[0] : '';
  return `${leading}${nextTrimmed}${trailing}`;
}

export const SiteTextManager: React.FC<SiteTextManagerProps> = ({
  scopeRef,
  rules,
  isAdmin,
  isEditMode,
  onSetEditMode,
  isModalOpen,
  onCloseModal,
  onSaveRules,
  showToast,
}) => {
  const originalTextMapRef = useRef<WeakMap<Text, string>>(new WeakMap());
  const isApplyingRef = useRef(false);

  // Inline click-to-edit modal state
  const [inlineOriginal, setInlineOriginal] = useState<string | null>(null);
  const [inlineReplacement, setInlineReplacement] = useState('');

  // Manager modal states
  const [manualOriginal, setManualOriginal] = useState('');
  const [manualReplacement, setManualReplacement] = useState('');
  const [scannedTexts, setScannedTexts] = useState<string[]>([]);
  const [modalSearch, setModalSearch] = useState('');
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const rulesMap = useMemo(() => {
    const map = new Map<string, SiteTextRule>();
    rules.forEach((r) => {
      const orig = r.original.trim();
      if (orig) {
        map.set(orig, r);
      }
    });
    return map;
  }, [rules]);

  const reverseReplacementSet = useMemo(() => {
    const set = new Set<string>();
    rules.forEach((r) => {
      if (r.replacement.trim()) set.add(r.replacement.trim());
    });
    return set;
  }, [rules]);

  // Apply text overrides cleanly to text nodes without touching innerHTML
  useEffect(() => {
    const root = scopeRef.current;
    if (!root) return;

    const applyOverrides = () => {
      if (isApplyingRef.current) return;
      isApplyingRef.current = true;
      try {
        const nodes = collectTextNodes(root);
        for (const node of nodes) {
          const raw = node.nodeValue || '';
          const trimmed = raw.trim();
          if (!trimmed) continue;

          let knownOriginal = originalTextMapRef.current.get(node);
          if (knownOriginal === undefined) {
            knownOriginal = trimmed;
            originalTextMapRef.current.set(node, knownOriginal);
          } else {
            const activeRule = rulesMap.get(knownOriginal);
            const expectedText = activeRule ? activeRule.replacement.trim() : knownOriginal;
            if (trimmed !== expectedText && trimmed !== knownOriginal && !reverseReplacementSet.has(trimmed)) {
              // React updated this node dynamically
              knownOriginal = trimmed;
              originalTextMapRef.current.set(node, knownOriginal);
            }
          }

          const rule = rulesMap.get(knownOriginal);
          const targetTrimmed = rule ? rule.replacement.trim() : knownOriginal;
          if (trimmed !== targetTrimmed) {
            node.nodeValue = preserveWhitespaceReplace(raw, targetTrimmed);
          }
        }
      } finally {
        isApplyingRef.current = false;
      }
    };

    applyOverrides();

    const observer = new MutationObserver(() => {
      if (!isApplyingRef.current) {
        applyOverrides();
      }
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
    };
  }, [scopeRef, rulesMap, reverseReplacementSet]);

  // Capture clicks when Live Edit Mode is enabled by Admin
  useEffect(() => {
    const root = scopeRef.current;
    if (!root || !isAdmin || !isEditMode) return;

    const handleCaptureClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-site-editor-ui]') || target.closest('#headerMenuContainer')) return;
      if (SKIP_TAGS.has(target.tagName)) return;

      e.preventDefault();
      e.stopPropagation();

      // Collect direct text nodes inside clicked element first, or fallback to first non-empty descendant text node
      const nodes = collectTextNodes(target);
      if (nodes.length === 0) {
        showToast('এই অংশে সম্পাদনাযোগ্য টেক্সট পাওয়া যায়নি। অন্য লেখার ওপর ক্লিক করুন।');
        return;
      }

      // Prefer a direct child text node if available, else join distinct short texts or pick first leaf
      const directNode = Array.from(target.childNodes).find(
        (n): n is Text => n.nodeType === Node.TEXT_NODE && Boolean(n.nodeValue?.trim())
      );
      const pickedNode = directNode || nodes[0];
      const knownOriginal = originalTextMapRef.current.get(pickedNode) || (pickedNode.nodeValue || '').trim();
      const existingRule = rulesMap.get(knownOriginal);

      setInlineOriginal(knownOriginal);
      setInlineReplacement(existingRule ? existingRule.replacement : (pickedNode.nodeValue || '').trim());
    };

    root.addEventListener('click', handleCaptureClick, true);
    return () => {
      root.removeEventListener('click', handleCaptureClick, true);
    };
  }, [scopeRef, isAdmin, isEditMode, rulesMap, showToast]);

  const scanCurrentPageTexts = () => {
    const root = scopeRef.current;
    if (!root) return;
    const nodes = collectTextNodes(root);
    const seen = new Set<string>();
    const list: string[] = [];
    for (const node of nodes) {
      const orig = originalTextMapRef.current.get(node) || (node.nodeValue || '').trim();
      if (!orig || orig.length > 500 || seen.has(orig)) continue;
      seen.add(orig);
      list.push(orig);
    }
    setScannedTexts(list);
  };

  useEffect(() => {
    if (isModalOpen) {
      scanCurrentPageTexts();
    }
  }, [isModalOpen]);

  const upsertRule = async (originalText: string, replacementText: string) => {
    const orig = originalText.trim();
    const repl = replacementText;
    if (!orig) return;
    setIsSaving(true);
    try {
      const existing = rules.find((r) => r.original.trim() === orig);
      let next: SiteTextRule[];
      if (repl.trim() === orig || repl.trim() === '') {
        next = rules.filter((r) => r.original.trim() !== orig);
      } else if (existing) {
        next = rules.map((r) =>
          r.id === existing.id
            ? { ...r, replacement: repl, updatedAt: new Date().toLocaleDateString('bn-BD') }
            : r
        );
      } else {
        const newRule: SiteTextRule = {
          id: `txt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          original: orig,
          replacement: repl,
          updatedAt: new Date().toLocaleDateString('bn-BD'),
        };
        next = [newRule, ...rules];
      }
      await onSaveRules(next);
      showToast('ওয়েবসাইটের টেক্সট সফলভাবে আপডেট হয়েছে!');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    setIsSaving(true);
    try {
      const next = rules.filter((r) => r.id !== ruleId);
      await onSaveRules(next);
      showToast('টেক্সটটি পূর্বের অবস্থায় ফিরিয়ে নেওয়া হয়েছে।');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredScanned = useMemo(() => {
    const q = modalSearch.trim().toLowerCase();
    if (!q) return scannedTexts;
    return scannedTexts.filter((t) => {
      const mapped = rulesMap.get(t)?.replacement || '';
      return t.toLowerCase().includes(q) || mapped.toLowerCase().includes(q);
    });
  }, [scannedTexts, modalSearch, rulesMap]);

  if (!isAdmin) return null;

  return (
    <>
      {/* Live Click-to-Edit Top Control Bar */}
      {isEditMode && (
        <div
          data-site-editor-ui="true"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9995] w-[94%] max-w-xl bg-[#121224]/95 border-2 border-amber-400/80 rounded-2xl px-3.5 py-2.5 shadow-2xl backdrop-blur-md flex items-center justify-between gap-2 flex-wrap"
        >
          <div className="flex items-center gap-2 text-xs text-amber-200 font-bold">
            <i className="fa-solid fa-pen-to-square text-amber-400 animate-pulse"></i>
            <span>টেক্সট এডিট মোড চালু — যেকোনো লেখায় ক্লিক করুন</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSetEditMode(false)}
              className="bg-emerald-500 hover:bg-emerald-400 text-[#051f17] font-extrabold text-xs px-3 py-1.5 rounded-xl cursor-pointer transition-colors"
            >
              সম্পন্ন
            </button>
          </div>
        </div>
      )}

      {/* Inline Single-Text Edit Popup */}
      {inlineOriginal !== null && (
        <div data-site-editor-ui="true" className="modal-overlay" style={{ zIndex: 10010 }}>
          <div className="modal-card" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-pen-nib text-amber-400"></i> টেক্সট এডিট করুন
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setInlineOriginal(null)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body space-y-3">
              <div className="bg-[#10101c] border border-white/10 rounded-xl p-2.5 text-xs text-zinc-400">
                <div className="text-[10px] font-bold text-zinc-500 mb-1">মূল টেক্সট:</div>
                <div className="text-zinc-200 break-words">{inlineOriginal}</div>
              </div>
              <div className="form-group">
                <label>নতুন টেক্সট লিখুন:</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={inlineReplacement}
                  onChange={(e) => setInlineReplacement(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
            <div className="modal-footer justify-between">
              <button
                type="button"
                className="btn-cancel"
                disabled={isSaving}
                onClick={async () => {
                  const target = inlineOriginal;
                  setInlineOriginal(null);
                  await upsertRule(target, target);
                }}
              >
                রিসেট করুন
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setInlineOriginal(null)}
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  className="btn-submit"
                  disabled={isSaving}
                  onClick={async () => {
                    const target = inlineOriginal;
                    const nextVal = inlineReplacement;
                    setInlineOriginal(null);
                    await upsertRule(target, nextVal);
                  }}
                >
                  {isSaving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Website Text Editor Modal */}
      {isModalOpen && (
        <div data-site-editor-ui="true" className="modal-overlay" style={{ zIndex: 10005 }}>
          <div className="modal-card" style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-pen-to-square text-amber-400"></i> ওয়েবসাইটের সকল টেক্সট এডিট
              </h3>
              <button type="button" className="modal-close" onClick={onCloseModal}>
                &times;
              </button>
            </div>

            <div className="modal-body space-y-4">
              {/* Toggle Live Click-to-Edit Mode */}
              <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="space-y-0.5 flex-1 min-w-[200px]">
                  <div className="text-xs font-bold text-amber-300">
                    সরাসরি পেজে ক্লিক করে টেক্সট এডিট করুন
                  </div>
                  <div className="text-[11px] text-zinc-300 leading-snug">
                    চালু করে যেকোনো ট্যাবে গিয়ে লেখার ওপর ক্লিক করলেই সাথে সাথে পরিবর্তন করা যাবে।
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSetEditMode(!isEditMode);
                    if (!isEditMode) {
                      onCloseModal();
                      showToast('লাইভ টেক্সট এডিট মোড চালু হয়েছে! যেকোনো লেখায় ক্লিক করুন।');
                    }
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all shrink-0 ${
                    isEditMode
                      ? 'bg-emerald-500 text-[#051f17]'
                      : 'bg-amber-400 hover:bg-amber-300 text-[#1c1002]'
                  }`}
                >
                  {isEditMode ? 'এডিট মোড বন্ধ করুন' : 'লাইভ এডিট চালু করুন'}
                </button>
              </div>

              {/* Manual Add / Edit Form */}
              <div className="bg-[#1b1b2e] border border-white/10 rounded-xl p-3 space-y-2.5">
                <div className="text-xs font-bold text-[#00d2ff]">
                  {editingRuleId ? 'সংরক্ষিত টেক্সট পরিবর্তন করুন' : 'যেকোনো টেক্সট পরিবর্তন করুন'}
                </div>
                <div className="form-group mb-1">
                  <label>বর্তমান / মূল টেক্সট:</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="যে লেখাটি পরিবর্তন করতে চান..."
                    value={manualOriginal}
                    onChange={(e) => setManualOriginal(e.target.value)}
                  />
                </div>
                <div className="form-group mb-1">
                  <label>নতুন টেক্সট:</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="নতুন যা দেখাতে চান তা লিখুন..."
                    value={manualReplacement}
                    onChange={(e) => setManualReplacement(e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 justify-end">
                  {editingRuleId && (
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={() => {
                        setEditingRuleId(null);
                        setManualOriginal('');
                        setManualReplacement('');
                      }}
                    >
                      বাতিল
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-submit"
                    disabled={isSaving || !manualOriginal.trim()}
                    onClick={async () => {
                      await upsertRule(manualOriginal, manualReplacement);
                      setEditingRuleId(null);
                      setManualOriginal('');
                      setManualReplacement('');
                      scanCurrentPageTexts();
                    }}
                  >
                    {isSaving ? 'সংরক্ষণ হচ্ছে...' : 'টেক্সট সংরক্ষণ করুন'}
                  </button>
                </div>
              </div>

              {/* Active Saved Text Rules */}
              {rules.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-emerald-300 flex items-center justify-between">
                    <span>পরিবর্তিত টেক্সট তালিকা ({rules.length}টি)</span>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {rules.map((r) => (
                      <div
                        key={r.id}
                        className="bg-[#18182b] border border-emerald-500/25 rounded-xl p-2 text-xs flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-[10px] text-zinc-400 line-through truncate">
                            {r.original}
                          </div>
                          <div className="text-xs text-white font-semibold break-words">
                            {r.replacement}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            className="btn-icon-action"
                            title="এডিট"
                            onClick={() => {
                              setEditingRuleId(r.id);
                              setManualOriginal(r.original);
                              setManualReplacement(r.replacement);
                            }}
                          >
                            <i className="fa-solid fa-pen text-[#00d2ff]"></i>
                          </button>
                          <button
                            type="button"
                            className="btn-icon-action"
                            title="আগের লেখায় ফিরুন"
                            onClick={() => handleDeleteRule(r.id)}
                          >
                            <i className="fa-solid fa-rotate-left text-red-400"></i>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Scanned Texts from Active Page */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-300">
                    বর্তমান পেজের টেক্সট ({filteredScanned.length}টি)
                  </span>
                  <button
                    type="button"
                    onClick={scanCurrentPageTexts}
                    className="text-[11px] text-[#00d2ff] hover:underline cursor-pointer"
                  >
                    <i className="fa-solid fa-arrows-rotate mr-1"></i>রিফ্রেশ
                  </button>
                </div>
                <input
                  type="text"
                  className="form-control"
                  placeholder="বর্তমান পেজের টেক্সট খুঁজুন..."
                  value={modalSearch}
                  onChange={(e) => setModalSearch(e.target.value)}
                />
                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                  {filteredScanned.map((text, idx) => {
                    const rule = rulesMap.get(text);
                    return (
                      <div
                        key={`${idx}-${text.slice(0, 24)}`}
                        className="bg-[#1b1b2d] hover:bg-[#23233b] border border-white/10 rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-zinc-200 truncate">
                            {rule ? rule.replacement : text}
                          </div>
                          {rule && (
                            <div className="text-[10px] text-amber-300 truncate">
                              মূল: {text}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setInlineOriginal(text);
                            setInlineReplacement(rule ? rule.replacement : text);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#00d2ff]/15 hover:bg-[#00d2ff] text-[#00d2ff] hover:text-[#0d0d17] text-[11px] font-bold shrink-0 cursor-pointer transition-colors"
                        >
                          এডিট
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-cancel" onClick={onCloseModal}>
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
