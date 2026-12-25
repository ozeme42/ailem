import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Minus,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Target,
  X,
} from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';

import { useAppTheme } from '../constants/theme';
import { onGoalsUpdate, updateGoal } from '../lib/dataService';
import { Goal, GoalSection } from '../lib/data';
import {
  AppButton,
  Badge,
  Card,
  EmptyState,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  TextField,
} from '../components/ui';

function detectHatmiGoal(goal: Goal | null | undefined): boolean {
  if (!goal || !Array.isArray(goal.sections)) return false;
  const title = (goal.title || '').toLowerCase();
  const looksLikeHatim =
    title.includes('hatm') ||
    title.includes('kuran') ||
    goal.unitName === 'Cüz' ||
    goal.unitName === 'cüz';
  const typicalHatimStructure =
    goal.totalUnits === 600 &&
    goal.sections.length === 30 &&
    goal.sections.every((s) => (s.sectionTotalUnits || 0) === 20);
  return (
    looksLikeHatim ||
    (typicalHatimStructure && (goal.unitName === 'Sayfa' || goal.unitName === 'sayfa'))
  );
}

export default function GoalDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const { theme, isDark, colors } = useAppTheme();

  const [goal, setGoal] = useState<Goal | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [editingSection, setEditingSection] = useState<GoalSection | null>(null);
  const [formProgress, setFormProgress] = useState('');

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  useEffect(() => {
    if (!id) return;
    let unsubscribe: any;
    try {
      unsubscribe = onGoalsUpdate((data: Goal[]) => {
        const found = data.find((g) => g.id === id);
        setGoal(found || null);
        setLoading(false);
      });
    } catch (e) {
      console.log('Error fetching goal detail:', e);
      setLoading(false);
    }
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [id]);

  useEffect(() => {
    if (goal && goal.sections && Object.keys(expandedSections).length === 0) {
      const isHatmi = detectHatmiGoal(goal);
      const sorted = [...goal.sections].sort((a, b) => a.order - b.order);
      const activeSection =
        sorted.find((s) => {
          const maxUnits = isHatmi ? 20 : s.sectionTotalUnits || 1;
          return s.status !== 'completed' && (s.completedUnits || 0) < maxUnits;
        }) ||
        sorted[sorted.length - 1] ||
        sorted[0];
      if (activeSection) setExpandedSections({ [activeSection.id]: true });
    }
  }, [goal]);

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const handleProgressSubmit = async () => {
    if (!goal || !editingSection) return;
    const progressVal = parseInt(formProgress) || 0;
    if (progressVal <= 0) {
      notify('Hata', 'Lütfen en az 1 birim ilerleme girin.');
      return;
    }
    const remaining = editingSection.sectionTotalUnits - (editingSection.completedUnits || 0);
    if (progressVal > remaining) {
      notify('Hata', `Girebileceğiniz maksimum miktar: ${remaining} ${goal.unitName}`);
      return;
    }
    const newCompletedUnits = (editingSection.completedUnits || 0) + progressVal;
    const sectionProgress = Math.min(newCompletedUnits, editingSection.sectionTotalUnits);
    const newSections = goal.sections.map((s) => {
      if (s.id === editingSection.id) {
        const isSecCompleted = sectionProgress >= s.sectionTotalUnits;
        return {
          ...s,
          completedUnits: sectionProgress,
          status: (isSecCompleted ? 'completed' : 'unlocked') as 'completed' | 'unlocked',
        };
      }
      return s;
    });
    const isGoalComplete = newSections.every((s) => s.status === 'completed');
    const newGoalStatus = isGoalComplete ? 'completed' : 'in-progress';
    try {
      await updateGoal(goal.id, { sections: newSections, status: newGoalStatus });
      setEditingSection(null);
      setFormProgress('');
      notify('Başarılı', 'İlerleme kaydedildi.');
    } catch (e: any) {
      notify('Hata', 'Kaydetme başarısız: ' + e.message);
    }
  };

  const handleQuickProgress = () => {
    if (!goal || !goal.sections) return;
    const isHatmi = detectHatmiGoal(goal);
    const sorted = [...goal.sections].sort((a, b) => a.order - b.order);
    const firstUncompleted = sorted.find((s) => s.status !== 'completed');
    if (firstUncompleted) {
      setEditingSection(firstUncompleted);
      setExpandedSections((prev) => ({ ...prev, [firstUncompleted.id]: true }));
      setFormProgress(
        isHatmi
          ? '1'
          : String((firstUncompleted.sectionTotalUnits || 1) - (firstUncompleted.completedUnits || 0))
      );
    }
  };

  const handleVideoComplete = async (videoIndex: number) => {
    if (!goal || !goal.sections) return;
    const videoSection = goal.sections[0];
    if (!videoSection) return;
    const newCompletedUnits = Math.min(videoIndex, videoSection.sectionTotalUnits);
    const newSections = [
      {
        ...videoSection,
        completedUnits: newCompletedUnits,
        status: (newCompletedUnits >= videoSection.sectionTotalUnits
          ? 'completed'
          : 'unlocked') as 'completed' | 'unlocked',
      },
    ];
    const isGoalComplete = newCompletedUnits >= goal.totalUnits;
    try {
      await updateGoal(goal.id, {
        sections: newSections,
        status: isGoalComplete ? 'completed' : 'in-progress',
      });
      notify('Başarılı', `Video ${newCompletedUnits} tamamlandı olarak işaretlendi.`);
    } catch (e: any) {
      notify('Hata', 'Güncelleme başarısız: ' + e.message);
    }
  };

  const handleSetExactPage = async (section: GoalSection, targetPage: number) => {
    if (!goal) return;
    const isHatmi = detectHatmiGoal(goal);
    const maxUnits = isHatmi ? 20 : section.sectionTotalUnits || 1;
    const newCompletedUnits = Math.min(maxUnits, Math.max(0, targetPage));
    const newSections = goal.sections.map((s) => {
      if (s.id === section.id) {
        const isSecCompleted = newCompletedUnits >= maxUnits;
        return {
          ...s,
          sectionTotalUnits: maxUnits,
          completedUnits: newCompletedUnits,
          status: (isSecCompleted ? 'completed' : 'unlocked') as 'completed' | 'unlocked',
        };
      }
      return {
        ...s,
        sectionTotalUnits: isHatmi ? 20 : s.sectionTotalUnits || 1,
      };
    });
    const isGoalComplete = newSections.every((s) => s.status === 'completed');
    const newGoalStatus = isGoalComplete ? 'completed' : 'in-progress';
    const totalUnitsCount = isHatmi ? 600 : goal.totalUnits || 1;
    try {
      await updateGoal(goal.id, {
        sections: newSections,
        status: newGoalStatus,
        totalUnits: totalUnitsCount,
        unitName: isHatmi ? 'Sayfa' : goal.unitName,
      });
      if (isGoalComplete) {
        notify(
          'Tebrikler 🌟 📖',
          isHatmi
            ? '600 sayfalık Kuran-ı Kerim Hatminizi başarıyla tamamladınız! Allah kabul etsin.'
            : 'Yol haritanızı başarıyla tamamladınız!'
        );
      }
    } catch (e: any) {
      notify('Hata', 'Kaydetme başarısız: ' + e.message);
    }
  };

  const handleAddPagesToSection = async (section: GoalSection, pagesToAdd: number) => {
    if (!goal) return;
    const currentDone = section.completedUnits || 0;
    const isHatmi = detectHatmiGoal(goal);
    const maxUnits = isHatmi ? 20 : section.sectionTotalUnits || 1;
    await handleSetExactPage(section, Math.min(maxUnits, currentDone + pagesToAdd));
  };

  const handleToggleSectionCompletion = async (section: GoalSection) => {
    if (!goal) return;
    const isHatmi = detectHatmiGoal(goal);
    const maxUnits = isHatmi ? 20 : section.sectionTotalUnits || 1;
    const currentDone = section.completedUnits || 0;
    if (isHatmi) {
      if (currentDone >= maxUnits) {
        await handleSetExactPage(section, 0);
      } else {
        await handleSetExactPage(section, currentDone + 1);
      }
      return;
    }
    const isNowCompleted = section.status !== 'completed';
    const newCompletedUnits = isNowCompleted ? maxUnits : 0;
    const newSections = goal.sections.map((s) => {
      if (s.id === section.id) {
        return {
          ...s,
          completedUnits: newCompletedUnits,
          status: (isNowCompleted ? 'completed' : 'unlocked') as 'completed' | 'unlocked',
        };
      }
      return s;
    });
    const isGoalComplete = newSections.every((s) => s.status === 'completed');
    try {
      await updateGoal(goal.id, {
        sections: newSections,
        status: isGoalComplete ? 'completed' : 'in-progress',
      });
      if (isGoalComplete) {
        notify('Tebrikler 🌟 📖', 'Yol haritanızı başarıyla tamamladınız!');
      }
    } catch (e: any) {
      notify('Hata', 'Kaydetme başarısız: ' + e.message);
    }
  };

  const handleWatchVideo = () => {
    if (goal && goal.videoUrl) {
      Linking.openURL(goal.videoUrl).catch((err) =>
        notify('Hata', 'Playlist açılamadı: ' + err.message)
      );
    }
  };

  const isHatmiGoal = goal ? detectHatmiGoal(goal) : false;
  const sortedSections = useMemo(
    () => (goal && goal.sections ? [...goal.sections].sort((a, b) => a.order - b.order) : []),
    [goal]
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!goal) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Hedef Detayı" icon={<Target size={18} color="#ffffff" />} />
        <View style={{ padding: 18 }}>
          <EmptyState
            icon={<Target size={28} color={colors.primary} />}
            title="Hedef Bulunamadı"
            description="Bu hedef silinmiş veya artık erişilemiyor olabilir."
            action={<AppButton title="Geri Dön" size="sm" variant="soft" onPress={() => router.back()} />}
          />
        </View>
      </View>
    );
  }

  const isVideoGoal = goal.platform === 'YouTube';
  const totalCompletedUnits = goal.sections
    ? goal.sections.reduce((sum, s) => sum + (s.completedUnits || 0), 0)
    : 0;
  const goalTotalUnitsCount = isHatmiGoal ? 600 : goal.totalUnits || 1;
  const overallProgress =
    goalTotalUnitsCount > 0 ? (totalCompletedUnits / goalTotalUnitsCount) * 100 : 0;
  const accent = isHatmiGoal ? '#10b981' : isVideoGoal ? '#f43f5e' : colors.primary;
  const accentGradient: [string, string] = isHatmiGoal
    ? ['#10b981', '#059669']
    : isVideoGoal
      ? ['#f43f5e', '#e11d48']
      : colors.primaryGradient;
  const nextStepText = isHatmiGoal
    ? `Sıradaki: ${Math.min(30, Math.floor(totalCompletedUnits / 20) + 1)}. Cüz (${totalCompletedUnits % 20} / 20 Sayfa)`
    : goal.sections && goal.sections.length > 0
      ? `Sıradaki: ${sortedSections.find((s) => s.status !== 'completed')?.title || 'Tamamlandı'}`
      : `Sıradaki: ${goal.unitName} ${totalCompletedUnits + 1}`;

  const CircularProgress = ({ progress }: { progress: number }) => {
    const radius = 18;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (Math.min(100, Math.max(0, progress)) / 100) * circumference;
    return (
      <View style={styles.circleWrap}>
        <Svg width={44} height={44} viewBox="0 0 44 44" style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle
            cx="22"
            cy="22"
            r={radius}
            fill="none"
            stroke={isDark ? '#243047' : '#e2e8f0'}
            strokeWidth="4"
          />
          <Circle
            cx="22"
            cy="22"
            r={radius}
            fill="none"
            stroke={accent}
            strokeWidth="4"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </Svg>
        <View style={styles.circleLabel}>
          <Text style={{ fontSize: 10, fontWeight: '900', color: theme.textPrimary }}>
            %{Math.round(progress)}
          </Text>
        </View>
      </View>
    );
  };

  const CircularProgressComponent = CircularProgress;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title={goal.title}
        subtitle={isHatmiGoal ? 'Kuran Hatmi Gelişimi' : isVideoGoal ? 'Video Serisi' : 'Yol Haritası Hedefi'}
        icon={isHatmiGoal ? <BookOpen size={18} color="#ffffff" /> : <Target size={18} color="#ffffff" />}
        iconColors={accentGradient}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 16) + 32,
          gap: 16,
        }}
      >
        {/* Özet kartı */}
        <Card padded={false} accent={accent}>
          <View style={{ padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Badge
                  label={isHatmiGoal ? 'KURAN HATMİ GELİŞİMİ' : isVideoGoal ? 'VİDEO SERİSİ' : 'YOL HARİTASI HEDEFİ'}
                  color={accent}
                />
                <Text numberOfLines={2} style={[styles.summaryTitle, { color: theme.textPrimary }]}>
                  {goal.title}
                </Text>
                <Text numberOfLines={2} style={[styles.summarySub, { color: theme.textMuted }]}>
                  {nextStepText}
                </Text>
              </View>
              <View
                style={[
                  styles.percentBox,
                  { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                ]}
              >
                <Text style={[styles.percentValue, { color: accent }]}>%{Math.round(overallProgress)}</Text>
                <Text style={[styles.percentLabel, { color: theme.textMuted }]}>TAMAMLANDI</Text>
              </View>
            </View>

            <View style={{ marginTop: 16 }}>
              <View style={styles.progressHeadRow}>
                <Text style={[styles.progressHeadLabel, { color: theme.textMuted }]}>GENEL DURUM</Text>
                <Text style={[styles.progressHeadValue, { color: theme.textSecondary }]}>
                  {totalCompletedUnits} / {goalTotalUnitsCount} {isHatmiGoal ? 'Sayfa' : goal.unitName}
                  {isHatmiGoal ? ` (${(totalCompletedUnits / 20).toFixed(1)} Cüz)` : ''}
                </Text>
              </View>
              <ProgressBar value={overallProgress} color={accent} height={9} />
            </View>

            {goal.status !== 'completed' ? (
              <View style={{ marginTop: 14 }}>
                {isVideoGoal ? (
                  goal.videoUrl ? (
                    <AppButton
                      title="Oynatma Listesini Aç"
                      size="md"
                      icon={<Play size={16} color="#ffffff" fill="#ffffff" />}
                      onPress={handleWatchVideo}
                      style={{ backgroundColor: '#e11d48' }}
                    />
                  ) : null
                ) : (
                  <AppButton
                    title="Hızlı İlerleme Ekle"
                    size="md"
                    icon={<Plus size={16} color="#ffffff" />}
                    onPress={handleQuickProgress}
                  />
                )}
              </View>
            ) : (
              <View style={{ marginTop: 14 }}>
                <Badge label="🎉 HEDEF TAMAMLANDI" color="#10b981" />
              </View>
            )}
          </View>
        </Card>

        <SectionHeader
          title={isVideoGoal ? 'Video Akışı' : 'Bölümler ve Hedefler'}
          subtitle={
            isVideoGoal
              ? `${totalCompletedUnits} / ${goal.totalUnits} video tamamlandı`
              : `${sortedSections.filter((s) => s.status === 'completed').length} / ${sortedSections.length} bölüm tamamlandı`
          }
        />

        {isVideoGoal ? (
          <View style={{ gap: 10 }}>
            {Array.from({ length: goal.totalUnits }, (_, index) => {
              const videoNum = index + 1;
              const isCompleted = videoNum <= totalCompletedUnits;
              const isUnlocked = videoNum === totalCompletedUnits + 1;
              const isLocked = videoNum > totalCompletedUnits + 1;
              return (
                <View
                  key={index}
                  style={[
                    styles.videoRow,
                    {
                      backgroundColor: isLocked ? theme.cardSubtle : theme.card,
                      borderColor: isCompleted
                        ? isDark
                          ? 'rgba(16,185,129,0.3)'
                          : '#a7f3d0'
                        : isUnlocked
                          ? accent
                          : theme.cardBorder,
                      opacity: isLocked ? 0.62 : 1,
                    },
                  ]}
                >
                  <View style={{ marginRight: 12 }}>
                    {isCompleted ? (
                      <View
                        style={[
                          styles.videoIcon,
                          { backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : '#d1fae5' },
                        ]}
                      >
                        <Check size={19} color="#10b981" strokeWidth={3} />
                      </View>
                    ) : isUnlocked ? (
                      <TouchableOpacity
                        onPress={() => { void handleVideoComplete(videoNum); }}
                        style={[
                          styles.videoIcon,
                          { backgroundColor: isDark ? 'rgba(99,102,241,0.2)' : '#e0e7ff' },
                        ]}
                      >
                        <Play size={17} color={colors.primary} fill={colors.primary} />
                      </TouchableOpacity>
                    ) : (
                      <View style={[styles.videoIcon, { backgroundColor: theme.cardSubtle }]}>
                        <Lock size={16} color={theme.textMuted} />
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: '800',
                        color: isCompleted ? theme.textMuted : theme.textPrimary,
                        textDecorationLine: isCompleted ? 'line-through' : 'none',
                      }}
                    >
                      Video {videoNum}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                      {isCompleted ? 'Tamamlandı' : isUnlocked ? 'Sıradaki Adım' : 'Kilitli'}
                    </Text>
                  </View>
                  {isUnlocked ? (
                    <TouchableOpacity
                      onPress={() => { void handleVideoComplete(videoNum); }}
                      style={[
                        styles.smallAction,
                        { backgroundColor: accent },
                      ]}
                    >
                      <Text style={styles.smallActionText}>Tamamla</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {sortedSections.map((section, index) => {
              const sectionProgress =
                section.sectionTotalUnits > 0
                  ? ((section.completedUnits || 0) / section.sectionTotalUnits) * 100
                  : 0;
              const isUnlocked =
                isHatmiGoal || index === 0 || sortedSections[index - 1].status === 'completed';
              const isCompleted = section.status === 'completed';
              const isExpanded = !!expandedSections[section.id];
              const maxUnits = isHatmiGoal ? 20 : section.sectionTotalUnits || 1;

              return (
                <Card key={section.id} padded={false} accent={isCompleted ? '#10b981' : undefined}>
                  <View style={{ opacity: isUnlocked ? 1 : 0.6 }}>
                    <TouchableOpacity
                      activeOpacity={isUnlocked ? 0.7 : 1}
                      onPress={() => isUnlocked && toggleSection(section.id)}
                      style={styles.sectionRow}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, flex: 1 }}>
                        <TouchableOpacity
                          disabled={!isUnlocked}
                          onPress={() =>
                            isHatmiGoal || section.sectionTotalUnits === 1
                              ? void handleToggleSectionCompletion(section)
                              : toggleSection(section.id)
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`${section.title} ilerleme`}
                        >
                          {isCompleted ? (
                            <View
                              style={[
                                styles.sectionCircle,
                                {
                                  backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : '#d1fae5',
                                  borderColor: isDark ? 'rgba(16,185,129,0.35)' : '#a7f3d0',
                                },
                              ]}
                            >
                              <Check size={21} color="#10b981" strokeWidth={3} />
                            </View>
                          ) : isUnlocked ? (
                            <CircularProgressComponent progress={sectionProgress} />
                          ) : (
                            <View
                              style={[
                                styles.sectionCircle,
                                { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                              ]}
                            >
                              <Lock size={17} color={theme.textMuted} />
                            </View>
                          )}
                        </TouchableOpacity>

                        <View style={{ flex: 1 }}>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: 15,
                              fontWeight: '800',
                              color: isCompleted ? accent : theme.textPrimary,
                              letterSpacing: -0.2,
                            }}
                          >
                            {section.title}
                          </Text>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, marginTop: 3 }}>
                            <Text style={{ color: isCompleted ? accent : theme.textSecondary }}>
                              {section.completedUnits || 0}
                            </Text>
                            {' '}/ {maxUnits}{' '}
                            <Text style={{ fontSize: 10, fontWeight: '800' }}>
                              {(isHatmiGoal ? 'Sayfa' : goal.unitName).toUpperCase()}
                            </Text>
                          </Text>
                        </View>
                      </View>
                      {isUnlocked ? (
                        isExpanded ? (
                          <ChevronUp size={20} color={theme.textMuted} />
                        ) : (
                          <ChevronDown size={20} color={theme.textMuted} />
                        )
                      ) : null}
                    </TouchableOpacity>

                    {isUnlocked && isExpanded ? (
                      <View style={[styles.sectionBody, { borderTopColor: theme.divider }]}>
                        <View style={{ marginBottom: 12 }}>
                          <View style={styles.progressHeadRow}>
                            <Text style={[styles.progressHeadLabel, { color: theme.textMuted }]}>
                              BÖLÜM İLERLEMESİ
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '800', color: accent }}>
                              %{Math.round(sectionProgress)}
                            </Text>
                          </View>
                          <ProgressBar value={sectionProgress} color={accent} height={8} />
                        </View>

                        {/* Sayfa adım kutusu */}
                        <View
                          style={[
                            styles.stepperRow,
                            { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                          ]}
                        >
                          <TouchableOpacity
                            disabled={(section.completedUnits || 0) <= 0}
                            onPress={() =>
                              void handleSetExactPage(section, (section.completedUnits || 0) - 1)
                            }
                            style={[
                              styles.stepBtn,
                              {
                                backgroundColor: theme.card,
                                borderColor: theme.cardBorder,
                                opacity: (section.completedUnits || 0) > 0 ? 1 : 0.4,
                              },
                            ]}
                            accessibilityLabel="Bir sayfa azalt"
                          >
                            <Minus size={17} color={theme.textSecondary} />
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() =>
                              void handleSetExactPage(section, (section.completedUnits || 0) + 1)
                            }
                            style={[
                              styles.stepMainBtn,
                              { backgroundColor: isHatmiGoal ? '#059669' : accent },
                            ]}
                          >
                            <Plus size={15} color="#ffffff" />
                            <Text numberOfLines={1} style={styles.stepMainText}>
                              +1 {isHatmiGoal ? 'Sayfa' : goal.unitName} Okudum ({(section.completedUnits || 0) + 1}.)
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            disabled={(section.completedUnits || 0) >= maxUnits}
                            onPress={() =>
                              void handleSetExactPage(section, (section.completedUnits || 0) + 1)
                            }
                            style={[
                              styles.stepBtn,
                              {
                                backgroundColor: theme.card,
                                borderColor: theme.cardBorder,
                                opacity: (section.completedUnits || 0) < maxUnits ? 1 : 0.4,
                              },
                            ]}
                            accessibilityLabel="Bir sayfa artır"
                          >
                            <Plus size={17} color={theme.textSecondary} />
                          </TouchableOpacity>
                        </View>

                        {/* Sayfa kutucukları */}
                        {section.sectionTotalUnits > 1 ? (
                          <View style={{ marginTop: 14 }}>
                            <View style={styles.progressHeadRow}>
                              <Text style={[styles.progressHeadLabel, { color: theme.textMuted }]}>
                                SAYFA İŞARETLEME
                              </Text>
                              <Text style={{ fontSize: 11, fontWeight: '800', color: accent }}>
                                {section.completedUnits || 0} / {section.sectionTotalUnits}
                              </Text>
                            </View>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                              {Array.from({ length: section.sectionTotalUnits || 20 }, (_, idx) => {
                                const pageNum = idx + 1;
                                const isPageDone = (section.completedUnits || 0) >= pageNum;
                                return (
                                  <TouchableOpacity
                                    key={pageNum}
                                    onPress={() => {
                                      if (isPageDone && (section.completedUnits || 0) === pageNum) {
                                        void handleSetExactPage(section, pageNum - 1);
                                      } else {
                                        void handleSetExactPage(section, pageNum);
                                      }
                                    }}
                                    style={[
                                      styles.pageCell,
                                      {
                                        backgroundColor: isPageDone ? '#10b981' : theme.cardSubtle,
                                        borderColor: isPageDone ? '#10b981' : theme.cardBorder,
                                      },
                                    ]}
                                  >
                                    <Text
                                      style={{
                                        fontSize: 11,
                                        fontWeight: '800',
                                        color: isPageDone ? '#ffffff' : theme.textSecondary,
                                      }}
                                    >
                                      {pageNum}. S
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          </View>
                        ) : null}

                        {/* Hızlı sayfa ekleme */}
                        {section.sectionTotalUnits > 1 ? (
                          <View style={{ marginTop: 14 }}>
                            <Text style={[styles.progressHeadLabel, { color: theme.textMuted, marginBottom: 6 }]}>
                              HIZLI SAYFA MİKTARI EKLE
                            </Text>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                              <TouchableOpacity
                                onPress={() => void handleAddPagesToSection(section, 5)}
                                style={[
                                  styles.quickPageBtn,
                                  {
                                    backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : '#ecfdf5',
                                    borderColor: isDark ? 'rgba(16,185,129,0.3)' : '#a7f3d0',
                                  },
                                ]}
                              >
                                <Text style={[styles.quickPageText, { color: isDark ? '#6ee7b7' : '#047857' }]}>
                                  +5 Sayfa
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => void handleAddPagesToSection(section, 10)}
                                style={[
                                  styles.quickPageBtn,
                                  {
                                    backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : '#d1fae5',
                                    borderColor: isDark ? 'rgba(16,185,129,0.35)' : '#6ee7b7',
                                  },
                                ]}
                              >
                                <Text style={[styles.quickPageText, { color: isDark ? '#a7f3d0' : '#065f46' }]}>
                                  +10 Sayfa
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() =>
                                  void handleAddPagesToSection(
                                    section,
                                    section.sectionTotalUnits - (section.completedUnits || 0)
                                  )
                                }
                                style={[styles.quickPageBtn, { backgroundColor: '#059669', borderColor: '#059669' }]}
                              >
                                <Text style={[styles.quickPageText, { color: '#ffffff' }]}>Cüzü Bitir</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        ) : null}

                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                          <TouchableOpacity
                            onPress={() => void handleToggleSectionCompletion(section)}
                            style={[
                              styles.completeBtn,
                              {
                                backgroundColor: isCompleted ? theme.cardSubtle : accent,
                                borderColor: isCompleted ? theme.cardBorder : accent,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.completeBtnText,
                                { color: isCompleted ? theme.textSecondary : '#ffffff' },
                              ]}
                            >
                              {isCompleted
                                ? 'İptal Et / Sıfırla'
                                : isHatmiGoal
                                  ? 'Cüzün Tümünü Tamamla'
                                  : 'Bölümü Tamamla'}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingSection(section);
                              setFormProgress(
                                String(section.sectionTotalUnits - (section.completedUnits || 0))
                              );
                            }}
                            style={[
                              styles.customBtn,
                              { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                            ]}
                          >
                            <Pencil size={13} color={theme.textSecondary} />
                            <Text style={[styles.customBtnText, { color: theme.textSecondary }]}>
                              Özel Miktar
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* İlerleme ekleme modalı */}
      <Modal
        visible={editingSection !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setEditingSection(null)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setEditingSection(null)}
            />
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: theme.card,
                  paddingBottom: Math.max(insets.bottom, 16) + 12,
                },
              ]}
            >
              <View style={styles.sheetHandle} />
              <View style={[styles.sheetHeader, { borderBottomColor: theme.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>İlerleme Ekle</Text>
                  {editingSection ? (
                    <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                      {editingSection.title}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => setEditingSection(null)}
                  style={[styles.sheetClose, { backgroundColor: theme.cardSubtle }]}
                  accessibilityLabel="Kapat"
                >
                  <X size={18} color={theme.textMuted} />
                </TouchableOpacity>
              </View>

              {editingSection ? (
                <View style={{ padding: 18 }}>
                  <TextField
                    label={`EKLENEN MİKTAR (${(isHatmiGoal ? 'Sayfa' : goal.unitName).toUpperCase()})`}
                    keyboardType="numeric"
                    placeholder="0"
                    value={formProgress}
                    onChangeText={setFormProgress}
                    autoFocus
                    hint={`Kalan: ${editingSection.sectionTotalUnits - (editingSection.completedUnits || 0)} ${isHatmiGoal ? 'Sayfa' : goal.unitName}`}
                    inputStyle={{ fontSize: 20, fontWeight: '800' }}
                  />
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                    {[1, 5, 10].map((n) => (
                      <TouchableOpacity
                        key={n}
                        onPress={() => setFormProgress(String(n))}
                        style={[
                          styles.presetBtn,
                          { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.textSecondary }}>
                          +{n}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      onPress={() =>
                        setFormProgress(
                          String(
                            editingSection.sectionTotalUnits - (editingSection.completedUnits || 0)
                          )
                        )
                      }
                      style={[
                        styles.presetBtn,
                        {
                          backgroundColor: isDark ? 'rgba(16,185,129,0.14)' : '#ecfdf5',
                          borderColor: isDark ? 'rgba(16,185,129,0.3)' : '#a7f3d0',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669' }}>Tümü</Text>
                    </TouchableOpacity>
                  </View>
                  <AppButton
                    title="İlerlemeyi Kaydet"
                    size="lg"
                    onPress={() => { void handleProgressSubmit(); }}
                    style={{ marginTop: 16 }}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 24,
    marginTop: 8,
  },
  summarySub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
    lineHeight: 17,
  },
  percentBox: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
    alignItems: 'center',
    minWidth: 76,
  },
  percentValue: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  percentLabel: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginTop: 1,
  },
  progressHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressHeadLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  progressHeadValue: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  circleWrap: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  sectionBody: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingBottom: 16,
    paddingTop: 14,
  },
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 12,
  },
  videoIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallAction: {
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  smallActionText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 16,
    padding: 7,
  },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepMainBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  stepMainText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
  },
  pageCell: {
    width: '17.8%',
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPageBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 9,
    alignItems: 'center',
  },
  quickPageText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  completeBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  customBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  customBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(148,163,184,0.45)',
    marginTop: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sheetClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 7,
    alignItems: 'center',
  },
});
