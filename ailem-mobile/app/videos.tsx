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
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NewVideoForm, { NewVideoData } from '../components/NewVideoForm';
import { useAuth } from '../context/auth-context';
import { Video as VideoType } from '../lib/data';
import { addVideo, deleteVideo, onVideosUpdate, updateVideo } from '../lib/dataService';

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
  const isDark = useColorScheme() === 'dark';
  const { familyMembers } = useAuth();

  const palette = useMemo(
    () => ({
      bg: isDark ? '#090B12' : '#F4F5F9',
      surface: isDark ? '#131624' : '#FFFFFF',
      surfaceSubtle: isDark ? '#1B1F33' : '#F1F5F9',
      border: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
      text: isDark ? '#F8FAFC' : '#0F172A',
      muted: isDark ? '#94A3B8' : '#64748B',
      subtle: isDark ? '#64748B' : '#94A3B8',
      accent: '#E11D48',
      accentSoft: isDark ? 'rgba(225, 29, 72, 0.2)' : '#FFE4E6',
      violet: '#6D28D9',
      violetSoft: isDark ? 'rgba(109, 40, 217, 0.24)' : '#EDE9FE',
      violetText: isDark ? '#C4B5FD' : '#6D28D9',
      emerald: '#10B981',
      emeraldBg: isDark ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5',
      danger: '#E11D48',
      dangerBg: isDark ? 'rgba(225, 29, 72, 0.18)' : '#FFE4E6',
    }),
    [isDark]
  );

  // Core data
  const [videos, setVideos] = useState<VideoType[]>([]);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    let unsub: any;
    try {
      unsub = onVideosUpdate((data: VideoType[]) => {
        setVideos(data);
        setLoading(false);
      });
    } catch {
      setLoading(false);
    }
    return () => {
      if (typeof unsub === 'function') unsub();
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
      });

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
      Alert.alert('Hata', 'Video kaydedilirken bir sorun oluştu.');
    }
  };

  const handleUpdateProgress = async (video: VideoType, nextVal: number) => {
    const total = Math.max(1, video.totalVideos || 1);
    const clamped = Math.max(0, Math.min(total, nextVal));
    try {
      await updateVideo(video.id, { completedVideos: clamped });
    } catch {
      Alert.alert('Hata', 'İlerleme güncellenemedi.');
    }
  };

  const handleMoveMember = async (video: VideoType, newMemberId: string) => {
    try {
      await updateVideo(video.id, { assigneeId: newMemberId });
      setActionVideo(null);
    } catch {
      Alert.alert('Hata', 'Video aktarılamadı.');
    }
  };

  const confirmDeleteVideo = (video: VideoType) => {
    Alert.alert('Videoyu Sil', `"${video.title}" izleme listesinden silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteVideo(video.id);
            setActionVideo(null);
          } catch {
            Alert.alert('Hata', 'Video silinemedi.');
          }
        },
      },
    ]);
  };

  const openVideoLink = (rawUrl?: string) => {
    if (!rawUrl) return;
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    Linking.openURL(normalized).catch(() => {
      Alert.alert('Açılamadı', 'Video bağlantısı açılamadı.');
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
        activeOpacity={0.9}
        onPress={() => setQuickPickerVideo(video)}
        onLongPress={() => setActionVideo(video)}
        style={[
          styles.videoCard,
          {
            backgroundColor: palette.surface,
            borderColor: isCompleted ? palette.emerald : palette.border,
          },
        ]}
      >
        {/* Thumbnail Preview if available */}
        {thumbUrl ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => openVideoLink(video.url)}
            style={styles.thumbWrap}
          >
            <Image source={{ uri: thumbUrl }} style={styles.thumbImage} />
            <View style={styles.thumbOverlay}>
              <View style={styles.playPill}>
                <Play size={15} color="#FFFFFF" fill="#FFFFFF" />
                <Text style={styles.playPillText}>İzle</Text>
              </View>
            </View>
            {isCompleted ? (
              <View style={[styles.doneCornerBadge, { backgroundColor: palette.emerald }]}>
                <CheckCircle2 size={13} color="#FFFFFF" />
                <Text style={styles.doneCornerText}>Tamamlandı</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        ) : null}

        <View style={styles.cardBody}>
          {/* Header Row */}
          <View style={styles.cardTopRow}>
            {!thumbUrl ? (
              <View
                style={[
                  styles.videoIconBox,
                  {
                    backgroundColor: isCompleted
                      ? palette.emeraldBg
                      : video.platform === 'YouTube'
                      ? palette.accentSoft
                      : palette.violetSoft,
                  },
                ]}
              >
                {isCompleted ? (
                  <CheckCircle2 size={19} color={palette.emerald} />
                ) : video.platform === 'YouTube' ? (
                  <Play size={19} color={palette.accent} fill={palette.accent} />
                ) : (
                  <PlayCircle size={19} color={palette.violetText} />
                )}
              </View>
            ) : null}

            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.videoTitle, { color: palette.text }]} numberOfLines={2}>
                {video.title}
              </Text>

              {tags.length > 0 || isCompleted ? (
                <View style={styles.tagsRow}>
                  {isCompleted && !thumbUrl ? (
                    <View style={[styles.tagBadge, { backgroundColor: palette.emeraldBg }]}>
                      <Text style={[styles.tagBadgeText, { color: palette.emerald }]}>
                        Tamamlandı ✓
                      </Text>
                    </View>
                  ) : null}
                  {tags.map((tag) => (
                    <View
                      key={tag}
                      style={[styles.tagBadge, { backgroundColor: palette.violetSoft }]}
                    >
                      <Text style={[styles.tagBadgeText, { color: palette.violetText }]}>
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
                style={[styles.openUrlBtn, { backgroundColor: palette.accentSoft }]}
              >
                <ExternalLink size={15} color={palette.accent} />
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={() => setActionVideo(video)}
              hitSlop={8}
              style={[styles.moreBtn, { backgroundColor: palette.surfaceSubtle }]}
            >
              <MoreHorizontal size={17} color={palette.muted} />
            </TouchableOpacity>
          </View>

          {/* Progress Bar & Stepper Controls */}
          <View style={styles.progressRow}>
            <TouchableOpacity
              onPress={() => handleUpdateProgress(video, completed - 1)}
              disabled={completed <= 0}
              style={[
                styles.stepMiniBtn,
                {
                  backgroundColor: palette.surfaceSubtle,
                  opacity: completed <= 0 ? 0.35 : 1,
                },
              ]}
            >
              <Minus size={15} color={palette.text} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setQuickPickerVideo(video)}
              style={[styles.progressBox, { backgroundColor: palette.surfaceSubtle }]}
            >
              <View style={styles.progressLabels}>
                <Text style={[styles.progressCount, { color: palette.text }]}>
                  {completed} / {total} bölüm
                </Text>
                <Text
                  style={[
                    styles.progressPct,
                    { color: isCompleted ? palette.emerald : palette.accent },
                  ]}
                >
                  %{pct}
                </Text>
              </View>
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)' },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${pct}%`,
                      backgroundColor: isCompleted ? palette.emerald : palette.accent,
                    },
                  ]}
                />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleUpdateProgress(video, completed + 1)}
              disabled={isCompleted}
              style={[
                styles.stepMiniBtn,
                {
                  backgroundColor: isCompleted ? palette.emeraldBg : palette.accentSoft,
                },
              ]}
            >
              {isCompleted ? (
                <Check size={15} color={palette.emerald} />
              ) : (
                <Plus size={15} color={palette.accent} />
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <ArrowLeft size={20} color={palette.text} />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Videolar</Text>
          <Text style={[styles.headerSub, { color: palette.muted }]} numberOfLines={1}>
            {activeScopeLabel} • {heroStats.totalLists} liste • %{heroStats.percent} izlendi
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => {
            setSearchOpen((v) => !v);
            if (searchOpen) setSearchQuery('');
          }}
          style={[
            styles.iconBtn,
            {
              backgroundColor: searchOpen ? palette.accentSoft : palette.surface,
              borderColor: searchOpen ? palette.accent : palette.border,
            },
          ]}
        >
          {searchOpen ? (
            <X size={18} color={palette.accent} />
          ) : (
            <Search size={18} color={palette.text} />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setEditingVideo(null);
            setIsFormOpen(true);
          }}
          activeOpacity={0.85}
          style={[styles.addBtn, { backgroundColor: palette.accent }]}
        >
          <Plus size={17} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Ekle</Text>
        </TouchableOpacity>
      </View>

      {/* Expandable Search */}
      {searchOpen ? (
        <View style={styles.searchWrap}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Search size={16} color={palette.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Video veya kategori ara..."
              placeholderTextColor={palette.subtle}
              autoFocus
              style={[styles.searchInput, { color: palette.text }]}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={16} color={palette.muted} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Person Switcher Strip */}
      <View style={{ marginBottom: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.memberStrip}
        >
          {familyMembers.map((m) => {
            const selected = selectedMemberId === m.id;
            const pillAccent = m.color || palette.accent;
            return (
              <TouchableOpacity
                key={m.id}
                activeOpacity={0.85}
                onPress={() => handleSelectMember(m.id)}
                style={[
                  styles.memberPill,
                  {
                    backgroundColor: selected ? pillAccent : palette.surface,
                    borderColor: selected ? pillAccent : palette.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.memberAvatar,
                    {
                      backgroundColor: selected
                        ? 'rgba(255,255,255,0.22)'
                        : `${pillAccent}22`,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '800',
                      color: selected ? '#FFFFFF' : pillAccent,
                    }}
                  >
                    {m.avatar && m.avatar.length <= 4
                      ? m.avatar
                      : m.name?.charAt(0)?.toUpperCase() || '👤'}
                  </Text>
                </View>
                <Text
                  style={[styles.memberPillText, { color: selected ? '#FFFFFF' : palette.text }]}
                  numberOfLines={1}
                >
                  {m.name} ({scopeCounts[m.id] || 0})
                </Text>
              </TouchableOpacity>
            );
          })}

          {scopeCounts.shared > 0 || familyMembers.length === 0 || selectedMemberId === 'shared' ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => handleSelectMember('shared')}
              style={[
                styles.memberPill,
                {
                  backgroundColor:
                    selectedMemberId === 'shared' ? palette.violet : palette.surface,
                  borderColor:
                    selectedMemberId === 'shared' ? palette.violet : palette.border,
                },
              ]}
            >
              <View
                style={[
                  styles.memberAvatar,
                  {
                    backgroundColor:
                      selectedMemberId === 'shared'
                        ? 'rgba(255,255,255,0.22)'
                        : palette.surfaceSubtle,
                  },
                ]}
              >
                <Users
                  size={13}
                  color={selectedMemberId === 'shared' ? '#FFFFFF' : palette.muted}
                />
              </View>
              <Text
                style={[
                  styles.memberPillText,
                  { color: selectedMemberId === 'shared' ? '#FFFFFF' : palette.text },
                ]}
              >
                Ortak ({scopeCounts.shared || 0})
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.mainScroll}>
        {/* Hero Watch Progress Card */}
        <LinearGradient
          colors={['#BE185D', '#7C3AED', '#4F46E5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadge}>
              <Sparkles size={13} color="#FDE68A" />
              <Text style={styles.heroBadgeText}>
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
            <View style={styles.heroStatPill}>
              <Text style={styles.heroStatValue}>{heroStats.totalLists}</Text>
              <Text style={styles.heroStatLabel}>Liste</Text>
            </View>
            <View style={styles.heroStatPill}>
              <Text style={styles.heroStatValue}>
                {heroStats.watchedEpisodes}/{heroStats.totalEpisodes}
              </Text>
              <Text style={styles.heroStatLabel}>Bölüm</Text>
            </View>
            <View style={styles.heroStatPill}>
              <Text style={styles.heroStatValue}>{heroStats.completedLists}</Text>
              <Text style={styles.heroStatLabel}>Bitti</Text>
            </View>
          </View>
        </LinearGradient>

        {/* Status Segmented Tabs */}
        <View
          style={[
            styles.segmentWrap,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          {[
            { id: 'all' as StatusTab, label: 'Tümü' },
            { id: 'watching' as StatusTab, label: 'İzleniyor' },
            { id: 'completed' as StatusTab, label: 'Tamamlanan' },
          ].map((tab) => {
            const active = statusTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setStatusTab(tab.id)}
                style={[styles.segmentBtn, active && { backgroundColor: palette.accent }]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? '#FFFFFF' : palette.muted },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Tag / Shelf Filter Chips */}
        {availableTags.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterStrip}
          >
            <TouchableOpacity
              onPress={() => setSelectedTag('all')}
              style={[
                styles.filterChip,
                {
                  backgroundColor: selectedTag === 'all' ? palette.violet : palette.surface,
                  borderColor: selectedTag === 'all' ? palette.violet : palette.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: selectedTag === 'all' ? '#FFFFFF' : palette.muted },
                ]}
              >
                Tüm Raflar
              </Text>
            </TouchableOpacity>

            {availableTags.map((tag) => {
              const active = selectedTag === tag;
              return (
                <TouchableOpacity
                  key={tag}
                  onPress={() => setSelectedTag(active ? 'all' : tag)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? palette.violet : palette.surface,
                      borderColor: active ? palette.violet : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? '#FFFFFF' : palette.text },
                    ]}
                  >
                    {tag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Video List */}
        {filteredVideos.length === 0 ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setEditingVideo(null);
              setIsFormOpen(true);
            }}
            style={[
              styles.emptyCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={[styles.emptyIconBox, { backgroundColor: palette.accentSoft }]}>
              <Film size={28} color={palette.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              Henüz video listesi yok
            </Text>
            <Text style={[styles.emptySub, { color: palette.muted }]}>
              Yeni bir video veya seri eklemek için dokunun
            </Text>
          </TouchableOpacity>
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
              onSubmit={handleSaveVideo}
              onCancel={() => setIsFormOpen(false)}
              submitLabel={editingVideo ? 'Değişiklikleri Kaydet' : 'Listeye Ekle'}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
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
  heroCard: { borderRadius: 24, padding: 18, gap: 12 },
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
});
