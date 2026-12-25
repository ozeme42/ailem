import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Film,
  Minus,
  MoreHorizontal,
  Play,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NewVideoForm, { NewVideoData } from '../components/NewVideoForm';
import {
  Chip,
  HeaderAction,
  ScreenHeader,
  SegmentedControl,
  TextField,
} from '../components/ui';
import { useAppTheme } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import { Video as VideoType } from '../lib/data';
import {
  addVideo,
  deleteTag,
  deleteVideo,
  onTagsUpdate,
  onVideosUpdate,
  updateTags,
  updateVideo,
} from '../lib/dataService';

type StatusTab = 'all' | 'watching' | 'completed';

const extractYouTubeId = (rawUrl?: string): string | null => {
  if (!rawUrl) return null;
  try {
    const match = rawUrl.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/
    );
    return match ? match[1] : null;
  } catch {
    return null;
  }
};

const cleanUndefined = <T extends Record<string, any>>(obj: T): T => {
  const result: Record<string, any> = {};
  for (const key of Object.keys(obj)) {
    if (obj[key] !== undefined) {
      result[key] = obj[key];
    }
  }
  return result as T;
};

export default function VideosScreen() {
  const router = useRouter();
  const { theme, isDark, colors } = useAppTheme();
  const { familyMembers } = useAuth();

  const palette = {
    bg: theme.bg,
    surface: theme.card,
    surfaceSubtle: theme.cardSubtle,
    border: theme.cardBorder,
    text: theme.textPrimary,
    muted: theme.textMuted,
    subtle: theme.textMuted,
    accent: colors.primary,
    accentSoft: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)',
    violet: colors.primaryDark,
    violetSoft: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)',
    violetText: isDark ? '#a5b4fc' : colors.primaryDark,
    emerald: theme.semantic.success,
    emeraldBg: isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.1)',
    danger: theme.semantic.danger,
    dangerBg: isDark ? 'rgba(239,68,68,0.14)' : 'rgba(239,68,68,0.08)',
  };

  // Core data
  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [videos, setVideos] = useState<VideoType[]>([]);
  const [loading, setLoading] = useState(true);
  const [storedShelves, setStoredShelves] = useState<string[]>([]);

  // Member scope & filters
  const [selectedMemberId, setSelectedMemberId] = useState<string>('shared');
  const [memberReady, setMemberReady] = useState(false);
  const didInitScopeRef = useRef(false);

  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & sheets
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoType | null>(null);
  const [quickPickerVideo, setQuickPickerVideo] = useState<VideoType | null>(null);
  const [actionVideo, setActionVideo] = useState<VideoType | null>(null);
  const [isShelfModalOpen, setIsShelfModalOpen] = useState(false);
  const [shelfNameInput, setShelfNameInput] = useState('');
  const [editingShelfName, setEditingShelfName] = useState<string | null>(null);
  const [shelfSaving, setShelfSaving] = useState(false);

  useEffect(() => {
    let unsub: any;
    let unsubTags: any;
    try {
      unsub = onVideosUpdate((data: VideoType[]) => {
        setVideos(data);
        setLoading(false);
      });
      unsubTags = onTagsUpdate('videoTags', (tags) => {
        setStoredShelves(Array.isArray(tags) ? tags : []);
      });
    } catch {
      setLoading(false);
    }
    return () => {
      if (typeof unsub === 'function') unsub();
      if (typeof unsubTags === 'function') unsubTags();
    };
  }, []);

  const resolveVideoScope = useCallback(
    (v: VideoType): string => {
      if (!v.assigneeId || v.assigneeId === 'shared') return 'shared';
      const target = String(v.assigneeId);
      const found = familyMembers.find(
        (m) => String(m.id) === target || ((m as any).uid && String((m as any).uid) === target)
      );
      return found ? found.id : 'shared';
    },
    [familyMembers]
  );

  useEffect(() => {
    if (loading || didInitScopeRef.current) return;
    didInitScopeRef.current = true;
    let active = true;

    AsyncStorage.getItem('@videos_selected_member')
      .then((saved) => {
        if (!active) return;
        if (saved && (saved === 'shared' || familyMembers.some((m) => m.id === saved))) {
          setSelectedMemberId(saved);
          setMemberReady(true);
          return;
        }
        const firstWithData = familyMembers.find((m) =>
          videos.some((v) => resolveVideoScope(v) === m.id)
        );
        const hasShared = videos.some((v) => resolveVideoScope(v) === 'shared');
        if (firstWithData) setSelectedMemberId(firstWithData.id);
        else if (hasShared) setSelectedMemberId('shared');
        else setSelectedMemberId(familyMembers[0]?.id || 'shared');
        setMemberReady(true);
      })
      .catch(() => {
        if (!active) return;
        setSelectedMemberId(familyMembers[0]?.id || 'shared');
        setMemberReady(true);
      });

    return () => {
      active = false;
    };
  }, [loading, familyMembers, videos, resolveVideoScope]);

  const handleSelectMember = (scopeId: string) => {
    setSelectedMemberId(scopeId);
    setSelectedTag('all');
    setSearchQuery('');
    AsyncStorage.setItem('@videos_selected_member', scopeId).catch(() => {});
  };

  // Counts per member pill
  const scopeCounts = useMemo(() => {
    const map: Record<string, number> = { shared: 0 };
    for (const m of familyMembers) map[m.id] = 0;
    for (const v of videos) {
      const sc = resolveVideoScope(v);
      map[sc] = (map[sc] || 0) + 1;
    }
    return map;
  }, [videos, familyMembers, resolveVideoScope]);

  const memberVideos = useMemo(
    () => videos.filter((v) => resolveVideoScope(v) === selectedMemberId),
    [videos, resolveVideoScope, selectedMemberId]
  );

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const v of memberVideos) {
      if (v.tags && v.tags.length > 0) {
        v.tags.forEach((t) => tagSet.add(t));
      } else {
        tagSet.add('Genel');
      }
    }
    return Array.from(tagSet).sort((a, b) => {
      if (a === 'Genel') return 1;
      if (b === 'Genel') return -1;
      return a.localeCompare(b);
    });
  }, [memberVideos]);

  /** Ailedeki tüm raflar: kayıtlı raflar + videolarda geçen etiketler */
  const allShelves = useMemo(() => {
    const set = new Set<string>(storedShelves.filter((s) => s && s.trim()));
    videos.forEach((v) => (v.tags || []).forEach((t) => t && set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
  }, [storedShelves, videos]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memberVideos
      .filter((v) => {
        const total = Math.max(1, v.totalVideos || 1);
        const done = Math.min(total, v.completedVideos || 0);
        const isDone = done >= total;

        if (statusTab === 'watching' && isDone) return false;
        if (statusTab === 'completed' && !isDone) return false;

        if (selectedTag !== 'all') {
          const tags = v.tags && v.tags.length > 0 ? v.tags : ['Genel'];
          if (!tags.includes(selectedTag)) return false;
        }

        if (q) {
          const matchesTitle = (v.title || '').toLowerCase().includes(q);
          const matchesTags = (v.tags || []).some((t) => t.toLowerCase().includes(q));
          if (!matchesTitle && !matchesTags) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const aDone = (a.completedVideos || 0) >= Math.max(1, a.totalVideos || 1) ? 1 : 0;
        const bDone = (b.completedVideos || 0) >= Math.max(1, b.totalVideos || 1) ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
  }, [memberVideos, statusTab, selectedTag, searchQuery]);

  const heroStats = useMemo(() => {
    const totalLists = memberVideos.length;
    const totalEpisodes = memberVideos.reduce((sum, v) => sum + Math.max(1, v.totalVideos || 1), 0);
    const watchedEpisodes = memberVideos.reduce(
      (sum, v) => sum + Math.min(Math.max(1, v.totalVideos || 1), v.completedVideos || 0),
      0
    );
    const completedLists = memberVideos.filter(
      (v) => (v.completedVideos || 0) >= Math.max(1, v.totalVideos || 1)
    ).length;
    const percent =
      totalEpisodes > 0 ? Math.round((watchedEpisodes / totalEpisodes) * 100) : 0;
    return { totalLists, totalEpisodes, watchedEpisodes, completedLists, percent };
  }, [memberVideos]);

  // CRUD
  const handleSaveVideo = async (data: NewVideoData) => {
    try {
      const payload = cleanUndefined({
        title: data.title,
        totalVideos: data.totalVideos,
        url: data.url || '',
        tags: data.tags,
        assigneeId: data.assigneeId,
        platform: data.platform,
        thumbnail: (() => {
          const ytId = extractYouTubeId(data.url);
          return ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : undefined;
        })(),
      });

      // Raf listesini web ile aynı şekilde kalıcı tut
      const mergedShelves = Array.from(new Set([...storedShelves, ...(data.tags || [])]));
      await updateTags('videoTags', mergedShelves).catch(() => {});

      if (editingVideo) {
        const clampedCompleted = Math.min(
          editingVideo.completedVideos || 0,
          Math.max(1, data.totalVideos)
        );
        await updateVideo(editingVideo.id, {
          ...payload,
          completedVideos: clampedCompleted,
        });
      } else {
        await addVideo({
          ...payload,
          completedVideos: 0,
        });
      }
      setIsFormOpen(false);
      setEditingVideo(null);
    } catch (e) {
      console.warn('Video save error:', e);
      notify('Hata', 'Video kaydedilirken bir sorun oluştu.');
    }
  };

  const openShelfModal = (shelf?: string) => {
    setEditingShelfName(shelf || null);
    setShelfNameInput(shelf || '');
    setIsShelfModalOpen(true);
  };

  const closeShelfModal = () => {
    setIsShelfModalOpen(false);
    setEditingShelfName(null);
    setShelfNameInput('');
  };

  const handleSaveShelf = async () => {
    const clean = shelfNameInput.trim();
    if (!clean) {
      notify('Eksik Bilgi', 'Raf adı boş olamaz.');
      return;
    }
    const existing = new Set(allShelves);
    if (editingShelfName) {
      if (clean !== editingShelfName && existing.has(clean)) {
        notify('Tekrar Eden Raf', 'Bu isimde bir raf zaten var.');
        return;
      }
      setShelfSaving(true);
      try {
        const nextShelves = allShelves.map((s) => (s === editingShelfName ? clean : s));
        await updateTags('videoTags', nextShelves);
        const affected = videos.filter((v) => (v.tags || []).includes(editingShelfName));
        for (const v of affected) {
          const nextTags = Array.from(
            new Set((v.tags || []).map((t) => (t === editingShelfName ? clean : t)))
          );
          await updateVideo(v.id, { tags: nextTags });
        }
        if (selectedTag === editingShelfName) setSelectedTag(clean);
        closeShelfModal();
      } catch (e) {
        console.warn('Shelf rename error:', e);
        notify('Hata', 'Raf güncellenemedi.');
      } finally {
        setShelfSaving(false);
      }
      return;
    }

    if (existing.has(clean)) {
      notify('Tekrar Eden Raf', 'Bu isimde bir raf zaten var.');
      return;
    }
    setShelfSaving(true);
    try {
      await updateTags('videoTags', [...allShelves, clean]);
      closeShelfModal();
    } catch (e) {
      console.warn('Shelf create error:', e);
      notify('Hata', 'Raf eklenemedi.');
    } finally {
      setShelfSaving(false);
    }
  };

  const deleteShelfNow = async (shelf: string) => {
    try {
      await updateTags(
        'videoTags',
        allShelves.filter((s) => s !== shelf)
      ).catch(() => {});
      await deleteTag('videoTags', shelf, 'video').catch(() => {});
      const affected = videos.filter((v) => (v.tags || []).includes(shelf));
      for (const v of affected) {
        const nextTags = (v.tags || []).filter((t) => t !== shelf);
        await updateVideo(v.id, { tags: nextTags.length ? nextTags : ['Genel'] });
      }
      if (selectedTag === shelf) setSelectedTag('all');
      if (editingShelfName === shelf) closeShelfModal();
    } catch (e) {
      console.warn('Shelf delete error:', e);
      notify('Hata', 'Raf silinemedi.');
    }
  };

  const handleDeleteShelf = (shelf: string) => {
    const message = `"${shelf}" rafı silinsin mi? Bu raftaki videoların etiketi kaldırılır.`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void deleteShelfNow(shelf);
      return;
    }
    Alert.alert('Rafı Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void deleteShelfNow(shelf); } },
    ]);
  };

  const handleUpdateProgress = async (video: VideoType, nextVal: number) => {
    const total = Math.max(1, video.totalVideos || 1);
    const clamped = Math.max(0, Math.min(total, nextVal));
    try {
      await updateVideo(video.id, { completedVideos: clamped });
    } catch {
      notify('Hata', 'İlerleme güncellenemedi.');
    }
  };

  const handleMoveMember = async (video: VideoType, newMemberId: string) => {
    try {
      await updateVideo(video.id, { assigneeId: newMemberId });
      setActionVideo(null);
    } catch {
      notify('Hata', 'Video aktarılamadı.');
    }
  };

  const confirmDeleteVideo = (video: VideoType) => {
    const runDelete = async () => {
      try {
        await deleteVideo(video.id);
        setActionVideo(null);
      } catch {
        notify('Hata', 'Video silinemedi.');
      }
    };
    const message = `"${video.title}" izleme listesinden silinsin mi?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Videoyu Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const openVideoLink = (rawUrl?: string) => {
    if (!rawUrl) return;
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    Linking.openURL(normalized).catch(() => {
      notify('Açılamadı', 'Video bağlantısı açılamadı.');
    });
  };

  const renderVideoCard = (video: VideoType) => {
    const total = Math.max(1, video.totalVideos || 1);
    const completed = Math.min(total, video.completedVideos || 0);
    const isCompleted = completed >= total;
    const pct = Math.round((completed / total) * 100);
    const ytId = extractYouTubeId(video.url);
    const thumbUrl = video.thumbnail || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null);
    const tags = video.tags && video.tags.length > 0 ? video.tags : [];

    return (
      <TouchableOpacity
        key={video.id}
        activeOpacity={0.92}
        onPress={() => setQuickPickerVideo(video)}
        onLongPress={() => setActionVideo(video)}
        style={[
          styles.vCard,
          {
            backgroundColor: palette.surface,
            borderColor: isCompleted ? 'rgba(16,185,129,0.45)' : palette.border,
          },
        ]}
      >
        {/* Thumbnail Preview if available */}
        {thumbUrl ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => openVideoLink(video.url)}
            style={styles.vThumbWrap}
          >
            <Image source={{ uri: thumbUrl }} style={styles.vThumbImage} />
            <LinearGradient
              colors={['rgba(15,23,42,0.0)', 'rgba(15,23,42,0.82)']}
              start={{ x: 0, y: 0.35 }}
              end={{ x: 0, y: 1 }}
              style={styles.vThumbGradient}
            />
            <View style={styles.vPlatformBadge}>
              <Text style={styles.vPlatformText}>
                {video.platform === 'YouTube' ? '▶ YouTube' : video.platform || 'Video'}
              </Text>
            </View>
            {isCompleted ? (
              <LinearGradient
                colors={['#34d399', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.vDoneBadge}
              >
                <CheckCircle2 size={13} color="#FFFFFF" />
                <Text style={styles.vDoneText}>Tamamlandı</Text>
              </LinearGradient>
            ) : null}
            <View style={styles.vPlayPill}>
              <Play size={13} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.vPlayPillText}>İzle</Text>
            </View>
            <View style={styles.vThumbCount}>
              <Film size={11.5} color="#FFFFFF" />
              <Text style={styles.vThumbCountText}>
                {completed}/{total} bölüm
              </Text>
            </View>
          </TouchableOpacity>
        ) : null}

        <View style={styles.vCardBody}>
          {/* Header Row */}
          <View style={styles.vCardTopRow}>
            {!thumbUrl ? (
              <LinearGradient
                colors={
                  isCompleted
                    ? ['#34d399', '#059669']
                    : video.platform === 'YouTube'
                    ? ['#fb7185', '#e11d48']
                    : ['#c084fc', '#7c3aed']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.vIconTile}
              >
                {isCompleted ? (
                  <CheckCircle2 size={20} color="#FFFFFF" />
                ) : video.platform === 'YouTube' ? (
                  <Play size={19} color="#FFFFFF" fill="#FFFFFF" />
                ) : (
                  <PlayCircle size={20} color="#FFFFFF" />
                )}
              </LinearGradient>
            ) : null}

            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[styles.vTitle, { color: palette.text }]} numberOfLines={2}>
                {video.title}
              </Text>

              {tags.length > 0 || (isCompleted && !thumbUrl) ? (
                <View style={styles.tagsRow}>
                  {isCompleted && !thumbUrl ? (
                    <View style={[styles.vTag, { backgroundColor: palette.emeraldBg }]}>
                      <Text style={[styles.vTagText, { color: palette.emerald }]}>
                        Tamamlandı ✓
                      </Text>
                    </View>
                  ) : null}
                  {tags.map((tag) => (
                    <View
                      key={tag}
                      style={[styles.vTag, { backgroundColor: palette.violetSoft }]}
                    >
                      <Text style={[styles.vTagText, { color: palette.violetText }]}>
                        {tag}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            {video.url && !thumbUrl ? (
              <TouchableOpacity
                onPress={() => openVideoLink(video.url)}
                style={[
                  styles.vSmallIconBtn,
                  { backgroundColor: palette.accentSoft },
                ]}
              >
                <ExternalLink size={15} color={palette.accent} />
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={() => setActionVideo(video)}
              hitSlop={8}
              style={[
                styles.vSmallIconBtn,
                { backgroundColor: palette.surfaceSubtle },
              ]}
            >
              <MoreHorizontal size={17} color={palette.muted} />
            </TouchableOpacity>
          </View>

          {/* Progress Bar & Stepper Controls */}
          <View style={styles.vProgressRow}>
            <TouchableOpacity
              onPress={() => handleUpdateProgress(video, completed - 1)}
              disabled={completed <= 0}
              style={[
                styles.vStepBtn,
                {
                  backgroundColor: palette.surfaceSubtle,
                  borderColor: palette.border,
                  opacity: completed <= 0 ? 0.38 : 1,
                },
              ]}
            >
              <Minus size={16} color={palette.text} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.78}
              onPress={() => setQuickPickerVideo(video)}
              style={[
                styles.vProgressBox,
                {
                  backgroundColor: isCompleted
                    ? isDark
                      ? 'rgba(16,185,129,0.12)'
                      : '#ECFDF5'
                    : palette.surfaceSubtle,
                  borderColor: isCompleted
                    ? isDark
                      ? 'rgba(16,185,129,0.26)'
                      : '#A7F3D0'
                    : palette.border,
                },
              ]}
            >
              <View style={styles.vProgressLabels}>
                <Text style={[styles.vProgressCount, { color: palette.text }]}>
                  {completed} / {total} bölüm
                </Text>
                <Text
                  style={[
                    styles.vProgressPct,
                    { color: isCompleted ? palette.emerald : palette.accent },
                  ]}
                >
                  %{pct}
                </Text>
              </View>
              <View
                style={[
                  styles.vProgressTrack,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)' },
                ]}
              >
                <LinearGradient
                  colors={
                    isCompleted
                      ? ['#34d399', '#059669']
                      : ['#fb7185', '#a855f7', '#6366f1']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.vProgressFill, { width: `${pct}%` }]}
                />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleUpdateProgress(video, completed + 1)}
              disabled={isCompleted}
              activeOpacity={0.85}
              style={{ borderRadius: 14, overflow: 'hidden' }}
            >
              {isCompleted ? (
                <View
                  style={[
                    styles.vStepBtn,
                    {
                      backgroundColor: palette.emeraldBg,
                      borderColor: 'rgba(16,185,129,0.3)',
                    },
                  ]}
                >
                  <Check size={16} color={palette.emerald} />
                </View>
              ) : (
                <LinearGradient
                  colors={['#e11d48', '#9333ea', '#4f46e5']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.vStepBtn}
                >
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.6} />
                </LinearGradient>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading || !memberReady) {
    return (
      <SafeAreaView style={[styles.centerWrap, { backgroundColor: palette.bg }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={palette.accent} />
        <Text style={[styles.loaderText, { color: palette.muted }]}>Videolar yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  const activeMemberObj = familyMembers.find((m) => m.id === selectedMemberId);
  const activeScopeLabel =
    selectedMemberId === 'shared' ? 'Ortak' : activeMemberObj?.name || 'İzleme Listesi';
  const completedTabCount = memberVideos.filter(
    (v) => (v.completedVideos || 0) >= Math.max(1, v.totalVideos || 1)
  ).length;
  const watchingTabCount = Math.max(0, memberVideos.length - completedTabCount);

  return (
    <View style={[styles.safe, { backgroundColor: palette.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <ScreenHeader
        title="Videolar"
        subtitle={`${activeScopeLabel} • ${heroStats.totalLists} liste • %${heroStats.percent} izlendi`}
        icon={<Play size={19} color="#FFFFFF" />}
        iconColors={['#6366f1', '#7c3aed']}
        onBack={() => router.back()}
        right={
          <>
            <HeaderAction
              onPress={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchQuery('');
              }}
              label={searchOpen ? 'Aramayı kapat' : 'Videolarda ara'}
              tint={colors.primary}
              variant={searchOpen ? 'solid' : 'soft'}
            >
              {searchOpen ? (
                <X size={18} color="#FFFFFF" />
              ) : (
                <Search size={18} color={colors.primary} />
              )}
            </HeaderAction>
            <HeaderAction
              onPress={() => {
                setEditingVideo(null);
                setIsFormOpen(true);
              }}
              label="Yeni video ekle"
              tint={colors.primary}
              variant="solid"
            >
              <Plus size={19} color="#FFFFFF" />
            </HeaderAction>
          </>
        }
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
        >
          {familyMembers.map((m) => (
            <Chip
              key={m.id}
              label={`${m.name} (${scopeCounts[m.id] || 0})`}
              active={selectedMemberId === m.id}
              color={m.color || colors.primary}
              onPress={() => handleSelectMember(m.id)}
            />
          ))}
          {scopeCounts.shared > 0 || familyMembers.length === 0 || selectedMemberId === 'shared' ? (
            <Chip
              label={`Ortak (${scopeCounts.shared || 0})`}
              active={selectedMemberId === 'shared'}
              color={colors.primary}
              onPress={() => handleSelectMember('shared')}
            />
          ) : null}
        </ScrollView>
      </ScreenHeader>

      {/* Expandable Search */}
      {searchOpen ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <TextField
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Video veya kategori ara..."
            icon={<Search size={16} color={theme.textMuted} />}
            right={
              searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8} accessibilityLabel="Aramayı temizle">
                  <X size={16} color={theme.textMuted} />
                </TouchableOpacity>
              ) : null
            }
            autoFocus
            containerStyle={{ marginBottom: 0 }}
          />
        </View>
      ) : null}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.mainScroll}
      >
        {/* İzleme Takibi */}
        <LinearGradient
          colors={isDark ? ['#312e81', '#4c1d95'] : ['#6366f1', '#7c3aed']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadge}>
              <Sparkles size={12} color="#FDE68A" />
              <Text style={styles.heroBadgeText} numberOfLines={1}>
                {activeScopeLabel.toUpperCase()} • İZLEME TAKİBİ
              </Text>
            </View>
            <View style={styles.heroPctBadge}>
              <Text style={styles.heroPctText}>%{heroStats.percent}</Text>
            </View>
          </View>

          <View style={styles.heroBarTrack}>
            <View style={[styles.heroBarFill, { width: `${heroStats.percent}%` }]} />
          </View>

          <View style={styles.heroStatsRow}>
            {[
              { value: `${heroStats.totalLists}`, label: 'Liste' },
              { value: `${heroStats.watchedEpisodes}/${heroStats.totalEpisodes}`, label: 'Bölüm' },
              { value: `${heroStats.completedLists}`, label: 'Bitti' },
            ].map((s) => (
              <View key={s.label} style={styles.heroStatPill}>
                <Text style={styles.heroStatValue}>{s.value}</Text>
                <Text style={styles.heroStatLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* Durum Sekmeleri */}
        <SegmentedControl
          options={[
            { key: 'all' as StatusTab, label: `Tümü (${memberVideos.length})` },
            { key: 'watching' as StatusTab, label: `İzleniyor (${watchingTabCount})` },
            { key: 'completed' as StatusTab, label: `Tamamlanan (${completedTabCount})` },
          ]}
          value={statusTab}
          onChange={setStatusTab}
        />

        {/* Shelf Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -18 }}
          contentContainerStyle={styles.filterStrip}
        >
          <Chip
            label="Tüm Raflar"
            emoji="🎬"
            active={selectedTag === 'all'}
            color={colors.primary}
            onPress={() => setSelectedTag('all')}
          />

          {availableTags.map((tag) => {
            const active = selectedTag === tag;
            const tagCount = memberVideos.filter((v) =>
              (v.tags && v.tags.length > 0 ? v.tags : ['Genel']).includes(tag)
            ).length;
            return (
              <Chip
                key={tag}
                label={`${tag} (${tagCount})`}
                active={active}
                color={colors.primary}
                onPress={() => setSelectedTag(active ? 'all' : tag)}
                onLongPress={() => openShelfModal(tag)}
              />
            );
          })}

          <Chip
            label="Rafları Yönet"
            emoji="⚙️"
            color={colors.primary}
            onPress={() => openShelfModal()}
            style={{ backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.1)' }}
          />
        </ScrollView>

        {/* Video List */}
        {filteredVideos.length === 0 ? (
          <View
            style={[
              styles.vEmptyCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <LinearGradient
              colors={['#f43f5e', '#a855f7', '#4f46e5']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.vEmptyIcon}
            >
              <Film size={30} color="#FFFFFF" />
            </LinearGradient>
            <Text style={[styles.vEmptyTitle, { color: palette.text }]}>
              {memberVideos.length === 0
                ? 'Henüz video listesi yok'
                : 'Eşleşen video bulunamadı'}
            </Text>
            <Text style={[styles.vEmptySub, { color: palette.muted }]}>
              {memberVideos.length === 0
                ? 'İzlemek istediğiniz dersleri, serileri veya videoları buraya ekleyin; bölüm bölüm ilerleyin.'
                : 'Arama veya filtreleri temizleyerek tüm videoları görebilirsiniz.'}
            </Text>
            {memberVideos.length === 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setEditingVideo(null);
                  setIsFormOpen(true);
                }}
                activeOpacity={0.85}
                style={{ marginTop: 8, borderRadius: 15, overflow: 'hidden' }}
              >
                <LinearGradient
                  colors={['#e11d48', '#9333ea', '#4f46e5']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 18,
                    paddingVertical: 12,
                  }}
                >
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.6} />
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                    Yeni Video Ekle
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => {
                  setStatusTab('all');
                  setSelectedTag('all');
                  setSearchQuery('');
                }}
                activeOpacity={0.85}
                style={{
                  marginTop: 6,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: palette.violetSoft,
                }}
              >
                <Text style={{ color: palette.violetText, fontWeight: '800', fontSize: 12.5 }}>
                  Filtreleri Temizle
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.cardsColumn}>{filteredVideos.map(renderVideoCard)}</View>
        )}
      </ScrollView>

      {/* Quick Episode Selector Modal */}
      <Modal
        visible={!!quickPickerVideo}
        transparent
        animationType="fade"
        onRequestClose={() => setQuickPickerVideo(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setQuickPickerVideo(null)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.bottomSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
              {quickPickerVideo?.title}
            </Text>
            <Text style={[styles.sheetSub, { color: palette.muted }]}>
              İzlenen bölümü seçin
            </Text>

            <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
              <View style={styles.episodeGrid}>
                {Array.from(
                  { length: Math.min(120, (quickPickerVideo?.totalVideos || 1) + 1) },
                  (_, i) => i
                ).map((num) => {
                  const cur = quickPickerVideo?.completedVideos || 0;
                  const isCurrent = cur === num;
                  const isWatched = num > 0 && cur > num;
                  return (
                    <TouchableOpacity
                      key={num}
                      onPress={() => {
                        if (quickPickerVideo) handleUpdateProgress(quickPickerVideo, num);
                        setQuickPickerVideo(null);
                      }}
                      style={[
                        styles.episodeCell,
                        {
                          backgroundColor: isCurrent
                            ? palette.accent
                            : isWatched
                            ? palette.accentSoft
                            : palette.surfaceSubtle,
                          borderColor: isCurrent ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.episodeCellText,
                          {
                            color: isCurrent
                              ? '#FFFFFF'
                              : isWatched
                              ? palette.accent
                              : palette.text,
                          },
                        ]}
                      >
                        {num}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Action Sheet Modal */}
      <Modal
        visible={!!actionVideo}
        transparent
        animationType="fade"
        onRequestClose={() => setActionVideo(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setActionVideo(null)}>
          <View
            style={[
              styles.bottomSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: palette.text }]} numberOfLines={1}>
              {actionVideo?.title}
            </Text>

            {actionVideo?.url ? (
              <TouchableOpacity
                style={[styles.sheetItem, { backgroundColor: palette.accentSoft }]}
                onPress={() => {
                  const url = actionVideo.url;
                  setActionVideo(null);
                  openVideoLink(url);
                }}
              >
                <ExternalLink size={18} color={palette.accent} />
                <Text style={[styles.sheetItemText, { color: palette.accent }]}>
                  Videoyu Aç / İzle
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[styles.sheetItem, { backgroundColor: palette.surfaceSubtle }]}
              onPress={() => {
                const target = actionVideo;
                setActionVideo(null);
                if (target) {
                  setEditingVideo(target);
                  setIsFormOpen(true);
                }
              }}
            >
              <Edit3 size={18} color={palette.violetText} />
              <Text style={[styles.sheetItemText, { color: palette.text }]}>Düzenle</Text>
            </TouchableOpacity>

            {actionVideo && familyMembers.length > 0 ? (
              <View style={{ gap: 8, marginTop: 4 }}>
                <Text style={[styles.transferLabel, { color: palette.muted }]}>
                  BAŞKA KİŞİYE AKTAR
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {familyMembers.map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => handleMoveMember(actionVideo, m.id)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: palette.surfaceSubtle,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Text style={[styles.filterChipText, { color: palette.text }]}>
                        {m.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    onPress={() => handleMoveMember(actionVideo, 'shared')}
                    style={[
                      styles.filterChip,
                      { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.filterChipText, { color: palette.violetText }]}>
                      Ortak
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.sheetItem, { backgroundColor: palette.dangerBg }]}
              onPress={() => {
                const target = actionVideo;
                setActionVideo(null);
                if (target) confirmDeleteVideo(target);
              }}
            >
              <Trash2 size={18} color={palette.danger} />
              <Text style={[styles.sheetItemText, { color: palette.danger }]}>Sil</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Add / Edit Video Bottom Sheet Modal */}
      <Modal
        visible={isFormOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsFormOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {editingVideo ? 'Videoyu Düzenle' : 'Yeni Video Ekle'}
              </Text>
              <TouchableOpacity
                onPress={() => setIsFormOpen(false)}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <NewVideoForm
              initialData={
                editingVideo
                  ? {
                      title: editingVideo.title,
                      totalVideos: editingVideo.totalVideos,
                      url: editingVideo.url,
                      tags: editingVideo.tags || [],
                      assigneeId: resolveVideoScope(editingVideo),
                      platform: editingVideo.platform,
                    }
                  : undefined
              }
              defaultAssigneeId={selectedMemberId}
              familyMembers={familyMembers}
              existingTags={allShelves}
              onSubmit={handleSaveVideo}
              onCancel={() => setIsFormOpen(false)}
              submitLabel={editingVideo ? 'Değişiklikleri Kaydet' : 'Listeye Ekle'}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Shelf / Category Management Modal */}
      <Modal
        visible={isShelfModalOpen}
        transparent
        animationType="slide"
        onRequestClose={closeShelfModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={closeShelfModal}
          />
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={styles.sheetHandle} />
            <View style={[styles.shelfHeader, { paddingHorizontal: 20 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: palette.text }]}>
                  {editingShelfName ? 'Rafı Düzenle' : 'Rafları Yönet'}
                </Text>
                <Text style={[styles.sheetSub, { color: palette.muted, textAlign: 'left' }]}>
                  {editingShelfName
                    ? 'Raf adını değiştirin; etiketli videolar da güncellenir.'
                    : 'Video dersleri raflara ayırın, düzenleyin veya silin.'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={closeShelfModal}
                style={[styles.closeCircle, { backgroundColor: palette.surfaceSubtle }]}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <View style={{ paddingHorizontal: 20, gap: 8 }}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
                ]}
              >
                <Edit3 size={15} color={palette.muted} />
                <TextInput
                  value={shelfNameInput}
                  onChangeText={setShelfNameInput}
                  placeholder={editingShelfName ? 'Yeni raf adı...' : 'Yeni raf adı (örn: Matematik)'}
                  placeholderTextColor={palette.subtle}
                  style={[styles.searchInput, { color: palette.text }]}
                  onSubmitEditing={handleSaveShelf}
                />
                <TouchableOpacity
                  onPress={handleSaveShelf}
                  disabled={shelfSaving}
                  style={{
                    backgroundColor: palette.violet,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 10,
                    opacity: shelfSaving ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                    {editingShelfName ? 'Kaydet' : 'Ekle'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                {allShelves.length === 0 ? (
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '500',
                      color: palette.muted,
                      textAlign: 'center',
                      paddingVertical: 24,
                    }}
                  >
                    Henüz kayıtlı raf yok. Yukarıdan ilk rafınızı ekleyin.
                  </Text>
                ) : (
                  <View style={{ gap: 8, paddingBottom: 8 }}>
                    {allShelves.map((shelf) => {
                      const count = videos.filter((v) =>
                        (v.tags && v.tags.length > 0 ? v.tags : ['Genel']).includes(shelf)
                      ).length;
                      const editing = editingShelfName === shelf;
                      return (
                        <View
                          key={shelf}
                          style={[
                            styles.shelfRow,
                            {
                              backgroundColor: editing
                                ? palette.violetSoft
                                : palette.surfaceSubtle,
                              borderColor: editing ? palette.violet : palette.border,
                            },
                          ]}
                        >
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              numberOfLines={1}
                              style={[styles.shelfName, { color: palette.text }]}
                            >
                              {shelf}
                            </Text>
                            <Text style={{ fontSize: 11.5, fontWeight: '600', color: palette.muted }}>
                              {count} video
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingShelfName(shelf);
                              setShelfNameInput(shelf);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`${shelf} rafını düzenle`}
                            style={[
                              styles.shelfActionBtn,
                              { backgroundColor: palette.violetSoft },
                            ]}
                          >
                            <Edit3 size={15} color={palette.violetText} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleDeleteShelf(shelf)}
                            accessibilityRole="button"
                            accessibilityLabel={`${shelf} rafını sil`}
                            style={[
                              styles.shelfActionBtn,
                              { backgroundColor: palette.dangerBg },
                            ]}
                          >
                            <Trash2 size={15} color={palette.danger} />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}
              </ScrollView>
            </View>
            <View style={{ height: 18 }} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  centerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loaderText: { fontSize: 13, fontWeight: '600' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  headerSub: { fontSize: 12, fontWeight: '500', marginTop: 1 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 14,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  searchWrap: { paddingHorizontal: 18, paddingBottom: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '500' },
  memberStrip: { paddingHorizontal: 18, gap: 8, alignItems: 'center' },
  memberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 5,
    paddingRight: 12,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  memberAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberPillText: { fontSize: 12.5, fontWeight: '700', maxWidth: 165 },
  mainScroll: { paddingHorizontal: 18, paddingBottom: 42, gap: 14 },
  heroCard: {
    borderRadius: 24,
    padding: 18,
    gap: 12,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroPctBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 99,
  },
  heroPctText: { color: '#9D174D', fontSize: 12, fontWeight: '800' },
  heroBarTrack: {
    height: 8,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  heroBarFill: { height: '100%', borderRadius: 99, backgroundColor: '#FFFFFF' },
  heroStatsRow: { flexDirection: 'row', gap: 8 },
  heroStatPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  heroStatValue: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  heroStatLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '600' },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 12.5, fontWeight: '700' },
  filterStrip: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontWeight: '700' },
  cardsColumn: { gap: 12 },
  videoCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  thumbWrap: {
    width: '100%',
    height: 155,
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  thumbImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  thumbOverlay: {
    position: 'absolute',
    bottom: 10,
    left: 10,
  },
  playPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  playPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  doneCornerBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  doneCornerText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  cardBody: { padding: 14, gap: 12 },
  cardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  videoIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoTitle: { fontSize: 15.5, fontWeight: '800', lineHeight: 20 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  tagBadge: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 7 },
  tagBadgeText: { fontSize: 10.5, fontWeight: '700' },
  openUrlBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepMiniBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBox: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 7,
    gap: 5,
  },
  progressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressCount: { fontSize: 12, fontWeight: '700' },
  progressPct: { fontSize: 12, fontWeight: '800' },
  progressTrack: { height: 6, borderRadius: 99, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center' },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    padding: 20,
    paddingBottom: 30,
    gap: 10,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(148,163,184,0.4)',
    alignSelf: 'center',
    marginBottom: 4,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  sheetSub: { fontSize: 12, fontWeight: '500', textAlign: 'center', marginBottom: 4 },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 14,
  },
  sheetItemText: { fontSize: 14, fontWeight: '700' },
  transferLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  episodeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  episodeCell: {
    width: 46,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  episodeCellText: { fontSize: 14, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 8,
  },
  shelfRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  shelfName: { fontSize: 14, fontWeight: '800' },
  shelfActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vCard: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#7e22ce',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 5,
  },
  vThumbWrap: { width: '100%', height: 168, position: 'relative', backgroundColor: '#0F172A' },
  vThumbImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  vThumbGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '62%',
  },
  vPlatformBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15,23,42,0.72)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  vPlatformText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  vDoneBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  vDoneText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },
  vPlayPill: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  vPlayPillText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  vThumbCount: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15,23,42,0.72)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
  },
  vThumbCountText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  vCardBody: { padding: 14, gap: 13 },
  vCardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  vIconTile: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7e22ce',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  vTitle: { fontSize: 15.5, fontWeight: '800', lineHeight: 20, letterSpacing: -0.2 },
  vTag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  vTagText: { fontSize: 10.5, fontWeight: '800' },
  vSmallIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vStepBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vProgressBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 6,
  },
  vProgressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vProgressCount: { fontSize: 11.5, fontWeight: '800' },
  vProgressPct: { fontSize: 12, fontWeight: '900' },
  vProgressTrack: { height: 6, borderRadius: 99, overflow: 'hidden' },
  vProgressFill: { height: '100%', borderRadius: 99 },
  vEmptyCard: {
    borderRadius: 26,
    borderWidth: 1,
    paddingVertical: 34,
    paddingHorizontal: 22,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#7e22ce',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  },
  vEmptyIcon: {
    width: 66,
    height: 66,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    shadowColor: '#9333ea',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  vEmptyTitle: { fontSize: 17, fontWeight: '900' },
  vEmptySub: { fontSize: 12.5, fontWeight: '500', textAlign: 'center', lineHeight: 19 },
});
