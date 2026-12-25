import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAudioPlayer } from 'expo-audio';
import {
  Check,
  Clock,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Target,
  Timer as TimerIcon,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';

import { useAuth } from '../context/auth-context';
import type { AmbientSound, PomodoroProject, PomodoroSession } from '../lib/data';
import {
  addPomodoroProject,
  addPomodoroSession,
  deletePomodoroProject,
  onAmbientSoundsUpdate,
  onPomodoroProjectsUpdate,
  onPomodoroSessionsForUserUpdate,
} from '../lib/dataService';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Card,
  Chip,
  IconTile,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  TextField,
} from '../components/ui';

type TimerMode = 'pomodoro' | 'shortBreak' | 'longBreak';
type TimerStyle = 'circle' | 'bar' | 'digital';

const DURATIONS: Record<TimerMode, number> = {
  pomodoro: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

const MODE_CONFIG: Record<
  TimerMode,
  { label: string; color: string; soft: [string, string]; hint: string }
> = {
  pomodoro: {
    label: 'Odaklan',
    color: '#6366f1',
    soft: ['#6366f1', '#4f46e5'],
    hint: 'Derin çalışma zamanı',
  },
  shortBreak: {
    label: 'Kısa Mola',
    color: '#10b981',
    soft: ['#10b981', '#059669'],
    hint: 'Kısa nefes arası',
  },
  longBreak: {
    label: 'Uzun Mola',
    color: '#0ea5e9',
    soft: ['#0ea5e9', '#0284c7'],
    hint: 'Dinlenmeyi hak ettin',
  },
};

const STYLE_LABELS: Record<TimerStyle, string> = {
  circle: 'Daire',
  bar: 'Çubuk',
  digital: 'Dijital',
};

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function PomodoroScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();
  const { user, loading: authLoading } = useAuth();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [timerStyle, setTimerStyle] = useState<TimerStyle>('circle');
  const [timeLeft, setTimeLeft] = useState(DURATIONS.pomodoro);
  const [isActive, setIsActive] = useState(false);

  const [projects, setProjects] = useState<PomodoroProject[]>([]);
  const [sessions, setSessions] = useState<PomodoroSession[]>([]);
  const [ambientSounds, setAmbientSounds] = useState<AmbientSound[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedSoundId, setSelectedSoundId] = useState<string | null>(null);
  const [isSoundMuted, setIsSoundMuted] = useState(false);

  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [creatingProject, setCreatingProject] = useState(false);

  const selectedSound = useMemo(
    () => ambientSounds.find((s) => s.id === selectedSoundId) || null,
    [ambientSounds, selectedSoundId]
  );
  const player = useAudioPlayer();

  useEffect(() => {
    if (!user?.uid) return;
    const unsubProjects = onPomodoroProjectsUpdate(user.uid, (list) => {
      setProjects(list || []);
    });
    const unsubSessions = onPomodoroSessionsForUserUpdate(user.uid, (list) => {
      setSessions(list || []);
    });
    const unsubSounds = onAmbientSoundsUpdate((list) => {
      setAmbientSounds(list || []);
    });
    return () => {
      if (typeof unsubProjects === 'function') unsubProjects();
      if (typeof unsubSessions === 'function') unsubSessions();
      if (typeof unsubSounds === 'function') unsubSounds();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  // Seçili ortam sesini yükle (expo-audio SDK 56: player.replace)
  useEffect(() => {
    try {
      if (selectedSound?.url) {
        player.replace({ uri: selectedSound.url });
        player.loop = true;
      } else {
        player.pause();
      }
    } catch {}
  }, [selectedSound?.url, player]);

  useEffect(() => {
    try {
      if (isActive && selectedSound?.url && !isSoundMuted) {
        player.play();
      } else {
        player.pause();
      }
    } catch {}
  }, [isActive, selectedSound?.url, isSoundMuted, player]);

  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {}
    };
  }, [player]);

  const completedToday = useMemo(() => {
    const now = new Date();
    return sessions.filter((s) => {
      const d = new Date(s.startTime);
      return (
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear()
      );
    });
  }, [sessions]);

  const totalFocusMinutesToday = useMemo(
    () =>
      Math.round(
        completedToday.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0) / 60
      ),
    [completedToday]
  );

  const switchMode = useCallback((nextMode: TimerMode) => {
    setMode(nextMode);
    setTimeLeft(DURATIONS[nextMode]);
    setIsActive(false);
  }, []);

  const handleTimerEnd = useCallback(async () => {
    setIsActive(false);
    Vibration.vibrate([0, 300, 150, 300]);

    if (mode === 'pomodoro' && user?.uid) {
      if (selectedProjectId) {
        try {
          await addPomodoroSession({
            projectId: selectedProjectId,
            memberId: user.uid,
            startTime: new Date(Date.now() - DURATIONS.pomodoro * 1000).toISOString(),
            endTime: new Date().toISOString(),
            durationSeconds: DURATIONS.pomodoro,
          });
        } catch {}
      }
      const nextCount = completedToday.length + 1;
      const nextMode: TimerMode = nextCount % 4 === 0 ? 'longBreak' : 'shortBreak';
      if (Platform.OS === 'web') {
        window.alert('Süre Doldu!\nHarika odaklandın! Şimdi mola zamanı.');
        switchMode(nextMode);
      } else {
        Alert.alert(
          'Süre Doldu!',
          'Harika odaklandın! Şimdi mola zamanı.',
          [{ text: 'Molaya Geç', onPress: () => switchMode(nextMode) }]
        );
      }
    } else {
      if (Platform.OS === 'web') {
        window.alert('Mola Bitti!\nTekrar odaklanmaya hazır mısın?');
        switchMode('pomodoro');
      } else {
        Alert.alert(
          'Mola Bitti!',
          'Tekrar odaklanmaya hazır mısın?',
          [{ text: 'Odaklanmaya Dön', onPress: () => switchMode('pomodoro') }]
        );
      }
    }
  }, [mode, user?.uid, selectedProjectId, completedToday.length, switchMode]);

  const timerEndRef = useRef(handleTimerEnd);
  timerEndRef.current = handleTimerEnd;

  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          timerEndRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive]);

  const handleCreateProject = async () => {
    const title = newProjectTitle.trim();
    if (!title || !user?.uid) return;
    setCreatingProject(true);
    try {
      const ref = await addPomodoroProject({
        memberId: user.uid,
        title,
        color: '#6366f1',
        targetTimeSeconds: 0,
        trackedTimeSeconds: 0,
      });
      if (ref?.id) setSelectedProjectId(ref.id);
      setNewProjectTitle('');
      setIsProjectModalOpen(false);
    } catch {
      notify('Hata', 'Proje oluşturulamadı.');
    } finally {
      setCreatingProject(false);
    }
  };

  const handleDeleteProject = (proj: PomodoroProject) => {
    const runDelete = async () => {
      try {
        await deletePomodoroProject(proj.id);
        if (selectedProjectId === proj.id) setSelectedProjectId(null);
      } catch {
        notify('Hata', 'Proje silinemedi.');
      }
    };
    const message = `"${proj.title}" silinsin mi?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Projeyi Sil', message, [
      { text: 'İptal', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const cycleTimerStyle = () => {
    setTimerStyle((s) => (s === 'circle' ? 'bar' : s === 'bar' ? 'digital' : 'circle'));
  };

  const totalSec = DURATIONS[mode];
  const progressRatio = Math.min(1, Math.max(0, (totalSec - timeLeft) / totalSec));
  const modeTheme = MODE_CONFIG[mode];

  const circleSize = 232;
  const strokeW = 14;
  const radius = (circleSize - strokeW) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);
  const ringTrack = isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0';

  if (authLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader
          title="Pomodoro"
          subtitle={modeTheme.hint}
          icon={<TimerIcon size={19} color="#ffffff" />}
          iconColors={modeTheme.soft}
        />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Pomodoro"
        subtitle={`${modeTheme.label} • ${modeTheme.hint}`}
        icon={<TimerIcon size={19} color="#ffffff" />}
        iconColors={modeTheme.soft}
        right={
          <TouchableOpacity
            onPress={cycleTimerStyle}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Sayaç görünümü: ${STYLE_LABELS[timerStyle]}. Değiştirmek için dokun.`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 12,
              height: 36,
              borderRadius: 12,
              backgroundColor: isDark ? `${modeTheme.color}2e` : `${modeTheme.color}1a`,
              borderWidth: 1,
              borderColor: `${modeTheme.color}44`,
            }}
          >
            <Clock size={14} color={modeTheme.color} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: modeTheme.color }}>
              {STYLE_LABELS[timerStyle]}
            </Text>
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 16) + 28,
          gap: 14,
        }}
        showsVerticalScrollIndicator={false}
      >
        <SegmentedControl<TimerMode>
          value={mode}
          onChange={switchMode}
          options={[
            { key: 'pomodoro', label: 'Odaklan' },
            { key: 'shortBreak', label: 'Kısa Mola' },
            { key: 'longBreak', label: 'Uzun Mola' },
          ]}
        />

        {/* Ana sayaç kartı */}
        <Card padded={false}>
          <View style={{ alignItems: 'center', padding: 20 }}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: '800',
                color: theme.textMuted,
                letterSpacing: 0.8,
                marginBottom: 14,
              }}
            >
              {modeTheme.hint.toUpperCase()}
            </Text>

            {timerStyle === 'circle' ? (
              <View
                style={{
                  width: circleSize,
                  height: circleSize,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 18,
                }}
              >
                <Svg width={circleSize} height={circleSize}>
                  <Circle
                    cx={circleSize / 2}
                    cy={circleSize / 2}
                    r={radius}
                    stroke={ringTrack}
                    strokeWidth={strokeW}
                    fill="none"
                  />
                  <Circle
                    cx={circleSize / 2}
                    cy={circleSize / 2}
                    r={radius}
                    stroke={modeTheme.color}
                    strokeWidth={strokeW}
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    rotation="-90"
                    origin={`${circleSize / 2}, ${circleSize / 2}`}
                    fill="none"
                  />
                </Svg>
                <View style={{ position: 'absolute', alignItems: 'center' }}>
                  <Text
                    style={{
                      fontSize: 46,
                      fontWeight: '900',
                      color: theme.textPrimary,
                      letterSpacing: -1.5,
                    }}
                  >
                    {formatClock(timeLeft)}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, marginTop: 2 }}>
                    %{Math.round(progressRatio * 100)}
                  </Text>
                </View>
              </View>
            ) : null}

            {timerStyle === 'bar' ? (
              <View style={{ width: '100%', alignItems: 'center', paddingVertical: 16, marginBottom: 18 }}>
                <Text
                  style={{
                    fontSize: 56,
                    fontWeight: '900',
                    color: theme.textPrimary,
                    letterSpacing: -2,
                    marginBottom: 18,
                  }}
                >
                  {formatClock(timeLeft)}
                </Text>
                <View style={{ width: '100%' }}>
                  <ProgressBar
                    value={Math.round(progressRatio * 100)}
                    color={modeTheme.color}
                    height={10}
                  />
                </View>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, marginTop: 8 }}>
                  %{Math.round(progressRatio * 100)} tamamlandı
                </Text>
              </View>
            ) : null}

            {timerStyle === 'digital' ? (
              <View style={{ paddingVertical: 28, alignItems: 'center', marginBottom: 14 }}>
                <Text
                  style={{
                    fontSize: 68,
                    fontWeight: '900',
                    color: modeTheme.color,
                    letterSpacing: -2.5,
                  }}
                >
                  {formatClock(timeLeft)}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, marginTop: 2 }}>
                  %{Math.round(progressRatio * 100)} tamamlandı
                </Text>
              </View>
            ) : null}

            {/* Kontroller */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
              <TouchableOpacity
                onPress={() => switchMode(mode)}
                accessibilityRole="button"
                accessibilityLabel="Sayacı sıfırla"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle,
                  borderWidth: 1,
                  borderColor: theme.cardBorder,
                }}
              >
                <RefreshCw size={20} color={theme.textSecondary} />
              </TouchableOpacity>

              <AppButton
                title={isActive ? 'Duraklat' : 'Başlat'}
                icon={
                  isActive ? (
                    <Pause size={20} color="#ffffff" />
                  ) : (
                    <Play size={20} color="#ffffff" fill="#ffffff" />
                  )
                }
                onPress={() => setIsActive((v) => !v)}
                fullWidth={false}
                style={{ minWidth: 148 }}
                accessibilityLabel={isActive ? 'Sayacı duraklat' : 'Sayacı başlat'}
              />

              <TouchableOpacity
                onPress={() => setIsSoundMuted((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={isSoundMuted ? 'Sesi aç' : 'Sesi kapat'}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isSoundMuted
                    ? isDark
                      ? 'rgba(239,68,68,0.18)'
                      : '#fef2f2'
                    : isDark
                      ? 'rgba(255,255,255,0.06)'
                      : theme.cardSubtle,
                  borderWidth: 1,
                  borderColor: isSoundMuted ? 'rgba(239,68,68,0.35)' : theme.cardBorder,
                }}
              >
                {isSoundMuted ? (
                  <VolumeX size={20} color="#ef4444" />
                ) : (
                  <Volume2 size={20} color={theme.textSecondary} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Card>

        {/* İstatistikler */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconTile colors={['#6366f1', '#4f46e5']} size={38}>
                <Check size={18} color="#ffffff" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.3 }}>
                  BUGÜNKÜ OTURUM
                </Text>
                <Text style={{ fontSize: 20, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.5 }}>
                  {completedToday.length} Pomodoro
                </Text>
              </View>
            </View>
          </Card>
          <Card style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconTile colors={['#f59e0b', '#ea580c']} size={38}>
                <Clock size={18} color="#ffffff" />
              </IconTile>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.3 }}>
                  ODAK SÜRESİ
                </Text>
                <Text style={{ fontSize: 20, fontWeight: '900', color: colors.primary, letterSpacing: -0.5 }}>
                  {totalFocusMinutesToday} dk
                </Text>
              </View>
            </View>
          </Card>
        </View>

        {/* Odak projeleri */}
        <View>
          <SectionHeader
            title="Odak Projeleri"
            subtitle="Oturumları hangi projeye kaydedeceğinizi seçin"
            icon={<Target size={17} color={colors.primary} />}
            iconColors={colors.primaryGradient}
            actionLabel="Yeni Proje"
            onAction={() => setIsProjectModalOpen(true)}
          />
          {projects.length === 0 ? (
            <Card padded={false}>
              <View style={{ padding: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: '500', color: theme.textMuted }}>
                  Oturumları kaydetmek için bir odak projesi ekleyin.
                </Text>
              </View>
            </Card>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {projects.map((p) => {
                const selected = selectedProjectId === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    activeOpacity={0.82}
                    onPress={() => setSelectedProjectId(p.id)}
                    onLongPress={() => handleDeleteProject(p)}
                    accessibilityRole="button"
                    accessibilityLabel={`${p.title} projesini seç`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingLeft: 14,
                      paddingRight: selected ? 8 : 14,
                      paddingVertical: 10,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: selected ? colors.primary : theme.cardBorder,
                      backgroundColor: selected
                        ? colors.primary
                        : isDark
                          ? 'rgba(255,255,255,0.04)'
                          : theme.card,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        maxWidth: 160,
                        fontSize: 13,
                        fontWeight: '800',
                        color: selected ? '#ffffff' : theme.textPrimary,
                      }}
                    >
                      {p.title}
                    </Text>
                    {selected ? (
                      <TouchableOpacity
                        onPress={() => handleDeleteProject(p)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityRole="button"
                        accessibilityLabel={`${p.title} projesini sil`}
                      >
                        <Trash2 size={14} color="rgba(255,255,255,0.85)" />
                      </TouchableOpacity>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Ortam sesleri */}
        {ambientSounds.length > 0 ? (
          <View>
            <SectionHeader
              title="Arka Plan Odak Sesi"
              subtitle={
                selectedSound
                  ? `Seçili: ${selectedSound.name}${isSoundMuted ? ' (sessiz)' : ''}`
                  : 'Sessiz odaklanıyorsunuz'
              }
              icon={<Music size={17} color="#0d9488" />}
              iconColors={['#14b8a6', '#0d9488']}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 2 }}
            >
              <Chip
                label="Sessiz"
                color="#0d9488"
                active={selectedSoundId === null}
                onPress={() => setSelectedSoundId(null)}
              />
              {ambientSounds.map((sound) => (
                <Chip
                  key={sound.id}
                  label={sound.name}
                  color="#0d9488"
                  active={selectedSoundId === sound.id}
                  onPress={() => setSelectedSoundId(selectedSoundId === sound.id ? null : sound.id)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>

      {/* Yeni proje modalı */}
      <Modal
        visible={isProjectModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsProjectModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, backgroundColor: 'rgba(2,6,23,0.55)' }}
        >
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <TouchableOpacity
              style={{ flex: 1 }}
              activeOpacity={1}
              onPress={() => setIsProjectModalOpen(false)}
            />
            <View
              style={{
                backgroundColor: theme.card,
                borderTopLeftRadius: 30,
                borderTopRightRadius: 30,
                borderWidth: 1,
                borderColor: theme.cardBorder,
                paddingHorizontal: 18,
                paddingTop: 12,
                paddingBottom: Math.max(insets.bottom, 16) + 16,
              }}
            >
              <View style={styles.sheetHandle} />
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <IconTile colors={['#6366f1', '#4f46e5']} size={42}>
                    <Target size={20} color="#ffffff" />
                  </IconTile>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 19, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.3 }}>
                      Yeni Odak Projesi
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>
                      Pomodoro oturumları bu projeye kaydedilir
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setIsProjectModalOpen(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: theme.cardSubtle,
                  }}
                >
                  <X size={19} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={{ gap: 14 }}>
                <TextField
                  label="Proje Adı"
                  placeholder="Örn: Kitap Okuma, Proje Çalışması..."
                  value={newProjectTitle}
                  onChangeText={setNewProjectTitle}
                  autoFocus
                  icon={<Target size={16} color={colors.primary} />}
                  onSubmitEditing={handleCreateProject}
                  returnKeyType="done"
                />
                <AppButton
                  title="Oluştur"
                  loading={creatingProject}
                  loadingTitle="Oluşturuluyor..."
                  icon={<Plus size={18} color="#ffffff" />}
                  onPress={handleCreateProject}
                  disabled={!newProjectTitle.trim()}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = {
  sheetHandle: {
    alignSelf: 'center' as const,
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148,163,184,0.4)',
    marginBottom: 14,
  },
};
