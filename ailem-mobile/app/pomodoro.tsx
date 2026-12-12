import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { useAudioPlayer } from 'expo-audio';
import {
  ChevronLeft,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Timer as TimerIcon,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { useAuth } from '../context/auth-context';
import { AmbientSound, PomodoroProject, PomodoroSession } from '../lib/data';
import {
  addPomodoroProject,
  addPomodoroSession,
  deletePomodoroProject,
  onAmbientSoundsUpdate,
  onPomodoroProjectsUpdate,
  onPomodoroSessionsForUserUpdate,
} from '../lib/dataService';

type TimerMode = 'pomodoro' | 'shortBreak' | 'longBreak';
type TimerStyle = 'circle' | 'bar' | 'digital';

const DURATIONS: Record<TimerMode, number> = {
  pomodoro: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

const MODE_CONFIG: Record<
  TimerMode,
  { label: string; color: string; pillBg: string; hint: string }
> = {
  pomodoro: {
    label: 'Odaklan',
    color: '#4F46E5',
    pillBg: 'bg-indigo-600',
    hint: 'Derin çalışma zamanı',
  },
  shortBreak: {
    label: 'Kısa Mola',
    color: '#059669',
    pillBg: 'bg-emerald-600',
    hint: 'Kısa nefes arası',
  },
  longBreak: {
    label: 'Uzun Mola',
    color: '#2563EB',
    pillBg: 'bg-blue-600',
    hint: 'Dinlenmeyi hak ettin',
  },
};

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function PomodoroScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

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

  const selectedSound = useMemo(
    () => ambientSounds.find((s) => s.id === selectedSoundId) || null,
    [ambientSounds, selectedSoundId]
  );
  const player = useAudioPlayer(selectedSound?.url || null);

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
      unsubProjects();
      unsubSessions();
      unsubSounds();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  useEffect(() => {
    try {
      player.loop = true;
      if (isActive && selectedSound?.url && !isSoundMuted) {
        player.play();
      } else {
        player.pause();
      }
    } catch {}
  }, [isActive, selectedSound?.url, isSoundMuted, player]);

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
      Alert.alert(
        'Süre Doldu!',
        'Harika odaklandın! Şimdi mola zamanı.',
        [{ text: 'Molaya Geç', onPress: () => switchMode(nextMode) }]
      );
    } else {
      Alert.alert(
        'Mola Bitti!',
        'Tekrar odaklanmaya hazır mısın?',
        [{ text: 'Odaklanmaya Dön', onPress: () => switchMode('pomodoro') }]
      );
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
    try {
      const ref = await addPomodoroProject({
        memberId: user.uid,
        title,
        color: '#4F46E5',
        targetTimeSeconds: 0,
        trackedTimeSeconds: 0,
      });
      if (ref?.id) setSelectedProjectId(ref.id);
      setNewProjectTitle('');
      setIsProjectModalOpen(false);
    } catch {
      Alert.alert('Hata', 'Proje oluşturulamadı.');
    }
  };

  const handleDeleteProject = (proj: PomodoroProject) => {
    Alert.alert('Projeyi Sil', `"${proj.title}" silinsin mi?`, [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePomodoroProject(proj.id);
            if (selectedProjectId === proj.id) {
              setSelectedProjectId(null);
            }
          } catch {}
        },
      },
    ]);
  };

  const totalSec = DURATIONS[mode];
  const progressRatio = Math.min(1, Math.max(0, (totalSec - timeLeft) / totalSec));
  const modeTheme = MODE_CONFIG[mode];

  const circleSize = 232;
  const strokeW = 14;
  const radius = (circleSize - strokeW) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  if (authLoading) {
    return (
      <SafeAreaView className="flex-1 justify-center items-center bg-slate-50 dark:bg-slate-950">
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
      <Stack.Screen options={{ headerShown: false }} />

      {/* Top Bar */}
      <View className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-row items-center justify-between">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center"
        >
          <ChevronLeft size={22} color="#64748b" />
        </TouchableOpacity>
        <View className="flex-row items-center gap-2">
          <TimerIcon size={18} color={modeTheme.color} />
          <Text className="text-lg font-extrabold text-slate-900 dark:text-white">
            Pomodoro
          </Text>
        </View>
        <TouchableOpacity
          onPress={() =>
            setTimerStyle((s) =>
              s === 'circle' ? 'bar' : s === 'bar' ? 'digital' : 'circle'
            )
          }
          className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {timerStyle === 'circle' ? 'Daire' : timerStyle === 'bar' ? 'Çubuk' : 'Dijital'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Mode Switcher */}
        <View className="flex-row bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 mb-5">
          {(['pomodoro', 'shortBreak', 'longBreak'] as TimerMode[]).map((m) => {
            const active = mode === m;
            return (
              <TouchableOpacity
                key={m}
                onPress={() => switchMode(m)}
                style={active ? { backgroundColor: MODE_CONFIG[m].color } : undefined}
                className={`flex-1 py-2.5 rounded-xl items-center ${active ? '' : 'bg-transparent'}`}
              >
                <Text
                  className={`text-xs font-bold ${
                    active ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {MODE_CONFIG[m].label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Main Timer Card */}
        <View className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 items-center shadow-sm mb-5">
          <Text className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">
            {modeTheme.hint}
          </Text>

          {timerStyle === 'circle' && (
            <View
              style={{ width: circleSize, height: circleSize }}
              className="items-center justify-center mb-6"
            >
              <Svg width={circleSize} height={circleSize}>
                <Circle
                  cx={circleSize / 2}
                  cy={circleSize / 2}
                  r={radius}
                  stroke="#E2E8F0"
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
              <View className="absolute items-center">
                <Text className="text-5xl font-black text-slate-900 dark:text-white tracking-tight">
                  {formatClock(timeLeft)}
                </Text>
                <Text className="text-xs font-bold text-slate-400 mt-1">
                  %{Math.round(progressRatio * 100)}
                </Text>
              </View>
            </View>
          )}

          {timerStyle === 'bar' && (
            <View className="w-full items-center mb-6 py-4">
              <Text className="text-6xl font-black text-slate-900 dark:text-white mb-5 tracking-tight">
                {formatClock(timeLeft)}
              </Text>
              <View className="w-full h-4 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <View
                  style={{
                    width: `${Math.round(progressRatio * 100)}%`,
                    backgroundColor: modeTheme.color,
                  }}
                  className="h-full rounded-full"
                />
              </View>
            </View>
          )}

          {timerStyle === 'digital' && (
            <View className="py-8 items-center mb-4">
              <Text
                style={{ color: modeTheme.color }}
                className="text-7xl font-black tracking-tighter"
              >
                {formatClock(timeLeft)}
              </Text>
            </View>
          )}

          {/* Controls */}
          <View className="flex-row items-center gap-4">
            <TouchableOpacity
              onPress={() => switchMode(mode)}
              className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 items-center justify-center"
            >
              <RefreshCw size={20} color="#64748b" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setIsActive((v) => !v)}
              style={{ backgroundColor: modeTheme.color }}
              className="px-8 py-4 rounded-2xl flex-row items-center gap-2 shadow-md"
            >
              {isActive ? (
                <>
                  <Pause size={22} color="#ffffff" />
                  <Text className="text-white font-extrabold text-base">Duraklat</Text>
                </>
              ) : (
                <>
                  <Play size={22} color="#ffffff" fill="#ffffff" />
                  <Text className="text-white font-extrabold text-base">Başlat</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setIsSoundMuted((v) => !v)}
              className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 items-center justify-center"
            >
              {isSoundMuted ? (
                <VolumeX size={20} color="#ef4444" />
              ) : (
                <Volume2 size={20} color="#64748b" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats Row */}
        <View className="flex-row gap-3 mb-5">
          <View className="flex-1 bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
            <Text className="text-xs font-bold text-slate-400 uppercase">Bugünkü Oturum</Text>
            <Text className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {completedToday.length} Pomodoro
            </Text>
          </View>
          <View className="flex-1 bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
            <Text className="text-xs font-bold text-slate-400 uppercase">Odak Süresi</Text>
            <Text className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
              {totalFocusMinutesToday} dk
            </Text>
          </View>
        </View>

        {/* Projects Section */}
        <View className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-sm font-extrabold text-slate-900 dark:text-white">
              Odak Projeleri
            </Text>
            <TouchableOpacity
              onPress={() => setIsProjectModalOpen(true)}
              className="flex-row items-center gap-1 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-full"
            >
              <Plus size={14} color="#4F46E5" />
              <Text className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                Yeni Proje
              </Text>
            </TouchableOpacity>
          </View>

          {projects.length === 0 ? (
            <Text className="text-xs text-slate-400 py-2">
              Oturumları kaydetmek için bir odak projesi ekleyin.
            </Text>
          ) : (
            <View className="flex-row flex-wrap gap-2">
              {projects.map((p) => {
                const selected = selectedProjectId === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setSelectedProjectId(p.id)}
                    onLongPress={() => handleDeleteProject(p)}
                    className={`flex-row items-center gap-2 px-3.5 py-2 rounded-2xl border ${
                      selected
                        ? 'bg-indigo-600 border-indigo-600'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        selected ? 'text-white' : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {p.title}
                    </Text>
                    {selected && (
                      <TouchableOpacity onPress={() => handleDeleteProject(p)} hitSlop={6}>
                        <Trash2 size={12} color="#ffffff" />
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Ambient Sounds Section */}
        {ambientSounds.length > 0 && (
          <View className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800">
            <View className="flex-row items-center gap-2 mb-3">
              <Music size={16} color="#0D9488" />
              <Text className="text-sm font-extrabold text-slate-900 dark:text-white">
                Arka Plan Odak Sesi
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                <TouchableOpacity
                  onPress={() => setSelectedSoundId(null)}
                  className={`px-3.5 py-2 rounded-2xl border ${
                    selectedSoundId === null
                      ? 'bg-teal-600 border-teal-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      selectedSoundId === null
                        ? 'text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Sessiz
                  </Text>
                </TouchableOpacity>
                {ambientSounds.map((sound) => {
                  const active = selectedSoundId === sound.id;
                  return (
                    <TouchableOpacity
                      key={sound.id}
                      onPress={() => setSelectedSoundId(active ? null : sound.id)}
                      className={`px-3.5 py-2 rounded-2xl border ${
                        active
                          ? 'bg-teal-600 border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          active ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {sound.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}
      </ScrollView>

      {/* Add Project Modal */}
      <Modal
        visible={isProjectModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsProjectModalOpen(false)}
      >
        <View className="flex-1 bg-black/50 justify-center items-center px-6">
          <View className="w-full bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-lg font-extrabold text-slate-900 dark:text-white">
                Yeni Odak Projesi
              </Text>
              <TouchableOpacity onPress={() => setIsProjectModalOpen(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
            <TextInput
              value={newProjectTitle}
              onChangeText={setNewProjectTitle}
              placeholder="Örn: Kitap Okuma, Proje Çalışması..."
              placeholderTextColor="#94a3b8"
              autoFocus
              className="bg-slate-100 dark:bg-slate-800 rounded-2xl px-4 py-3 text-slate-900 dark:text-white font-semibold mb-4"
            />
            <TouchableOpacity
              onPress={handleCreateProject}
              className="bg-indigo-600 py-3.5 rounded-2xl items-center"
            >
              <Text className="text-white font-extrabold">Oluştur</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
