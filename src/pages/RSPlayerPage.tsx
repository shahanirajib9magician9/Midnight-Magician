import React, { useState, useEffect, useRef } from 'react';

interface Track {
  name: string;
  type: 'youtube' | 'local';
  id?: string;
  folder: string;
  url?: string;
}

const defaultPlaylistData = [
  {
    folder: 'তারানাথ তান্ত্রিক',
    items: [
      { name: 'দেবদর্শন', id: 'jTtdGFSoIZQ' },
      { name: 'ব্রজভূষণের বিশ্বাস প্রাপ্তি', id: '_cqV2e-F7h8' },
    ],
  },
  {
    folder: 'জল জাদুকর',
    items: [
      { name: 'ক্যারম', id: '9akswVbHh28' },
      { name: 'কিউব', id: 'KZRkuVl-T9Y' },
    ],
  },
  {
    folder: 'শাহানী রাজীব',
    items: [
      { name: 'ব্যাগ', id: 'TDK_gm1Flyk' },
      { name: 'বুক', id: 'g0Bl1WA3BXw' },
    ],
  },
];

export const RSPlayerPage: React.FC<{ onNavigateHome: () => void }> = ({ onNavigateHome }) => {
  const [playlist, setPlaylist] = useState<Track[]>(() => {
    try {
      const saved = localStorage.getItem('rs_custom_playlist');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    const initial: Track[] = [];
    defaultPlaylistData.forEach((group) => {
      group.items.forEach((song) => {
        initial.push({
          name: song.name,
          type: 'youtube',
          id: song.id.trim(),
          folder: group.folder,
        });
      });
    });
    return initial;
  });

  const [customFolders, setCustomFolders] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('rs_custom_folders');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isVideoHidden, setIsVideoHidden] = useState(false);
  const [currentFilter, setCurrentFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'normal' | 'repeat-all' | 'repeat-one'>('normal');

  // Volume & Audio boost
  const [volume, setVolumeState] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Modals
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isAddTrackModalOpen, setIsAddTrackModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'single' | 'bulk'>('single');
  const [selectedFolderForAdd, setSelectedFolderForAdd] = useState('');
  const [singleTrackName, setSingleTrackName] = useState('');
  const [singleTrackUrl, setSingleTrackUrl] = useState('');
  const [bulkTrackText, setBulkTrackText] = useState('');

  // Edit Track Modal
  const [editTrackIndex, setEditTrackIndex] = useState<number | null>(null);
  const [editTrackName, setEditTrackName] = useState('');
  const [editTrackUrl, setEditTrackUrl] = useState('');
  const [editTrackFolder, setEditTrackFolder] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

  // Persistence
  useEffect(() => {
    try {
      const persistent = playlist.filter((t) => t.type === 'youtube');
      localStorage.setItem('rs_custom_playlist', JSON.stringify(persistent));
      localStorage.setItem('rs_custom_folders', JSON.stringify(customFolders));
    } catch {
      // ignore
    }
  }, [playlist, customFolders]);

  const allFolders = React.useMemo(() => {
    const set = new Set<string>();
    playlist.forEach((t) => {
      if (t.folder) set.add(t.folder);
    });
    customFolders.forEach((f) => {
      if (f) set.add(f);
    });
    return Array.from(set);
  }, [playlist, customFolders]);

  function extractYoutubeId(urlOrId: string) {
    const trimmed = urlOrId.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
    );
    return match ? match[1] : trimmed;
  }

  function initAudioContext() {
    if (audioCtxRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      if (audioRef.current) {
        const source = ctx.createMediaElementSource(audioRef.current);
        const gain = ctx.createGain();
        gain.gain.value = volume;
        source.connect(gain);
        gain.connect(ctx.destination);
        sourceNodeRef.current = source;
        gainNodeRef.current = gain;
      }
    } catch {
      // ignore
    }
  }

  const currentTrack = playlist[currentIndex] || null;

  const handlePlayPause = () => {
    if (!currentTrack) return;
    if (currentTrack.type === 'youtube') {
      setIsPlaying(!isPlaying);
    } else {
      initAudioContext();
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      if (audioRef.current) {
        if (audioRef.current.paused) {
          audioRef.current.play().catch(() => {});
          setIsPlaying(true);
        } else {
          audioRef.current.pause();
          setIsPlaying(false);
        }
      }
    }
  };

  const handleNext = () => {
    if (playlist.length === 0) return;
    if (isShuffle) {
      let nextIdx = Math.floor(Math.random() * playlist.length);
      if (nextIdx === currentIndex && playlist.length > 1) {
        nextIdx = (nextIdx + 1) % playlist.length;
      }
      setCurrentIndex(nextIdx);
      setIsPlaying(true);
      return;
    }
    setCurrentIndex((prev) => (prev + 1) % playlist.length);
    setIsPlaying(true);
  };

  const handlePrev = () => {
    if (playlist.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + playlist.length) % playlist.length);
    setIsPlaying(true);
  };

  const handleVolumeChange = (newVal: number) => {
    setVolumeState(newVal);
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = newVal;
    } else if (audioRef.current) {
      audioRef.current.volume = Math.min(newVal, 1);
    }
  };

  const handleDeviceAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const newItems: Track[] = files.map((file) => ({
      name: file.name.replace(/\.[^/.]+$/, ''),
      type: 'local',
      folder: 'ডিভাইস অডিও',
      url: URL.createObjectURL(file),
    }));
    const newIndex = playlist.length;
    setPlaylist((prev) => [...prev, ...newItems]);
    setCurrentIndex(newIndex);
    setIsPlaying(true);
  };

  const handleDeleteTrack = (idx: number) => {
    if (playlist.length <= 1) return;
    if (confirm('গানটি মুছে ফেলতে চান?')) {
      const nextList = playlist.filter((_, i) => i !== idx);
      setPlaylist(nextList);
      if (idx === currentIndex) {
        setCurrentIndex(0);
        setIsPlaying(false);
      } else if (idx < currentIndex) {
        setCurrentIndex((prev) => prev - 1);
      }
    }
  };

  const handleCreateFolder = () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    if (!customFolders.includes(trimmed)) {
      setCustomFolders([...customFolders, trimmed]);
    }
    setNewFolderName('');
  };

  const handleRenameFolder = (oldName: string) => {
    const newName = prompt('ফোল্ডারের নতুন নাম দিন:', oldName);
    if (!newName || newName.trim() === '' || newName.trim() === oldName) return;
    const trimmed = newName.trim();
    setPlaylist(playlist.map((t) => (t.folder === oldName ? { ...t, folder: trimmed } : t)));
    setCustomFolders(customFolders.map((f) => (f === oldName ? trimmed : f)));
  };

  const handleDeleteFolder = (folderName: string) => {
    if (confirm(`"${folderName}" ফোল্ডার এবং এর সব গান মুছে ফেলবেন?`)) {
      setPlaylist(playlist.filter((t) => t.folder !== folderName));
      setCustomFolders(customFolders.filter((f) => f !== folderName));
      setCurrentIndex(0);
      setIsPlaying(false);
    }
  };

  const handleAddTracksSubmit = () => {
    const targetFolder = selectedFolderForAdd || (allFolders[0] || 'সাধারণ');
    if (addMode === 'single') {
      const url = singleTrackUrl.trim();
      if (!url) {
        alert('ইউটিউব লিংক দিন!');
        return;
      }
      const ytId = extractYoutubeId(url);
      const newTrack: Track = {
        name: singleTrackName.trim() || 'নতুন গান',
        type: 'youtube',
        id: ytId,
        folder: targetFolder,
      };
      setPlaylist([newTrack, ...playlist]);
      setCurrentIndex(0);
      setIsPlaying(true);
      setSingleTrackName('');
      setSingleTrackUrl('');
    } else {
      const lines = bulkTrackText.split('\n').filter((l) => l.trim().length > 0);
      if (lines.length === 0) {
        alert('লিংক পেস্ট করুন!');
        return;
      }
      const added: Track[] = [];
      lines.forEach((line, idx) => {
        let name = '';
        let url = line.trim();
        if (line.includes('|')) {
          const parts = line.split('|');
          name = parts[0].trim();
          url = parts[1].trim();
        }
        const ytId = extractYoutubeId(url);
        if (ytId) {
          added.push({
            name: name || `ট্র্যাক ${idx + 1}`,
            type: 'youtube',
            id: ytId,
            folder: targetFolder,
          });
        }
      });
      setPlaylist([...added, ...playlist]);
      setCurrentIndex(0);
      setIsPlaying(true);
      setBulkTrackText('');
    }
    setIsAddTrackModalOpen(false);
  };

  const handleSaveEditedTrack = () => {
    if (editTrackIndex === null) return;
    const name = editTrackName.trim();
    if (!name) {
      alert('গানের নাম দিন!');
      return;
    }
    const updated = [...playlist];
    const item = { ...updated[editTrackIndex] };
    item.name = name;
    item.folder = editTrackFolder;
    if (item.type === 'youtube' && editTrackUrl.trim()) {
      item.id = extractYoutubeId(editTrackUrl.trim());
    }
    updated[editTrackIndex] = item;
    setPlaylist(updated);
    setEditTrackIndex(null);
  };

  // Filtered playlist
  const displayedTracks = React.useMemo(() => {
    return playlist
      .map((item, originalIndex) => ({ ...item, originalIndex }))
      .filter((item) => {
        if (currentFilter !== 'all' && (item.folder || 'সাধারণ') !== currentFilter) {
          return false;
        }
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const matchName = item.name.toLowerCase().includes(q);
          const matchFolder = (item.folder || '').toLowerCase().includes(q);
          return matchName || matchFolder;
        }
        return true;
      });
  }, [playlist, currentFilter, searchQuery]);

  const groupedTracks = React.useMemo(() => {
    const map: Record<string, typeof displayedTracks> = {};
    displayedTracks.forEach((t) => {
      const f = t.folder || 'সাধারণ';
      if (!map[f]) map[f] = [];
      map[f].push(t);
    });
    return map;
  }, [displayedTracks]);

  function formatTime(seconds: number) {
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min < 10 ? '0' : ''}${min}:${sec < 10 ? '0' : ''}${sec}`;
  }

  return (
    <div className="flex flex-col items-center justify-center py-2 sm:py-6 w-full">
      {/* Top back button */}
      <div className="w-full max-w-[440px] flex items-center justify-between mb-3 px-1">
        <button
          onClick={onNavigateHome}
          className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer"
        >
          <i className="fa-solid fa-arrow-left"></i>
          <span>হোমে ফিরুন</span>
        </button>
        <span className="text-xs text-amber-400 font-bold flex items-center gap-1.5">
          <i className="fa-solid fa-compact-disc animate-spin"></i>
          <span>৩০০% বুস্ট অডিও ও ভিডিও প্লেয়ার</span>
        </span>
      </div>

      {/* Main RS Player Container */}
      <div className="w-full max-w-[440px] bg-[#1c1c2b] rounded-3xl p-4 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] border border-[#00d2ff]/30 text-white relative">
        {/* Header */}
        <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
          <h2 className="text-base font-bold text-[#00d2ff] flex items-center gap-1.5 tracking-wide">
            <i className="fa-solid fa-music"></i> RS Player
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setIsFolderModalOpen(true)}
              className="bg-[#2a2a40] text-[#00d2ff] border border-[#00d2ff]/30 px-2.5 py-1 rounded-lg text-[11px] font-semibold hover:bg-[#00d2ff] hover:text-[#12121e] transition-all flex items-center gap-1 cursor-pointer"
            >
              <i className="fa-solid fa-folder-tree"></i> ফোল্ডার
            </button>
            <button
              onClick={() => {
                setSelectedFolderForAdd(allFolders[0] || 'সাধারণ');
                setIsAddTrackModalOpen(true);
              }}
              className="bg-[#2a2a40] text-[#00d2ff] border border-[#00d2ff]/30 px-2.5 py-1 rounded-lg text-[11px] font-semibold hover:bg-[#00d2ff] hover:text-[#12121e] transition-all flex items-center gap-1 cursor-pointer"
            >
              <i className="fa-solid fa-plus"></i> ভিডিও যোগ
            </button>
            <label className="bg-[#00d2ff] text-[#12121e] px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all flex items-center gap-1 shadow-md shadow-[#00d2ff]/30 hover:bg-[#00b0d6]">
              <i className="fa-solid fa-folder-open"></i> ডিভাইস অডিও
              <input
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={handleDeviceAudioUpload}
              />
            </label>
          </div>
        </div>

        {/* YouTube Video or Visualizer Container */}
        {currentTrack && currentTrack.type === 'youtube' && !isVideoHidden ? (
          <div className="w-full h-52 rounded-2xl overflow-hidden mb-2.5 bg-black border border-[#00d2ff]/20 shadow-inner">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${currentTrack.id}?autoplay=${isPlaying ? 1 : 0}&playsinline=1&controls=1&enablejsapi=1&rel=0`}
              title={currentTrack.name}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="w-full h-36 rounded-2xl bg-gradient-to-br from-[#181829] to-[#25253d] border border-[#00d2ff]/25 flex flex-col justify-center items-center mb-2.5 shadow-inner">
            <i
              className={`fa-solid fa-compact-disc text-4xl text-[#00d2ff] ${isPlaying ? 'animate-spin' : ''}`}
              style={{ animationDuration: '4s' }}
            ></i>
            <div className="flex items-end gap-1 h-5 mt-2">
              {[6, 14, 20, 10, 18, 8].map((h, i) => (
                <div
                  key={i}
                  className="w-1 bg-[#00d2ff] rounded-sm transition-all duration-300"
                  style={{
                    height: isPlaying ? `${h}px` : '4px',
                    animation: isPlaying ? `pulse 0.8s ease-in-out infinite alternate ${i * 0.1}s` : 'none',
                  }}
                />
              ))}
            </div>
            <span className="text-[10px] text-[#00d2ff] mt-1.5 font-medium">
              ৩০০% বুস্ট অডিও মোড
            </span>
          </div>
        )}

        {/* Video Actions */}
        {currentTrack && currentTrack.type === 'youtube' && (
          <div className="flex justify-center items-center gap-2 mb-2.5 flex-wrap">
            <button
              onClick={() => setIsVideoHidden(!isVideoHidden)}
              className="bg-[#25253b] text-[#00d2ff] border border-[#00d2ff]/30 px-3 py-1 rounded-full text-[11px] cursor-pointer hover:bg-[#00d2ff]/10 transition-all flex items-center gap-1.5"
            >
              <i className={`fa-solid ${isVideoHidden ? 'fa-eye' : 'fa-eye-slash'}`}></i>
              <span>{isVideoHidden ? 'ভিডিও দেখান' : 'ভিডিও হাইড করুন'}</span>
            </button>
            <a
              href={`https://youtu.be/${currentTrack.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#25253b] text-[#ff4b4b] border border-[#ff4b4b]/30 px-3 py-1 rounded-full text-[11px] hover:bg-[#ff4b4b] hover:text-white transition-all flex items-center gap-1.5"
            >
              <i className="fa-brands fa-youtube"></i>
              <span>YouTube-এ চালান</span>
            </a>
          </div>
        )}

        {/* Track Info */}
        <div className="text-center bg-[#232338]/60 p-2.5 rounded-xl mb-2.5 border border-white/5">
          <div className="text-sm font-bold text-white truncate">
            {currentTrack ? currentTrack.name : 'গান লোড হচ্ছে...'}
          </div>
          <div className="text-[11px] text-[#8888aa] mt-0.5">
            ফোল্ডার: {currentTrack ? currentTrack.folder || 'সাধারণ' : 'সাধারণ'}
          </div>
        </div>

        {/* Progress Bar (For Local Audio) */}
        {currentTrack && currentTrack.type === 'local' && (
          <>
            <div
              className="bg-[#2e2e46] h-1.5 rounded cursor-pointer mb-1 relative overflow-hidden"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = (e.clientX - rect.left) / rect.width;
                if (audioRef.current && duration) {
                  audioRef.current.currentTime = duration * pct;
                }
              }}
            >
              <div
                className="bg-gradient-to-r from-[#00d2ff] to-[#3a7bd5] h-full shadow-[0_0_10px_#00d2ff] transition-all"
                style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-[#8888aa] font-mono mb-2">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </>
        )}

        {/* Controls */}
        <div className="flex justify-between items-center px-2 mb-3">
          <button
            onClick={() => setIsShuffle(!isShuffle)}
            className={`text-base transition-colors cursor-pointer ${isShuffle ? 'text-[#00d2ff]' : 'text-[#8888aa] hover:text-[#00d2ff]'}`}
            title="শাফল"
          >
            <i className="fa-solid fa-shuffle"></i>
          </button>
          <button
            onClick={handlePrev}
            className="text-lg text-[#8888aa] hover:text-[#00d2ff] transition-colors cursor-pointer"
            title="পূর্ববর্তী"
          >
            <i className="fa-solid fa-backward-step"></i>
          </button>
          <button
            onClick={handlePlayPause}
            className="w-12 h-12 rounded-full bg-[#00d2ff] hover:bg-[#00b0d6] text-[#12121e] flex items-center justify-center text-xl shadow-[0_5px_20px_rgba(0,210,255,0.4)] hover:scale-105 transition-all cursor-pointer"
            title="প্লে/পজ"
          >
            <i className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'}`}></i>
          </button>
          <button
            onClick={handleNext}
            className="text-lg text-[#8888aa] hover:text-[#00d2ff] transition-colors cursor-pointer"
            title="পরবর্তী"
          >
            <i className="fa-solid fa-forward-step"></i>
          </button>
          <button
            onClick={() => {
              if (repeatMode === 'normal') setRepeatMode('repeat-all');
              else if (repeatMode === 'repeat-all') setRepeatMode('repeat-one');
              else setRepeatMode('normal');
            }}
            className={`text-base transition-colors cursor-pointer ${repeatMode !== 'normal' ? 'text-[#00d2ff]' : 'text-[#8888aa] hover:text-[#00d2ff]'}`}
            title="রিপিট"
          >
            <i className={`fa-solid ${repeatMode === 'repeat-one' ? 'fa-1' : 'fa-repeat'}`}></i>
          </button>
        </div>

        {/* Volume Box - Up to 300% Boost */}
        <div className="bg-[#27273d] p-3 rounded-2xl mb-2.5 border border-white/5 space-y-2">
          <div className="flex justify-between text-xs text-[#00d2ff] font-semibold">
            <span className="flex items-center gap-1.5">
              <i className="fa-solid fa-volume-high"></i> ভলিউম (সাউন্ড বুস্ট)
            </span>
            <span>{Math.round(volume * 100)}%</span>
          </div>
          <div className="flex items-center gap-2.5">
            <i className="fa-solid fa-volume-low text-xs text-zinc-400"></i>
            <input
              type="range"
              min="0"
              max="3"
              step="0.05"
              value={volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="flex-1 accent-[#00d2ff] cursor-pointer h-1.5 bg-[#3b3b5c] rounded-full"
            />
            <i className="fa-solid fa-volume-high text-xs text-zinc-400"></i>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-white/5 text-[11px]">
            {[0, 0.5, 1, 2, 3].map((val) => (
              <button
                key={val}
                onClick={() => handleVolumeChange(val)}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  Math.round(volume * 100) === Math.round(val * 100)
                    ? 'bg-[#00d2ff] text-[#12121e] font-bold'
                    : 'text-[#8888aa] hover:text-white'
                }`}
              >
                {val === 3 ? '৩০০% বুস্ট' : `${Math.round(val * 100)}%`}
              </button>
            ))}
          </div>
        </div>

        {/* Filter & Search */}
        <div className="space-y-1.5 mb-2">
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[#8888aa] text-xs"></i>
            <input
              type="text"
              placeholder="গান বা ফোল্ডার খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#252538] border border-white/10 text-white pl-8 pr-3 py-1.5 rounded-xl text-xs focus:outline-none focus:border-[#00d2ff]/50"
            />
          </div>
          <select
            value={currentFilter}
            onChange={(e) => setCurrentFilter(e.target.value)}
            className="w-full bg-[#252538] text-white border border-white/10 px-3 py-1.5 rounded-xl text-xs outline-none cursor-pointer"
          >
            <option value="all">📁 সব ফোল্ডার ({playlist.length})</option>
            {allFolders.map((f) => (
              <option key={f} value={f}>
                📁 {f} ({playlist.filter((t) => t.folder === f).length})
              </option>
            ))}
          </select>
        </div>

        {/* Playlist Items */}
        <div className="max-h-52 overflow-y-auto border-t border-[#2e2e46] pt-1.5 space-y-1">
          {Object.keys(groupedTracks).length === 0 ? (
            <div className="text-center py-4 text-xs text-zinc-500">
              কোনো গান পাওয়া যায়নি
            </div>
          ) : (
            Object.entries(groupedTracks).map(([folderName, items]) => (
              <div key={folderName} className="space-y-1">
                <div className="flex justify-between items-center text-[11px] font-bold text-[#00d2ff] px-1 pt-1.5">
                  <span className="flex items-center gap-1">
                    <i className="fa-solid fa-folder"></i> {folderName}
                  </span>
                  <span className="text-[10px] text-zinc-400 font-normal">
                    {items.length} টি গান
                  </span>
                </div>
                {items.map((track) => (
                  <div
                    key={track.originalIndex}
                    onClick={() => {
                      setCurrentIndex(track.originalIndex);
                      setIsPlaying(true);
                    }}
                    className={`flex justify-between items-center px-3 py-2 rounded-xl text-xs cursor-pointer transition-all ${
                      track.originalIndex === currentIndex
                        ? 'bg-[#00d2ff] text-[#12121e] font-bold shadow-md'
                        : 'bg-[#27273d] hover:bg-[#32324e] text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate mr-2">
                      <i
                        className={`fa-solid ${track.type === 'youtube' ? 'fa-youtube text-red-400' : 'fa-music text-[#00d2ff]'}`}
                      ></i>
                      <span className="truncate">{track.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded ${
                          track.originalIndex === currentIndex
                            ? 'bg-black/20 text-black'
                            : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {track.type === 'youtube' ? 'ইউটিউব' : 'লোকাল'}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditTrackIndex(track.originalIndex);
                          setEditTrackName(track.name);
                          setEditTrackUrl(track.id || '');
                          setEditTrackFolder(track.folder || 'সাধারণ');
                        }}
                        className="p-1 hover:text-amber-400 cursor-pointer"
                        title="এডিট"
                      >
                        <i className="fa-solid fa-pen text-[10px]"></i>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTrack(track.originalIndex);
                        }}
                        className="p-1 hover:text-red-400 cursor-pointer"
                        title="মুছুন"
                      >
                        <i className="fa-solid fa-trash text-[10px]"></i>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Hidden Audio Player for local mp3s */}
      <audio
        ref={audioRef}
        src={currentTrack && currentTrack.type === 'local' ? currentTrack.url : undefined}
        onTimeUpdate={() => {
          if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
            setDuration(audioRef.current.duration || 0);
          }
        }}
        onEnded={() => {
          if (repeatMode === 'repeat-one' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          } else {
            handleNext();
          }
        }}
      />

      {/* Folder Manager Modal */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1f1f31] border border-[#00d2ff]/30 rounded-2xl p-5 shadow-2xl text-white space-y-3">
            <div className="flex justify-between items-center border-b border-white/10 pb-2">
              <h3 className="text-sm font-bold text-[#00d2ff] flex items-center gap-1.5">
                <i className="fa-solid fa-folder-tree"></i> ফোল্ডার ম্যানেজার
              </h3>
              <button
                onClick={() => setIsFolderModalOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="নতুন ফোল্ডারের নাম..."
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                className="flex-1 bg-[#2a2a40] border border-white/10 text-white px-3 py-1.5 rounded-lg text-xs outline-none"
              />
              <button
                onClick={handleCreateFolder}
                className="bg-[#00d2ff] hover:bg-[#00b0d6] text-[#12121e] px-3 py-1.5 rounded-lg text-xs font-bold"
              >
                তৈরি করুন
              </button>
            </div>
            <div className="max-h-52 overflow-y-auto space-y-2 pt-2">
              {allFolders.map((f) => (
                <div
                  key={f}
                  className="bg-[#27273c] p-2 rounded-lg flex justify-between items-center text-xs"
                >
                  <div>
                    <strong className="text-[#00d2ff]">📁 {f}</strong>{' '}
                    <span className="text-[10px] text-zinc-400">
                      ({playlist.filter((t) => t.folder === f).length})
                    </span>
                  </div>
                  <div className="flex gap-2 text-zinc-400">
                    <button
                      onClick={() => handleRenameFolder(f)}
                      className="hover:text-amber-400 cursor-pointer"
                      title="রিনেম"
                    >
                      <i className="fa-solid fa-pen"></i>
                    </button>
                    <button
                      onClick={() => handleDeleteFolder(f)}
                      className="hover:text-red-400 cursor-pointer"
                      title="মুছুন"
                    >
                      <i className="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2 border-t border-white/10">
              <button
                onClick={() => setIsFolderModalOpen(false)}
                className="bg-[#2a2a40] text-zinc-300 px-4 py-1.5 rounded-lg text-xs"
              >
                সম্পন্ন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Track Modal */}
      {isAddTrackModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1f1f31] border border-[#00d2ff]/30 rounded-2xl p-5 shadow-2xl text-white space-y-3">
            <div className="flex justify-between items-center border-b border-white/10 pb-2">
              <h3 className="text-sm font-bold text-red-500 flex items-center gap-1.5">
                <i className="fa-brands fa-youtube"></i> ভিডিও / গান যোগ করুন
              </h3>
              <button
                onClick={() => setIsAddTrackModalOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="space-y-1 text-xs">
              <label className="text-zinc-400">ফোল্ডার নির্বাচন:</label>
              <select
                value={selectedFolderForAdd}
                onChange={(e) => setSelectedFolderForAdd(e.target.value)}
                className="w-full bg-[#2a2a40] text-white border border-white/10 p-2 rounded-lg outline-none"
              >
                {allFolders.map((f) => (
                  <option key={f} value={f}>
                    📁 {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setAddMode('single')}
                className={`flex-1 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  addMode === 'single' ? 'bg-[#00d2ff] text-[#12121e]' : 'bg-[#2a2a40] text-zinc-300'
                }`}
              >
                একটি ভিডিও
              </button>
              <button
                onClick={() => setAddMode('bulk')}
                className={`flex-1 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  addMode === 'bulk' ? 'bg-[#00d2ff] text-[#12121e]' : 'bg-[#2a2a40] text-zinc-300'
                }`}
              >
                বাল্ক পেস্ট (একাধিক)
              </button>
            </div>
            {addMode === 'single' ? (
              <div className="space-y-2 text-xs">
                <div>
                  <label className="text-zinc-400 block mb-1">গানের নাম:</label>
                  <input
                    type="text"
                    placeholder="গানের নাম..."
                    value={singleTrackName}
                    onChange={(e) => setSingleTrackName(e.target.value)}
                    className="w-full bg-[#2a2a40] border border-white/10 text-white p-2 rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">ইউটিউব লিংক বা আইডি:</label>
                  <input
                    type="text"
                    placeholder="https://youtu.be/... বা ভিডিও আইডি"
                    value={singleTrackUrl}
                    onChange={(e) => setSingleTrackUrl(e.target.value)}
                    className="w-full bg-[#2a2a40] border border-white/10 text-white p-2 rounded-lg outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1 text-xs">
                <label className="text-zinc-400 block">
                  প্রতি লাইনে লিংক পেস্ট করুন (ঐচ্ছিক: নাম | লিংক):
                </label>
                <textarea
                  rows={4}
                  placeholder={`গান ১ | https://youtu.be/jTtdGFSoIZQ\nhttps://youtu.be/9akswVbHh28`}
                  value={bulkTrackText}
                  onChange={(e) => setBulkTrackText(e.target.value)}
                  className="w-full bg-[#2a2a40] border border-white/10 text-white p-2 rounded-lg outline-none font-mono text-[11px]"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <button
                onClick={() => setIsAddTrackModalOpen(false)}
                className="bg-[#2a2a40] text-zinc-300 px-3 py-1.5 rounded-lg text-xs"
              >
                বাতিল
              </button>
              <button
                onClick={handleAddTracksSubmit}
                className="bg-[#00d2ff] hover:bg-[#00b0d6] text-[#12121e] font-bold px-4 py-1.5 rounded-lg text-xs"
              >
                যোগ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Track Modal */}
      {editTrackIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1f1f31] border border-[#00d2ff]/30 rounded-2xl p-5 shadow-2xl text-white space-y-3">
            <div className="flex justify-between items-center border-b border-white/10 pb-2">
              <h3 className="text-sm font-bold text-[#00d2ff] flex items-center gap-1.5">
                <i className="fa-solid fa-pen-to-square"></i> গান / ভিডিও এডিট করুন
              </h3>
              <button
                onClick={() => setEditTrackIndex(null)}
                className="text-zinc-400 hover:text-white"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <label className="text-zinc-400 block mb-1">গানের নাম:</label>
                <input
                  type="text"
                  value={editTrackName}
                  onChange={(e) => setEditTrackName(e.target.value)}
                  className="w-full bg-[#2a2a40] border border-white/10 text-white p-2 rounded-lg outline-none"
                />
              </div>
              {playlist[editTrackIndex]?.type === 'youtube' && (
                <div>
                  <label className="text-zinc-400 block mb-1">ইউটিউব লিংক বা আইডি:</label>
                  <input
                    type="text"
                    value={editTrackUrl}
                    onChange={(e) => setEditTrackUrl(e.target.value)}
                    className="w-full bg-[#2a2a40] border border-white/10 text-white p-2 rounded-lg outline-none"
                  />
                </div>
              )}
              <div>
                <label className="text-zinc-400 block mb-1">ফোল্ডার:</label>
                <select
                  value={editTrackFolder}
                  onChange={(e) => setEditTrackFolder(e.target.value)}
                  className="w-full bg-[#2a2a40] text-white border border-white/10 p-2 rounded-lg outline-none"
                >
                  {allFolders.map((f) => (
                    <option key={f} value={f}>
                      📁 {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <button
                onClick={() => setEditTrackIndex(null)}
                className="bg-[#2a2a40] text-zinc-300 px-3 py-1.5 rounded-lg text-xs"
              >
                বাতিল
              </button>
              <button
                onClick={handleSaveEditedTrack}
                className="bg-[#00d2ff] hover:bg-[#00b0d6] text-[#12121e] font-bold px-4 py-1.5 rounded-lg text-xs"
              >
                সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
