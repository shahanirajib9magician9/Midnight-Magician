import React, { useMemo, useRef, useState } from 'react';
import {
  DeviceImportKind,
  StagedDeviceItem,
  extractMediaFromArchiveFile,
  stageFilesFromFolderList,
} from '../utils/deviceArchiveHelper';
import { formatFileSize } from '../utils/deviceVideoStore';

interface DeviceBatchImportModalProps {
  kind: DeviceImportKind;
  isOpen: boolean;
  onClose: () => void;
  onCommit: (items: StagedDeviceItem[]) => Promise<void>;
  isSaving: boolean;
  saveProgress: { current: number; total: number; folderName: string } | null;
  onNotify: (msg: string) => void;
}

export const DeviceBatchImportModal: React.FC<DeviceBatchImportModalProps> = ({
  kind,
  isOpen,
  onClose,
  onCommit,
  isSaving,
  saveProgress,
  onNotify,
}) => {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const archiveInputRef = useRef<HTMLInputElement | null>(null);

  const [stagedItems, setStagedItems] = useState<StagedDeviceItem[]>([]);
  const [extractingLabel, setExtractingLabel] = useState('');

  const isVideo = kind === 'video';
  const typeLabel = isVideo ? 'ভিডিও' : 'PDF';

  const groupedFolders = useMemo(() => {
    const map = new Map<string, { folder: string; items: StagedDeviceItem[]; totalSize: number }>();
    for (const item of stagedItems) {
      const existing = map.get(item.folder);
      if (existing) {
        existing.items.push(item);
        existing.totalSize += item.file.size;
      } else {
        map.set(item.folder, {
          folder: item.folder,
          items: [item],
          totalSize: item.file.size,
        });
      }
    }
    return Array.from(map.values());
  }, [stagedItems]);

  const totalSize = useMemo(
    () => stagedItems.reduce((sum, item) => sum + item.file.size, 0),
    [stagedItems]
  );

  if (!isOpen) return null;

  const mergeStaged = (incoming: StagedDeviceItem[]) => {
    if (incoming.length === 0) return 0;
    let added = 0;
    setStagedItems((prev) => {
      const seen = new Set(
        prev.map(
          (item) =>
            `${item.folder.trim().toLowerCase()}||${item.name.trim().toLowerCase()}||${item.file.size}`
        )
      );
      const next = [...prev];
      for (const item of incoming) {
        const key = `${item.folder.trim().toLowerCase()}||${item.name.trim().toLowerCase()}||${item.file.size}`;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(item);
        added += 1;
      }
      return next;
    });
    return added;
  };

  const handleFolderPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const staged = stageFilesFromFolderList(files, kind);
    e.target.value = '';
    if (staged.length === 0) {
      onNotify(`নির্বাচিত ফোল্ডারে কোনো ${typeLabel} ফাইল পাওয়া যায়নি।`);
      return;
    }
    const added = mergeStaged(staged);
    const folderCount = new Set(staged.map((s) => s.folder)).size;
    if (added > 0) {
      onNotify(`${folderCount}টি ফোল্ডার থেকে ${added}টি ${typeLabel} তালিকায় যোগ হয়েছে।`);
    } else {
      onNotify(`এই ফোল্ডারের সব ${typeLabel} আগেই তালিকায় আছে।`);
    }
  };

  const handleArchivePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const archives = Array.from(fileList);
    e.target.value = '';

    let totalAdded = 0;
    for (let i = 0; i < archives.length; i++) {
      const archive = archives[i];
      setExtractingLabel(
        `${archive.name} খোলা হচ্ছে (${i + 1}/${archives.length})...`
      );
      try {
        const extracted = await extractMediaFromArchiveFile(archive, kind);
        if (extracted.length === 0) {
          onNotify(`“${archive.name}” ফাইলে কোনো ${typeLabel} পাওয়া যায়নি।`);
          continue;
        }
        totalAdded += mergeStaged(extracted);
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : `“${archive.name}” এক্সট্রাক্ট করতে সমস্যা হয়েছে।`;
        onNotify(message);
      }
    }

    setExtractingLabel('');
    if (totalAdded > 0) {
      onNotify(`ZIP/RAR থেকে মোট ${totalAdded}টি ${typeLabel} তালিকায় যোগ হয়েছে।`);
    }
  };

  const removeFolder = (folderName: string) => {
    setStagedItems((prev) => prev.filter((item) => item.folder !== folderName));
  };

  const busy = isSaving || Boolean(extractingLabel);

  const handleSaveAll = async () => {
    if (stagedItems.length === 0 || busy) return;
    const itemsToSave = [...stagedItems];
    await onCommit(itemsToSave);
    setStagedItems([]);
  };

  return (
    <div
      className="modal-overlay"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div className="modal-card max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="flex items-center gap-2">
            <i className="fa-solid fa-folder-plus text-emerald-300"></i>
            <span>ডিভাইস ফোল্ডার ও ZIP/RAR ({typeLabel})</span>
          </h3>
          <button
            type="button"
            className="modal-close"
            disabled={busy}
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <div className="modal-body space-y-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-[11px] text-emerald-200 leading-relaxed flex items-start gap-2">
            <i className="fa-solid fa-shield-halved mt-0.5 text-emerald-300 shrink-0"></i>
            <span>
              একটি প্যারেন্ট ফোল্ডার দিলে ভেতরের সব সাব-ফোল্ডার আলাদা নামে যোগ হবে। চাইলে বারবার <strong>“+ ফোল্ডার”</strong> চেপে একাধিক ফোল্ডার বা একসাথে একাধিক <strong>ZIP / RAR</strong> ফাইল যোগ করতে পারেন। সবকিছু শুধু এই ডিভাইসেই সংরক্ষিত থাকবে।
            </span>
          </div>

          {/* Hidden Inputs */}
          <input
            key={`batch-folder-input-${kind}`}
            ref={folderInputRef}
            type="file"
            multiple
            accept={isVideo ? 'video/*' : 'application/pdf,.pdf'}
            style={{ display: 'none' }}
            {...({
              webkitdirectory: '',
              directory: '',
            } as React.InputHTMLAttributes<HTMLInputElement>)}
            onChange={handleFolderPick}
          />
          <input
            key={`batch-archive-input-${kind}`}
            ref={archiveInputRef}
            type="file"
            multiple
            accept=".zip,.rar,application/zip,application/x-rar-compressed,application/vnd.rar"
            style={{ display: 'none' }}
            onChange={(e) => {
              void handleArchivePick(e);
            }}
          />

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => folderInputRef.current?.click()}
              className="py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
            >
              <i className="fa-solid fa-folder-plus text-emerald-300"></i>
              <span>+ ফোল্ডার যোগ করুন</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => archiveInputRef.current?.click()}
              className="py-2.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/45 text-cyan-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
            >
              <i className="fa-solid fa-file-zipper text-cyan-300"></i>
              <span>+ ZIP / RAR ফাইল</span>
            </button>
          </div>

          {/* Extracting / Saving Status */}
          {extractingLabel && (
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/35 text-xs text-cyan-200 flex items-center gap-2">
              <i className="fa-solid fa-spinner fa-spin"></i>
              <span className="truncate">{extractingLabel}</span>
            </div>
          )}

          {saveProgress && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-2">
              <i className="fa-solid fa-spinner fa-spin"></i>
              <span className="truncate">
                “{saveProgress.folderName}” সংরক্ষণ হচ্ছে ({saveProgress.current}/{saveProgress.total})...
              </span>
            </div>
          )}

          {/* Staged Folder Queue */}
          <div className="rounded-xl bg-[#121324] border border-white/10 p-2.5 max-h-60 overflow-y-auto space-y-2">
            {groupedFolders.length === 0 ? (
              <div className="text-center py-6 text-zinc-400 text-xs">
                <i className="fa-regular fa-folder-open text-lg mb-1.5 block text-zinc-500"></i>
                এখনও কোনো ফোল্ডার বা ZIP/RAR নির্বাচন করা হয়নি।
              </div>
            ) : (
              groupedFolders.map((group) => (
                <div
                  key={group.folder}
                  className="flex items-center justify-between gap-2 bg-[#1a1c33] border border-white/10 rounded-lg px-2.5 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                      <i className="fa-solid fa-folder text-emerald-300 shrink-0"></i>
                      <span className="truncate">{group.folder}</span>
                    </div>
                    <div className="text-[10px] text-zinc-400 mt-0.5">
                      {group.items.length}টি {typeLabel} • {formatFileSize(group.totalSize)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeFolder(group.folder)}
                    className="w-7 h-7 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-300 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
                    title="এই ফোল্ডারটি তালিকা থেকে বাদ দিন"
                  >
                    <i className="fa-solid fa-xmark text-xs"></i>
                  </button>
                </div>
              ))
            )}
          </div>

          {stagedItems.length > 0 && (
            <div className="flex items-center justify-between text-[11px] text-zinc-300 px-1">
              <span>
                মোট: <strong className="text-emerald-300">{groupedFolders.length}টি ফোল্ডার</strong>,{' '}
                <strong className="text-white">{stagedItems.length}টি {typeLabel}</strong> ({formatFileSize(totalSize)})
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => setStagedItems([])}
                className="text-red-300 hover:text-red-200 underline cursor-pointer disabled:opacity-40"
              >
                সব মুছুন
              </button>
            </div>
          )}
        </div>

        <div className="modal-footer flex items-center justify-end gap-2">
          <button
            type="button"
            className="btn-cancel"
            disabled={busy}
            onClick={onClose}
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={busy || stagedItems.length === 0}
            onClick={() => {
              void handleSaveAll();
            }}
            className="btn-submit disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <i className="fa-solid fa-spinner fa-spin mr-1"></i> সংরক্ষণ হচ্ছে...
              </>
            ) : (
              `সব যোগ করুন (${stagedItems.length})`
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
