import React, { useState, useEffect, useRef } from 'react';
import './RSPlayer.css';

interface TrackItem {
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

export const RSPlayerStandalone: React.FC = () => {
  // Playlist State
  const [playlist, setPlaylist] = useState<TrackItem[]>(() => {
    try {
      const saved = localStorage.getItem('rs_custom_playlist');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    const initial: TrackItem[] = [];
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
  const [modalSelectedFolder, setModalSelectedFolder] = useState('');
  const [singleTrackName, setSingleTrackName] = useState('');
  const [singleTrackUrl, setSingleTrackUrl] = useState('');
  const [bulkTrackText, setBulkTrackText] = useState('');

  // Edit Track Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editTrackIndex, setEditTrackIndex] = useState<number | null>(null);
  const [editTrackName, setEditTrackName] = useState('');
  const [editTrackUrl, setEditTrackUrl] = useState('');
  const [editTrackFolder, setEditTrackFolder] = useState('');

  // Audio References
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  // Save state on change
  useEffect(() => {
    try {
      const persistentTracks = playlist.filter((t) => t.type === 'youtube');
      localStorage.setItem('rs_custom_playlist', JSON.stringify(persistentTracks));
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
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      if (audioRef.current) {
        const source = ctx.createMediaElementSource(audioRef.current);
        const gain = ctx.createGain();
        gain.gain.value = volume;
        source.connect(gain);
        gain.connect(ctx.destination);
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
      setIsPlaying((prev) => !prev);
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

  const loadAndPlayTrack = (index: number, autoPlay: boolean = true) => {
    if (playlist.length === 0) return;
    setCurrentIndex(index);
    const track = playlist[index];
    if (track.type === 'youtube') {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(autoPlay);
    } else {
      initAudioContext();
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      if (audioRef.current && track.url) {
        audioRef.current.src = track.url;
        if (autoPlay) {
          audioRef.current.play().catch(() => {});
          setIsPlaying(true);
        } else {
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
      loadAndPlayTrack(nextIdx, true);
      return;
    }
    const nextIdx = (currentIndex + 1) % playlist.length;
    loadAndPlayTrack(nextIdx, true);
  };

  const handlePrev = () => {
    if (playlist.length === 0) return;
    const prevIdx = (currentIndex - 1 + playlist.length) % playlist.length;
    loadAndPlayTrack(prevIdx, true);
  };

  const handleShuffleToggle = () => {
    setIsShuffle((prev) => !prev);
  };

  const handleRepeatToggle = () => {
    if (repeatMode === 'normal') {
      setRepeatMode('repeat-all');
    } else if (repeatMode === 'repeat-all') {
      setRepeatMode('repeat-one');
    } else {
      setRepeatMode('normal');
    }
  };

  const updateVolume = (val: number) => {
    setVolumeState(val);
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = val;
    } else if (audioRef.current) {
      audioRef.current.volume = Math.min(val, 1);
    }
  };

  const handleDeviceAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const newItems: TrackItem[] = files.map((file) => ({
      name: file.name.replace(/\.[^/.]+$/, ''),
      type: 'local',
      folder: 'ডিভাইস অডিও',
      url: URL.createObjectURL(file),
    }));
    const newIdx = playlist.length;
    setPlaylist((prev) => [...prev, ...newItems]);
    loadAndPlayTrack(newIdx, true);
  };

  const deleteTrack = (idx: number) => {
    if (playlist.length <= 1) return;
    if (window.confirm('গানটি মুছে ফেলতে চান?')) {
      const nextList = playlist.filter((_, i) => i !== idx);
      setPlaylist(nextList);
      if (idx === currentIndex) {
        loadAndPlayTrack(0, false);
      } else if (idx < currentIndex) {
        setCurrentIndex((prev) => prev - 1);
      }
    }
  };

  const createNewFolder = () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    if (!customFolders.includes(trimmed)) {
      setCustomFolders((prev) => [...prev, trimmed]);
    }
    setNewFolderName('');
  };

  const renameFolder = (oldName: string) => {
    const newName = window.prompt('ফোল্ডারের নতুন নাম দিন:', oldName);
    if (!newName || newName.trim() === '' || newName.trim() === oldName) return;
    const trimmed = newName.trim();
    setPlaylist((prev) =>
      prev.map((t) => (t.folder === oldName ? { ...t, folder: trimmed } : t))
    );
    setCustomFolders((prev) => prev.map((f) => (f === oldName ? trimmed : f)));
  };

  const deleteFolder = (folderName: string) => {
    if (window.confirm(`"${folderName}" ফোল্ডার এবং এর সব গান মুছে ফেলবেন?`)) {
      const nextList = playlist.filter((t) => t.folder !== folderName);
      setPlaylist(nextList);
      setCustomFolders((prev) => prev.filter((f) => f !== folderName));
      loadAndPlayTrack(0, false);
    }
  };

  const submitNewTracks = () => {
    const folder = modalSelectedFolder || allFolders[0] || 'সাধারণ';
    if (addMode === 'single') {
      const name = singleTrackName.trim();
      const url = singleTrackUrl.trim();
      if (!url) {
        alert('ইউটিউব লিংক দিন!');
        return;
      }
      const ytId = extractYoutubeId(url);
      const newTrack: TrackItem = {
        name: name || 'নতুন গান',
        type: 'youtube',
        id: ytId,
        folder,
      };
      setPlaylist((prev) => [newTrack, ...prev]);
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
      const newItems: TrackItem[] = [];
      lines.forEach((line, idx) => {
        let songName = '';
        let songUrl = line.trim();
        if (line.includes('|')) {
          const parts = line.split('|');
          songName = parts[0].trim();
          songUrl = parts[1].trim();
        }
        const ytId = extractYoutubeId(songUrl);
        if (ytId) {
          newItems.push({
            name: songName || `ট্র্যাক ${idx + 1}`,
            type: 'youtube',
            id: ytId,
            folder,
          });
        }
      });
      setPlaylist((prev) => [...newItems, ...prev]);
      setCurrentIndex(0);
      setIsPlaying(true);
      setBulkTrackText('');
    }
    setIsAddTrackModalOpen(false);
  };

  const openEditModal = (idx: number) => {
    const track = playlist[idx];
    setEditTrackIndex(idx);
    setEditTrackName(track.name);
    setEditTrackUrl(track.id || '');
    setEditTrackFolder(track.folder || 'সাধারণ');
    setIsEditModalOpen(true);
  };

  const saveEditedTrack = () => {
    if (editTrackIndex === null) return;
    const name = editTrackName.trim();
    if (!name) {
      alert('গানের নাম দিন!');
      return;
    }
    const updated = [...playlist];
    const target = { ...updated[editTrackIndex] };
    target.name = name;
    target.folder = editTrackFolder;
    if (target.type === 'youtube' && editTrackUrl.trim()) {
      target.id = extractYoutubeId(editTrackUrl.trim());
    }
    updated[editTrackIndex] = target;
    setPlaylist(updated);
    setIsEditModalOpen(false);
  };

  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (currentTrack && currentTrack.type === 'local' && audioRef.current && duration > 0) {
      const rect = e.currentTarget.getBoundingClientRect();
      const pct = (e.clientX - rect.left) / rect.width;
      audioRef.current.currentTime = duration * pct;
    }
  };

  // Filtered tracks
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
    <div className="rs-player-wrapper">
      <div className="player-container">
        {/* Header */}
        <div className="header">
          <h2>
            <i className="fa-solid fa-music"></i> RS Player
          </h2>
          <div className="top-actions">
            <button className="btn-small" onClick={() => setIsFolderModalOpen(true)}>
              <i className="fa-solid fa-folder-tree"></i> ফোল্ডার
            </button>
            <button
              className="btn-small"
              onClick={() => {
                setModalSelectedFolder(allFolders[0] || 'সাধারণ');
                setIsAddTrackModalOpen(true);
              }}
            >
              <i className="fa-solid fa-plus"></i> ভিডিও যোগ
            </button>
            <label htmlFor="audioFile" className="btn-upload">
              <i className="fa-solid fa-folder-open"></i> ডিভাইস অডিও
            </label>
            <input
              type="file"
              id="audioFile"
              accept="audio/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleDeviceAudioUpload}
            />
          </div>
        </div>

        {/* YouTube Video Container */}
        {currentTrack && currentTrack.type === 'youtube' && !isVideoHidden && (
          <div id="youtubePlayerContainer">
            <iframe
              id="ytIframe"
              src={`https://www.youtube-nocookie.com/embed/${currentTrack.id}?autoplay=${isPlaying ? 1 : 0}&playsinline=1&controls=1&enablejsapi=1&rel=0`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              title={currentTrack.name}
            />
          </div>
        )}

        {/* Audio Visualizer */}
        {(!currentTrack || currentTrack.type === 'local' || isVideoHidden) && (
          <div className="visualizer-box" id="visualizerBox">
            <i
              className={`fa-solid fa-compact-disc spinning-disc ${isPlaying ? 'spinning' : ''}`}
              id="spinningDisc"
            />
            <div className="equalizer-wave">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className={`eq-bar-item ${isPlaying ? 'eq-animated' : ''}`}
                  style={{ animationDelay: `${i * 0.15}s` }}
                />
              ))}
            </div>
            <span style={{ fontSize: '10px', color: '#00d2ff', marginTop: '6px' }}>
              ৩০০% বুস্ট অডিও মোড
            </span>
          </div>
        )}

        {/* Video Actions */}
        {currentTrack && currentTrack.type === 'youtube' && (
          <div className="video-action-bar" id="videoActionBar">
            <button
              id="toggleVideoBtn"
              className="btn-toggle-video"
              onClick={() => setIsVideoHidden((prev) => !prev)}
            >
              {isVideoHidden ? (
                <>
                  <i className="fa-solid fa-eye"></i> ভিডিও দেখান
                </>
              ) : (
                <>
                  <i className="fa-solid fa-eye-slash"></i> ভিডিও হাইড করুন
                </>
              )}
            </button>
            <a
              id="directYtLink"
              href={`https://youtu.be/${currentTrack.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-direct-yt"
            >
              <i className="fa-brands fa-youtube"></i> YouTube-এ চালান
            </a>
          </div>
        )}

        {/* Track Info */}
        <div className="track-info">
          <div className="track-title" id="trackTitle">
            {currentTrack ? currentTrack.name : 'গান লোড হচ্ছে...'}
          </div>
          <div className="track-artist" id="trackArtist">
            ফোল্ডার: {currentTrack ? currentTrack.folder || 'সাধারণ' : 'সাধারণ'}
          </div>
        </div>

        {/* Progress Bar & Timer */}
        <div
          className="progress-container"
          id="progressContainer"
          onClick={handleProgressBarClick}
        >
          <div
            className="progress"
            id="progressBar"
            style={{
              width:
                duration > 0 && currentTrack?.type === 'local'
                  ? `${(currentTime / duration) * 100}%`
                  : isPlaying
                  ? '100%'
                  : '0%',
            }}
          />
        </div>
        <div className="time-info">
          <span id="currentTime">
            {currentTrack?.type === 'local' ? formatTime(currentTime) : isPlaying ? 'PLAYING' : '00:00'}
          </span>
          <span id="duration">
            {currentTrack?.type === 'local' ? formatTime(duration) : 'LIVE/YT'}
          </span>
        </div>

        {/* Controls */}
        <div className="controls">
          <button
            id="shuffleBtn"
            title="শাফল"
            className={isShuffle ? 'active-mode' : ''}
            onClick={handleShuffleToggle}
          >
            <i className="fa-solid fa-shuffle"></i>
          </button>
          <button id="prevBtn" title="পূর্ববর্তী" onClick={handlePrev}>
            <i className="fa-solid fa-backward-step"></i>
          </button>
          <button
            id="playPauseBtn"
            className="play-pause-btn"
            title="প্লে/পজ"
            onClick={handlePlayPause}
          >
            <i
              className={`fa-solid ${isPlaying ? 'fa-pause' : 'fa-play'}`}
              id="playIcon"
            />
          </button>
          <button id="nextBtn" title="পরবর্তী" onClick={handleNext}>
            <i className="fa-solid fa-forward-step"></i>
          </button>
          <button
            id="repeatBtn"
            title="রিপিট"
            className={repeatMode !== 'normal' ? 'active-mode' : ''}
            onClick={handleRepeatToggle}
          >
            {repeatMode === 'repeat-one' ? (
              <i className="fa-solid fa-1"></i>
            ) : (
              <i className="fa-solid fa-repeat"></i>
            )}
          </button>
        </div>

        {/* 300% Sound Boost Slider */}
        <div className="volume-box">
          <div className="volume-header">
            <span>
              <i className="fa-solid fa-volume-high"></i> ভলিউম (সাউন্ড বুস্ট)
            </span>
            <span id="volumeText">{Math.round(volume * 100)}%</span>
          </div>
          <div className="volume-container">
            <i className="fa-solid fa-volume-low" style={{ color: '#888' }}></i>
            <input
              type="range"
              className="volume-slider"
              id="volumeSlider"
              min="0"
              max="3"
              step="0.05"
              value={volume}
              onChange={(e) => updateVolume(parseFloat(e.target.value))}
            />
            <i className="fa-solid fa-volume-high" style={{ color: '#888' }}></i>
          </div>
          <div className="preset-buttons">
            {[0, 0.5, 1, 2, 3].map((val) => (
              <button
                key={val}
                className={`preset-btn ${volume === val ? 'active' : ''}`}
                onClick={() => updateVolume(val)}
              >
                {val === 0
                  ? '০%'
                  : val === 0.5
                  ? '৫০%'
                  : val === 1
                  ? '১০০%'
                  : val === 2
                  ? '২০০%'
                  : '৩০০% বুস্ট'}
              </button>
            ))}
          </div>
        </div>

        {/* Filter & Search */}
        <div className="filter-section">
          <div className="search-box">
            <i className="fa-solid fa-magnifying-glass"></i>
            <input
              type="text"
              id="searchInput"
              className="search-input"
              placeholder="গান বা ফোল্ডার খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="folder-row">
            <select
              id="folderSelect"
              className="folder-select"
              value={currentFilter}
              onChange={(e) => setCurrentFilter(e.target.value)}
            >
              <option value="all">📁 সব ফোল্ডার ({playlist.length})</option>
              {allFolders.map((f) => {
                const count = playlist.filter((t) => t.folder === f).length;
                return (
                  <option key={f} value={f}>
                    📁 {f} ({count})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Playlist */}
        <div className="playlist-container" id="playlist">
          {Object.keys(groupedTracks).length === 0 ? (
            <div style={{ textAlign: 'center', padding: '15px', color: '#888', fontSize: '12px' }}>
              কোনো গান পাওয়া যায়নি
            </div>
          ) : (
            Object.entries(groupedTracks).map(([folderName, tracks]) => (
              <div key={folderName}>
                <div className="category-heading">
                  <span>
                    <i className="fa-solid fa-folder" style={{ color: '#00d2ff', marginRight: '4px' }}></i>
                    {folderName}
                  </span>
                  <span style={{ fontSize: '10px', color: '#888' }}>{tracks.length} টি গান</span>
                </div>
                {tracks.map((track) => {
                  const isActive = track.originalIndex === currentIndex;
                  return (
                    <div
                      key={track.originalIndex}
                      className={`playlist-item ${isActive ? 'active' : ''}`}
                      onClick={() => loadAndPlayTrack(track.originalIndex, true)}
                    >
                      <div className="track-left">
                        <i
                          className={`fa-solid ${
                            track.type === 'youtube' ? 'fa-brands fa-youtube' : 'fa-music'
                          }`}
                          style={{ fontSize: '12px' }}
                        ></i>
                        <span>{track.name}</span>
                      </div>
                      <div className="track-right">
                        <span className="badge">
                          {track.type === 'youtube' ? 'ইউটিউব' : 'লোকাল'}
                        </span>
                        <button
                          className="btn-icon-action"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(track.originalIndex);
                          }}
                          title="এডিট"
                        >
                          <i className="fa-solid fa-pen"></i>
                        </button>
                        <button
                          className="btn-icon-action"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteTrack(track.originalIndex);
                          }}
                          title="মুছুন"
                        >
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Hidden Audio Player for Local Tracks */}
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        preload="auto"
        style={{ display: 'none' }}
        onTimeUpdate={() => {
          if (audioRef.current && currentTrack?.type === 'local') {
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

      {/* Folder Modal */}
      {isFolderModalOpen && (
        <div className="modal-overlay" id="folderModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-folder-tree"></i> ফোল্ডার ম্যানেজার
              </h3>
              <button className="modal-close" onClick={() => setIsFolderModalOpen(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', gap: '6px', marginBottom: '12px' }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="নতুন ফোল্ডারের নাম..."
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') createNewFolder();
                  }}
                />
                <button
                  className="btn-submit"
                  style={{ whiteSpace: 'nowrap' }}
                  onClick={createNewFolder}
                >
                  তৈরি করুন
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {allFolders.map((f) => {
                  const count = playlist.filter((t) => t.folder === f).length;
                  return (
                    <div
                      key={f}
                      style={{
                        background: '#27273c',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '12px',
                      }}
                    >
                      <div>
                        <strong style={{ color: '#00d2ff' }}>📁 {f}</strong>{' '}
                        <span style={{ fontSize: '10px', color: '#888' }}>({count})</span>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          className="btn-icon-action"
                          onClick={() => renameFolder(f)}
                          title="রিনেম"
                        >
                          <i className="fa-solid fa-pen"></i>
                        </button>
                        <button
                          className="btn-icon-action"
                          onClick={() => deleteFolder(f)}
                          title="মুছুন"
                        >
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setIsFolderModalOpen(false)}>
                সম্পন্ন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Track Modal */}
      {isAddTrackModalOpen && (
        <div className="modal-overlay" id="addTrackModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-brands fa-youtube" style={{ color: 'red' }}></i> ভিডিও / গান যোগ করুন
              </h3>
              <button className="modal-close" onClick={() => setIsAddTrackModalOpen(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>ফোল্ডার নির্বাচন:</label>
                <select
                  className="form-control"
                  value={modalSelectedFolder}
                  onChange={(e) => setModalSelectedFolder(e.target.value)}
                >
                  {allFolders.map((f) => (
                    <option key={f} value={f}>
                      📁 {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                  <button
                    type="button"
                    className="btn-small"
                    style={{
                      background: addMode === 'single' ? '#00d2ff' : '#2a2a40',
                      color: addMode === 'single' ? '#12121e' : '#00d2ff',
                    }}
                    onClick={() => setAddMode('single')}
                  >
                    একটি ভিডিও
                  </button>
                  <button
                    type="button"
                    className="btn-small"
                    style={{
                      background: addMode === 'bulk' ? '#00d2ff' : '#2a2a40',
                      color: addMode === 'bulk' ? '#12121e' : '#00d2ff',
                    }}
                    onClick={() => setAddMode('bulk')}
                  >
                    বাল্ক পেস্ট (একাধিক)
                  </button>
                </div>
              </div>

              {addMode === 'single' ? (
                <div>
                  <div className="form-group">
                    <label>গানের নাম:</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="গানের নাম..."
                      value={singleTrackName}
                      onChange={(e) => setSingleTrackName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label>ইউটিউব লিংক বা আইডি:</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="https://youtu.be/... বা ভিডিও আইডি"
                      value={singleTrackUrl}
                      onChange={(e) => setSingleTrackUrl(e.target.value)}
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <div className="form-group">
                    <label>প্রতি লাইনে লিংক পেস্ট করুন (ঐচ্ছিক: নাম | লিংক):</label>
                    <textarea
                      className="form-control"
                      rows={5}
                      placeholder={`গান ১ | https://youtu.be/jTtdGFSoIZQ\nhttps://youtu.be/9akswVbHh28`}
                      value={bulkTrackText}
                      onChange={(e) => setBulkTrackText(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setIsAddTrackModalOpen(false)}>
                বাতিল
              </button>
              <button className="btn-submit" onClick={submitNewTracks}>
                যোগ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Track Modal */}
      {isEditModalOpen && (
        <div className="modal-overlay" id="editTrackModal">
          <div className="modal-card">
            <div className="modal-header">
              <h3>
                <i className="fa-solid fa-pen-to-square"></i> গান / ভিডিও এডিট করুন
              </h3>
              <button className="modal-close" onClick={() => setIsEditModalOpen(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>গানের নাম:</label>
                <input
                  type="text"
                  className="form-control"
                  value={editTrackName}
                  onChange={(e) => setEditTrackName(e.target.value)}
                />
              </div>
              {editTrackIndex !== null && playlist[editTrackIndex]?.type === 'youtube' && (
                <div className="form-group">
                  <label>ইউটিউব লিংক বা আইডি:</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editTrackUrl}
                    onChange={(e) => setEditTrackUrl(e.target.value)}
                  />
                </div>
              )}
              <div className="form-group">
                <label>ফোল্ডার:</label>
                <select
                  className="form-control"
                  value={editTrackFolder}
                  onChange={(e) => setEditTrackFolder(e.target.value)}
                >
                  {allFolders.map((f) => (
                    <option key={f} value={f}>
                      📁 {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setIsEditModalOpen(false)}>
                বাতিল
              </button>
              <button className="btn-submit" onClick={saveEditedTrack}>
                সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
