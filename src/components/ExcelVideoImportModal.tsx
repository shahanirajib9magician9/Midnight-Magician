import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  columnIndexToLabel,
  detectColumns,
  extractVideosFromSheet,
  fetchSpreadsheetFromUrl,
  parseSpreadsheetBuffer,
  type ParsedVideoCandidate,
  type ParsedWorkbook,
} from '../utils/spreadsheetVideoParser';
import { getYoutubeThumbnailUrl } from '../utils/urlHelper';

export interface ExcelVideoImportItem {
  name: string;
  url: string;
  youtubeId: string;
  platform: 'youtube' | 'facebook' | 'drive' | 'direct';
}

interface ExcelVideoImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingFolders: string[];
  initialFolder: string;
  existingVideoKeysByFolder: Map<string, Set<string>>;
  onImport: (payload: {
    folder: string;
    isNewFolder: boolean;
    items: ExcelVideoImportItem[];
  }) => Promise<void>;
}

const PreviewThumb: React.FC<{
  platform: ParsedVideoCandidate['platform'];
  youtubeId: string;
  alt: string;
}> = ({ platform, youtubeId, alt }) => {
  const [stage, setStage] = useState<'mq' | 'hq' | 'error'>('mq');
  const mqUrl = platform === 'youtube' ? getYoutubeThumbnailUrl(youtubeId, 'mqdefault') : '';
  const hqUrl = platform === 'youtube' ? getYoutubeThumbnailUrl(youtubeId, 'hqdefault') : '';

  useEffect(() => {
    setStage('mq');
  }, [mqUrl]);

  if (platform === 'youtube' && mqUrl && stage !== 'error') {
    return (
      <div className="w-24 h-[54px] rounded-lg overflow-hidden shrink-0 border border-white/15 bg-[#0e0e18]">
        <img
          src={stage === 'mq' ? mqUrl : hqUrl}
          alt={alt}
          className="w-full h-full object-cover block"
          loading="lazy"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setStage((prev) => (prev === 'mq' ? 'hq' : 'error'))}
        />
      </div>
    );
  }

  let iconClass = 'fa-brands fa-youtube text-red-400';
  if (platform === 'facebook') iconClass = 'fa-brands fa-facebook text-blue-400';
  else if (platform === 'drive') iconClass = 'fa-brands fa-google-drive text-amber-400';
  else if (platform === 'direct') iconClass = 'fa-solid fa-file-video text-cyan-400';

  return (
    <div className="w-24 h-[54px] rounded-lg shrink-0 border border-white/15 bg-[#0e0e18] flex items-center justify-center">
      <i className={`${iconClass} text-xl`}></i>
    </div>
  );
};

export const ExcelVideoImportModal: React.FC<ExcelVideoImportModalProps> = ({
  isOpen,
  onClose,
  existingFolders,
  initialFolder,
  existingVideoKeysByFolder,
  onImport,
}) => {
  const [folderMode, setFolderMode] = useState<'existing' | 'new'>('existing');
  const [selectedFolder, setSelectedFolder] = useState(initialFolder || existingFolders[0] || 'সাধারণ');
  const [newFolderName, setNewFolderName] = useState('');

  const [sheetUrl, setSheetUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');

  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [nameCol, setNameCol] = useState(0);
  const [urlCol, setUrlCol] = useState(1);
  const [maxCols, setMaxCols] = useState(2);

  const [editedNames, setEditedNames] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFolderMode('existing');
      setSelectedFolder(initialFolder || existingFolders[0] || 'সাধারণ');
      setNewFolderName('');
      setErrorMsg('');
    }
  }, [isOpen, initialFolder, existingFolders]);

  const applySheetDefaults = (wb: ParsedWorkbook, sheetIndex: number) => {
    const sheet = wb.sheets[sheetIndex];
    if (!sheet) return;
    const detected = detectColumns(sheet);
    setActiveSheetIdx(sheetIndex);
    setNameCol(detected.nameCol);
    setUrlCol(detected.urlCol);
    setMaxCols(detected.maxCols);
    const extracted = extractVideosFromSheet(sheet, detected.nameCol, detected.urlCol);
    setEditedNames({});
    setSelectedIds(new Set(extracted.map((item) => item.id)));
    if (extracted.length === 0) {
      setErrorMsg(
        'এই শিটে কোনো বৈধ YouTube / ভিডিও লিংক পাওয়া যায়নি। কলাম ঠিক করে নিন অথবা ফাইলের কলামগুলো যাচাই করুন।'
      );
    } else {
      setErrorMsg('');
    }
  };

  const candidates = useMemo<ParsedVideoCandidate[]>(() => {
    if (!workbook || !workbook.sheets[activeSheetIdx]) return [];
    return extractVideosFromSheet(workbook.sheets[activeSheetIdx], nameCol, urlCol);
  }, [workbook, activeSheetIdx, nameCol, urlCol]);

  // Re-select newly extracted items when columns change manually
  const handleColumnChange = (nextNameCol: number, nextUrlCol: number) => {
    setNameCol(nextNameCol);
    setUrlCol(nextUrlCol);
    if (!workbook || !workbook.sheets[activeSheetIdx]) return;
    const extracted = extractVideosFromSheet(workbook.sheets[activeSheetIdx], nextNameCol, nextUrlCol);
    setEditedNames({});
    setSelectedIds(new Set(extracted.map((item) => item.id)));
    if (extracted.length === 0) {
      setErrorMsg('নির্বাচিত কলামে কোনো বৈধ ভিডিও লিংক পাওয়া যায়নি।');
    } else {
      setErrorMsg('');
    }
  };

  const targetFolderName = folderMode === 'new' ? newFolderName.trim() : selectedFolder.trim();
  const existingKeys = useMemo(() => {
    return existingVideoKeysByFolder.get(targetFolderName) || new Set<string>();
  }, [existingVideoKeysByFolder, targetFolderName]);

  const isDuplicateCandidate = (item: ParsedVideoCandidate): boolean => {
    const ytKey = item.platform === 'youtube' ? item.youtubeId : '';
    return Boolean((ytKey && existingKeys.has(ytKey)) || existingKeys.has(item.url));
  };

  const duplicateCount = useMemo(() => {
    return candidates.filter((item) => selectedIds.has(item.id) && isDuplicateCandidate(item)).length;
  }, [candidates, selectedIds, existingKeys]);

  const readyToImportItems = useMemo(() => {
    return candidates
      .filter((item) => selectedIds.has(item.id))
      .filter((item) => !skipDuplicates || !isDuplicateCandidate(item));
  }, [candidates, selectedIds, skipDuplicates, existingKeys]);

  const handleLoadFromUrl = async () => {
    const trimmed = sheetUrl.trim();
    if (!trimmed) {
      setErrorMsg('প্রথমে Excel বা Google Sheets লিংক পেস্ট করুন।');
      return;
    }
    setIsLoading(true);
    setErrorMsg('');
    setWorkbook(null);
    try {
      const parsed = await fetchSpreadsheetFromUrl(trimmed);
      setWorkbook(parsed);
      setSourceLabel(trimmed);
      applySheetDefaults(parsed, 0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'লিংক থেকে Excel ফাইল পড়া যায়নি।');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setIsLoading(true);
    setErrorMsg('');
    setWorkbook(null);
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('ফাইলের আকার ১০ মেগাবাইটের বেশি হতে পারবে না।');
      }
      const lowerName = file.name.toLowerCase();
      const hint: 'xlsx' | 'csv' | undefined = lowerName.endsWith('.xlsx')
        ? 'xlsx'
        : lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')
          ? 'csv'
          : undefined;
      const buf = await file.arrayBuffer();
      const parsed = await parseSpreadsheetBuffer(buf, hint);
      setWorkbook(parsed);
      setSourceLabel(file.name);
      applySheetDefaults(parsed, 0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ফাইলটি পড়া যায়নি।');
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === candidates.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(candidates.map((c) => c.id)));
    }
  };

  const handleSubmit = async () => {
    if (!targetFolderName) {
      setErrorMsg('ফোল্ডারের নাম নির্বাচন করুন অথবা নতুন ফোল্ডারের নাম লিখুন।');
      return;
    }
    if (readyToImportItems.length === 0) {
      setErrorMsg('যোগ করার মতো কোনো নতুন ভিডিও নির্বাচন করা নেই।');
      return;
    }

    setIsImporting(true);
    setErrorMsg('');
    try {
      const finalItems: ExcelVideoImportItem[] = readyToImportItems.map((item) => ({
        name: (editedNames[item.id] ?? item.name).trim() || item.name,
        url: item.url,
        youtubeId: item.youtubeId,
        platform: item.platform,
      }));
      await onImport({
        folder: targetFolderName,
        isNewFolder: folderMode === 'new' && !existingFolders.includes(targetFolderName),
        items: finalItems,
      });
      setWorkbook(null);
      setSheetUrl('');
      setSourceLabel('');
      setEditedNames({});
      setSelectedIds(new Set());
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ভিডিও যোগ করতে সমস্যা হয়েছে।');
    } finally {
      setIsImporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 1200 }}>
      <div
        className="modal-card"
        style={{
          maxWidth: '720px',
          width: '96vw',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="modal-header">
          <h3 className="flex items-center gap-2 text-sm sm:text-base">
            <i className="fa-solid fa-file-excel text-emerald-400"></i>
            <span>Excel লিংক / ফাইল থেকে একাধিক ভিডিও যোগ করুন</span>
          </h3>
          <button
            type="button"
            className="modal-close"
            disabled={isImporting}
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <div className="modal-body overflow-y-auto flex-1 space-y-3">
          {/* Step 1: Folder selection */}
          <div className="p-3 rounded-xl bg-[#19192b] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-bold text-cyan-300 mb-0">
                <i className="fa-solid fa-folder-open mr-1.5"></i>কোন ফোল্ডারে যোগ হবে?
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFolderMode('existing')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${
                    folderMode === 'existing'
                      ? 'bg-[#00d2ff] text-[#081522] border-[#00d2ff]'
                      : 'bg-[#25253d] text-zinc-300 border-white/10 hover:bg-[#2f2f4d]'
                  }`}
                >
                  আগের ফোল্ডার
                </button>
                <button
                  type="button"
                  onClick={() => setFolderMode('new')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${
                    folderMode === 'new'
                      ? 'bg-emerald-400 text-[#052016] border-emerald-400'
                      : 'bg-[#25253d] text-zinc-300 border-white/10 hover:bg-[#2f2f4d]'
                  }`}
                >
                  + নতুন ফোল্ডার
                </button>
              </div>
            </div>

            {folderMode === 'existing' ? (
              <select
                className="form-control"
                value={selectedFolder}
                onChange={(e) => setSelectedFolder(e.target.value)}
                disabled={isImporting}
              >
                {existingFolders.map((f) => (
                  <option key={f} value={f}>
                    📁 {f}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                className="form-control"
                placeholder="নতুন ফোল্ডারের নাম লিখুন..."
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                disabled={isImporting}
              />
            )}
          </div>

          {/* Step 2: Excel URL or File Upload */}
          <div className="p-3 rounded-xl bg-[#19192b] border border-emerald-500/25 space-y-2.5">
            <label className="text-xs font-bold text-emerald-300 block mb-0">
              <i className="fa-solid fa-link mr-1.5"></i>Excel / Google Sheets / CSV ফাইলের লিংক দিন:
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                className="form-control flex-1"
                placeholder="https://docs.google.com/spreadsheets/d/... অথবা .xlsx / .csv লিংক"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isLoading) {
                    e.preventDefault();
                    void handleLoadFromUrl();
                  }
                }}
                disabled={isLoading || isImporting}
              />
              <button
                type="button"
                onClick={() => void handleLoadFromUrl()}
                disabled={isLoading || isImporting}
                className="h-[38px] px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#052016] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 transition-all"
              >
                {isLoading ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    <span>পড়ছি...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-cloud-arrow-down"></i>
                    <span>লোড করুন</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-white/10">
              <p className="text-[11px] text-zinc-400 m-0 leading-relaxed flex-1 min-w-[200px]">
                এক কলামে ভিডিওর নাম ও পাশের কলামে YouTube লিংক থাকলেই হবে। Google Sheets/Drive হলে শেয়ারিং{' '}
                <strong className="text-zinc-200">&ldquo;Anyone with the link&rdquo;</strong> রাখুন।
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                style={{ display: 'none' }}
                onChange={(e) => void handleFileChange(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                disabled={isLoading || isImporting}
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-[#262642] hover:bg-[#323257] border border-cyan-400/35 text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-all shrink-0"
              >
                <i className="fa-solid fa-upload"></i>
                <span>অথবা ফাইল আপলোড (.xlsx/.csv)</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-start gap-2">
              <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0"></i>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 3: Sheet/Column selectors & Live Preview with thumbnails */}
          {workbook && (
            <div className="p-3 rounded-xl bg-[#19192b] border border-cyan-400/25 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-bold text-cyan-200 flex items-center gap-1.5 min-w-0">
                  <i className="fa-solid fa-table text-emerald-400"></i>
                  <span className="truncate max-w-[320px]" title={sourceLabel}>
                    শনাক্ত হয়েছে: {candidates.length} টি ভিডিও
                  </span>
                </div>

                {workbook.sheets.length > 1 && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-zinc-400">শিট:</span>
                    <select
                      className="bg-[#25253d] text-white border border-white/15 rounded-lg px-2 py-1 text-[11px]"
                      value={activeSheetIdx}
                      onChange={(e) => applySheetDefaults(workbook, Number(e.target.value))}
                    >
                      {workbook.sheets.map((s, idx) => (
                        <option key={`${s.name}_${idx}`} value={idx}>
                          {s.name} ({s.rows.length} সারি)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">ভিডিও নামের কলাম:</label>
                  <select
                    className="w-full bg-[#25253d] text-white border border-white/15 rounded-lg px-2.5 py-1.5 text-xs"
                    value={nameCol}
                    onChange={(e) => handleColumnChange(Number(e.target.value), urlCol)}
                  >
                    {Array.from({ length: maxCols }).map((_, cIdx) => (
                      <option key={`name_${cIdx}`} value={cIdx}>
                        {columnIndexToLabel(cIdx)}
                        {workbook.sheets[activeSheetIdx]?.rows[0]?.[cIdx]
                          ? ` — ${workbook.sheets[activeSheetIdx].rows[0][cIdx].slice(0, 22)}`
                          : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">YouTube / ভিডিও লিংকের কলাম:</label>
                  <select
                    className="w-full bg-[#25253d] text-white border border-white/15 rounded-lg px-2.5 py-1.5 text-xs"
                    value={urlCol}
                    onChange={(e) => handleColumnChange(nameCol, Number(e.target.value))}
                  >
                    {Array.from({ length: maxCols }).map((_, cIdx) => (
                      <option key={`url_${cIdx}`} value={cIdx}>
                        {columnIndexToLabel(cIdx)}
                        {workbook.sheets[activeSheetIdx]?.rows[0]?.[cIdx]
                          ? ` — ${workbook.sheets[activeSheetIdx].rows[0][cIdx].slice(0, 22)}`
                          : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {candidates.length > 0 && (
                <>
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] pt-1 border-t border-white/10">
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      className="text-cyan-300 hover:text-cyan-200 font-bold cursor-pointer bg-transparent border-0 p-0"
                    >
                      {selectedIds.size === candidates.length ? 'সব আনসিলেক্ট করুন' : 'সব সিলেক্ট করুন'} ({selectedIds.size}/{candidates.length})
                    </button>

                    <label className="inline-flex items-center gap-1.5 text-zinc-300 cursor-pointer m-0">
                      <input
                        type="checkbox"
                        checked={skipDuplicates}
                        onChange={(e) => setSkipDuplicates(e.target.checked)}
                      />
                      <span>
                        ডুপ্লিকেট বাদ দিন
                        {duplicateCount > 0 ? ` (${duplicateCount}টি আগেই আছে)` : ''}
                      </span>
                    </label>
                  </div>

                  <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                    {candidates.map((item) => {
                      const checked = selectedIds.has(item.id);
                      const isDup = isDuplicateCandidate(item);
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all ${
                            checked
                              ? isDup && skipDuplicates
                                ? 'bg-amber-500/10 border-amber-400/35 opacity-70'
                                : 'bg-[#22223a] border-cyan-400/30'
                              : 'bg-[#141422] border-white/5 opacity-55'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItem(item.id)}
                            className="shrink-0 w-4 h-4 cursor-pointer"
                          />
                          <PreviewThumb
                            platform={item.platform}
                            youtubeId={item.youtubeId}
                            alt={editedNames[item.id] ?? item.name}
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <input
                              type="text"
                              value={editedNames[item.id] ?? item.name}
                              onChange={(e) =>
                                setEditedNames((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="w-full bg-[#131322] border border-white/10 focus:border-cyan-400/60 rounded-md px-2 py-1 text-xs font-semibold text-white outline-none"
                              placeholder="ভিডিওর নাম..."
                            />
                            <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                              <span className="truncate flex-1">{item.url}</span>
                              {isDup && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold shrink-0">
                                  আগেই আছে
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-cancel"
            disabled={isImporting}
            onClick={onClose}
          >
            বাতিল
          </button>
          <button
            type="button"
            className="btn-submit inline-flex items-center justify-center gap-1.5"
            disabled={isImporting || isLoading || readyToImportItems.length === 0}
            onClick={() => void handleSubmit()}
          >
            {isImporting ? (
              <>
                <i className="fa-solid fa-spinner fa-spin"></i>
                <span>যোগ হচ্ছে...</span>
              </>
            ) : (
              <>
                <i className="fa-solid fa-plus"></i>
                <span>
                  {readyToImportItems.length > 0
                    ? `${readyToImportItems.length} টি ভিডিও ফোল্ডারে যোগ করুন`
                    : 'ভিডিও যোগ করুন'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
