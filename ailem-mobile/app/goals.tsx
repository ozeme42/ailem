import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import {
  AlignLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Layers,
  Link2,
  Map,
  MoreVertical,
  PlayCircle,
  Plus,
  Sparkles,
  Target,
  X,
} from 'lucide-react-native';

import { useAuth } from '../context/auth-context';
import { useAppTheme } from '../constants/theme';
import { onGoalsUpdate, addGoal, updateGoal, deleteGoal } from '../lib/dataService';
import { Goal, FamilyMember } from '../lib/data';
import {
  AppButton,
  Badge,
  Card,
  EmptyState,
  HeaderAction,
  IconTile,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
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

export default function GoalsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, isDark, colors } = useAppTheme();
  const { familyMembers } = useAuth();

  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string | 'all'>('all');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const [formType, setFormType] = useState<'book' | 'video'>('book');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAssigneeId, setFormAssigneeId] = useState('');
  const [formTotalUnits, setFormTotalUnits] = useState(100);
  const [formUnitName, setFormUnitName] = useState('sayfa');
  const [formSectionCount, setFormSectionCount] = useState(1);
  const [formSections, setFormSections] = useState<{ title: string }[]>([{ title: 'Bölüm 1' }]);
  const [formVideoUrl, setFormVideoUrl] = useState('');

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  useEffect(() => {
    let unsubscribe: any;
    try {
      unsubscribe = onGoalsUpdate((data: Goal[]) => {
        setGoals(data);
        setLoading(false);
      });
    } catch (e) {
      console.log('Error fetching goals:', e);
      setLoading(false);
    }
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (editingGoal) {
      const isVideo = editingGoal.platform === 'YouTube';
      setFormType(isVideo ? 'video' : 'book');
      setFormTitle(editingGoal.title);
      setFormDescription(editingGoal.description || '');
      setFormAssigneeId(editingGoal.assigneeId);
      setFormTotalUnits(editingGoal.totalUnits);
      setFormUnitName(editingGoal.unitName);
      setFormSectionCount(editingGoal.sectionCount || 1);
      setFormSections(
        editingGoal.sections
          ? editingGoal.sections.map((s) => ({ title: s.title }))
          : [{ title: 'Bölüm 1' }]
      );
      setFormVideoUrl(editingGoal.videoUrl || '');
    } else {
      setFormType('book');
      setFormTitle('');
      setFormDescription('');
      setFormAssigneeId(familyMembers && familyMembers.length > 0 ? familyMembers[0].id : '');
      setFormTotalUnits(100);
      setFormUnitName('sayfa');
      setFormSectionCount(1);
      setFormSections([{ title: 'Bölüm 1' }]);
      setFormVideoUrl('');
    }
  }, [editingGoal, isFormOpen, familyMembers]);

  const handleTypeChange = (type: 'book' | 'video') => {
    setFormType(type);
    if (type === 'video') {
      setFormUnitName('video');
      setFormSectionCount(1);
      setFormSections([{ title: formTitle || 'Video Listesi' }]);
    } else {
      setFormUnitName('sayfa');
      setFormSectionCount(1);
      setFormSections([{ title: 'Bölüm 1' }]);
    }
  };

  const handleSectionCountChange = (text: string) => {
    const count = parseInt(text) || 0;
    setFormSectionCount(count);
    setFormSections((prev) => {
      const next = [...prev];
      if (next.length < count) {
        for (let i = next.length; i < count; i++) {
          next.push({ title: `Bölüm ${i + 1}` });
        }
      } else if (next.length > count) {
        next.splice(Math.max(0, count));
      }
      return next;
    });
  };

  const handleCreateHatimGoal = async (targetMemberId?: string) => {
    const assigneeId =
      targetMemberId ||
      (selectedMemberId !== 'all'
        ? selectedMemberId
        : familyMembers && familyMembers.length > 0
          ? familyMembers[0].id
          : '');
    if (!assigneeId) {
      notify('Hata', 'Lütfen hatim yapacak aile üyesini seçin.');
      return;
    }
    const assignee = familyMembers.find((m) => m.id === assigneeId);
    const sectionsData = Array.from({ length: 30 }, (_, idx) => ({
      id: Date.now().toString() + idx,
      title: `${idx + 1}. Cüz`,
      order: idx + 1,
      sectionTotalUnits: 20,
      completedUnits: 0,
      status: 'unlocked' as const,
    }));
    const goalData = {
      title: '📖 Kutsal Kuran-ı Kerim Hatmi',
      description: '30 Cüzlük (Her Cüz 20 sayfa, Toplam 600 sayfa) Kuran-ı Kerim Hatmi Yol Haritası.',
      assigneeId,
      sections: sectionsData,
      totalUnits: 600,
      unitName: 'Sayfa',
      sectionCount: 30,
      status: 'in-progress' as const,
    };
    try {
      await addGoal(goalData as any);
      notify(
        'Hayırlı Olsun ✨ 📖',
        `${assignee?.name || 'Seçilen üye'} için 30 Cüz (600 Sayfa) Kuran-ı Kerim Hatmi yol haritası başarıyla oluşturuldu!`
      );
    } catch (e: any) {
      notify('Hata', 'Hatim yol haritası oluşturulamadı: ' + e.message);
    }
  };

  const handleApplyHatimTemplate = () => {
    setFormType('book');
    setFormTitle('📖 Kutsal Kuran-ı Kerim Hatmi');
    setFormDescription('30 Cüz (Her Cüz 20 sayfa, Toplam 600 sayfa) Kuran-ı Kerim Hatmi Yol Haritası.');
    setFormTotalUnits(600);
    setFormUnitName('Sayfa');
    setFormSectionCount(30);
    setFormSections(Array.from({ length: 30 }, (_, i) => ({ title: `${i + 1}. Cüz` })));
  };

  const handleSaveGoal = async () => {
    if (!formTitle.trim()) {
      notify('Hata', 'Lütfen bir başlık girin.');
      return;
    }
    if (!formAssigneeId) {
      notify('Hata', 'Lütfen sorumlu aile üyesini seçin.');
      return;
    }
    if (formType === 'video' && !formVideoUrl.trim()) {
      notify('Hata', 'Lütfen video/playlist linki girin.');
      return;
    }
    if (!Number.isFinite(formTotalUnits) || formTotalUnits <= 0) {
      notify('Hata', 'Toplam birim 0’dan büyük olmalıdır.');
      return;
    }
    if (formType === 'book' && (formSectionCount < 1 || formSections.length < 1)) {
      notify('Hata', 'En az 1 bölüm olmalıdır.');
      return;
    }

    const sectionCount = formType === 'video' ? 1 : Math.max(1, formSectionCount);
    const unitsPerSection = Math.floor(formTotalUnits / sectionCount);
    const remainderUnits = formTotalUnits % sectionCount;
    const sourceSections =
      formType === 'video'
        ? [{ title: formTitle.trim() || 'Video Listesi' }]
        : formSections.slice(0, sectionCount);

    const sectionsData = sourceSections.map((section, idx) => {
      const existingSec = editingGoal && editingGoal.sections && editingGoal.sections[idx];
      const sectionTotal = unitsPerSection + (idx < remainderUnits ? 1 : 0);
      const completedUnits = existingSec
        ? Math.max(0, Math.min(sectionTotal, existingSec.completedUnits || 0))
        : 0;
      const isSecCompleted = sectionTotal > 0 && completedUnits >= sectionTotal;
      return {
        id: existingSec ? existingSec.id : Date.now().toString() + idx,
        title: section.title.trim() || `Bölüm ${idx + 1}`,
        order: idx + 1,
        sectionTotalUnits: sectionTotal,
        completedUnits,
        status: (isSecCompleted ? 'completed' : 'unlocked') as 'unlocked' | 'completed',
      };
    });
    const isGoalComplete = sectionsData.length > 0 && sectionsData.every((s) => s.status === 'completed');
    const goalData = {
      title: formTitle,
      description: formDescription,
      assigneeId: formAssigneeId,
      sections: sectionsData,
      totalUnits: formTotalUnits,
      unitName: formType === 'video' ? 'video' : formUnitName,
      sectionCount,
      status: (isGoalComplete ? 'completed' : 'in-progress') as 'completed' | 'in-progress',
      platform: formType === 'video' ? ('YouTube' as const) : undefined,
      videoUrl: formType === 'video' ? formVideoUrl : undefined,
    };

    try {
      if (editingGoal) {
        await updateGoal(editingGoal.id, goalData as any);
        notify('Başarılı', 'Yol haritası güncellendi.');
      } else {
        await addGoal(goalData as any);
        notify('Başarılı', 'Yeni yol haritası oluşturuldu.');
      }
      setIsFormOpen(false);
      setEditingGoal(null);
    } catch (e: any) {
      notify('Hata', 'Kayıt sırasında hata oluştu: ' + e.message);
    }
  };

  const handleOpenOptions = (goal: Goal) => {
    const openEdit = () => {
      setEditingGoal(goal);
      setIsFormOpen(true);
    };
    const deleteNow = async () => {
      try {
        await deleteGoal(goal.id);
      } catch (e: any) {
        notify('Hata', 'Silme başarısız: ' + e.message);
      }
    };
    if (Platform.OS === 'web') {
      const wantsEdit = window.confirm(
        `"${goal.title}" hedefini düzenlemek istiyor musunuz?\n\nTamam: Düzenle\nİptal: Silme seçeneğine geç`
      );
      if (wantsEdit) {
        openEdit();
      } else if (window.confirm(`"${goal.title}" hedefini kalıcı olarak silmek istediğinize emin misiniz?`)) {
        void deleteNow();
      }
      return;
    }
    Alert.alert('Hedef Seçenekleri', `"${goal.title}" hedefini düzenlemek veya silmek mi istiyorsunuz?`, [
      { text: 'Düzenle', onPress: openEdit },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          Alert.alert(
            'Silme Onayı',
            `"${goal.title}" hedefini kalıcı olarak silmek istediğinize emin misiniz?`,
            [
              { text: 'İptal', style: 'cancel' },
              { text: 'Evet, Sil', style: 'destructive', onPress: () => { void deleteNow(); } },
            ]
          );
        },
      },
      { text: 'İptal', style: 'cancel' },
    ]);
  };

  const getNextStepTitle = (goal: Goal) => {
    const isVideoGoal = goal.platform === 'YouTube';
    const totalCompletedUnits = goal.sections
      ? goal.sections.reduce((acc, section) => acc + (section.completedUnits || 0), 0)
      : 0;
    if (totalCompletedUnits >= goal.totalUnits) return 'Tüm hedefler tamamlandı!';
    if (isVideoGoal) return `Sıradaki: Video ${totalCompletedUnits + 1}`;
    if (goal.sections) {
      const sorted = [...goal.sections].sort((a, b) => a.order - b.order);
      for (const section of sorted) {
        if (section.status !== 'completed') return section.title;
      }
    }
    return 'Tüm hedefler tamamlandı!';
  };

  const filteredGoals = useMemo(() => {
    if (selectedMemberId === 'all') return goals;
    return goals.filter((goal) => goal.assigneeId === selectedMemberId);
  }, [goals, selectedMemberId]);

  const openNewGoal = () => {
    setEditingGoal(null);
    setIsFormOpen(true);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Yol Haritaları"
        subtitle="Hedefler ve gelişim"
        icon={<Target size={18} color="#ffffff" />}
        iconColors={colors.primaryGradient}
        right={
          <HeaderAction onPress={openNewGoal} label="Yeni hedef" variant="solid" tint={colors.primary}>
            <Plus size={20} color="#ffffff" strokeWidth={2.6} />
          </HeaderAction>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 32 }}
      >
        {/* Üye filtresi */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, paddingVertical: 6, gap: 10 }}
        >
          <TouchableOpacity
            onPress={() => setSelectedMemberId('all')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Tüm üyeler"
            style={{ alignItems: 'center', width: 62 }}
          >
            <View
              style={[
                styles.filterAvatar,
                {
                  backgroundColor:
                    selectedMemberId === 'all'
                      ? isDark
                        ? 'rgba(99,102,241,0.22)'
                        : '#eef2ff'
                      : theme.card,
                  borderColor: selectedMemberId === 'all' ? colors.primary : theme.cardBorder,
                },
              ]}
            >
              <Map size={21} color={selectedMemberId === 'all' ? colors.primary : theme.textMuted} />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.filterLabel,
                { color: selectedMemberId === 'all' ? colors.primary : theme.textMuted },
              ]}
            >
              Tümü
            </Text>
          </TouchableOpacity>

          {familyMembers?.map((member) => {
            const active = selectedMemberId === member.id;
            return (
              <TouchableOpacity
                key={member.id}
                onPress={() => setSelectedMemberId(member.id)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={member.name}
                style={{ alignItems: 'center', width: 62 }}
              >
                <View
                  style={[
                    styles.filterAvatar,
                    {
                      backgroundColor: member.color || colors.primary,
                      borderColor: active ? colors.primary : 'transparent',
                      borderWidth: active ? 2.5 : 0,
                    },
                  ]}
                >
                  <Text style={styles.filterInitial}>{member.name.charAt(0)}</Text>
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.filterLabel, { color: active ? theme.textPrimary : theme.textMuted }]}
                >
                  {member.name.split(' ')[0]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={{ paddingHorizontal: 18, paddingTop: 8, gap: 16 }}>
          {/* Kuran Hatmi hızlı başlat */}
          <Card padded={false} accent="#10b981">
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => { void handleCreateHatimGoal(); }}
              accessibilityRole="button"
              accessibilityLabel="Kuran Hatmi oluştur"
              style={styles.hatimBanner}
            >
              <IconTile colors={['#10b981', '#059669']} size={44} radius={14}>
                <BookOpen size={21} color="#ffffff" />
              </IconTile>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={styles.hatimEyebrow}>KURAN HATMİ</Text>
                  <Badge label="30 CÜZ • 600 SAYFA" color="#d97706" />
                </View>
                <Text style={[styles.hatimTitle, { color: theme.textPrimary }]}>
                  Kutsal Kuran-ı Kerim Hatmi
                </Text>
                <Text numberOfLines={1} style={[styles.hatimDesc, { color: theme.textMuted }]}>
                  Sayfa sayfa okuma ve ailece cüz hatim takibi
                </Text>
              </View>
              <View style={styles.hatimAction}>
                <Text style={styles.hatimActionText}>Başlat</Text>
                <ChevronRight size={14} color="#ffffff" />
              </View>
            </TouchableOpacity>
          </Card>

          {filteredGoals.length === 0 ? (
            <EmptyState
              icon={<Target size={28} color={colors.primary} />}
              title="Hedef Bulunamadı"
              description="Bu filtreye uygun bir hedef bulunmuyor. Yeni bir hedef oluşturarak başlayabilirsiniz."
              action={
                <AppButton
                  title="İlk Hedefi Oluştur"
                  size="sm"
                  icon={<Plus size={16} color="#ffffff" />}
                  onPress={openNewGoal}
                />
              }
            />
          ) : (
            filteredGoals.map((goal) => {
              const isHatmiGoal = detectHatmiGoal(goal);
              const assignee = familyMembers?.find((m) => m.id === goal.assigneeId);
              const isVideoGoal = goal.platform === 'YouTube';
              const totalCompletedUnits = goal.sections
                ? goal.sections.reduce((acc, s) => acc + (s.completedUnits || 0), 0)
                : 0;
              const totalGoalUnits = isHatmiGoal ? 600 : goal.totalUnits || 1;
              const progress = Math.min(100, Math.max(0, (totalCompletedUnits / totalGoalUnits) * 100));
              const totalSections = goal.sections ? goal.sections.length : 0;
              const completedSectionsCount = goal.sections
                ? goal.sections.filter(
                    (s) =>
                      s.status === 'completed' ||
                      (isHatmiGoal
                        ? (s.completedUnits || 0) >= 20
                        : (s.completedUnits || 0) >= (s.sectionTotalUnits || 1))
                  ).length
                : 0;
              const currentJuzNum = Math.min(30, Math.floor(totalCompletedUnits / 20) + 1);
              const currentJuzPage = totalCompletedUnits % 20;

              const accent = isHatmiGoal ? '#10b981' : isVideoGoal ? '#f43f5e' : colors.primary;
              const typeLabel = isHatmiGoal ? 'KURAN HATMİ' : isVideoGoal ? 'VİDEO SERİSİ' : 'YOL HARİTASI';
              const typeGradient: [string, string] = isHatmiGoal
                ? ['#10b981', '#059669']
                : isVideoGoal
                  ? ['#f43f5e', '#e11d48']
                  : colors.primaryGradient;
              const nextLabel = isHatmiGoal
                ? `${currentJuzNum}. Cüz (${currentJuzPage} / 20 Sayfa)`
                : getNextStepTitle(goal);

              return (
                <Card key={goal.id} padded={false} accent={accent}>
                  <View style={{ padding: 15 }}>
                    <View style={styles.cardTopRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' }}>
                        <Badge label={typeLabel} color={accent} />
                        {assignee ? (
                          <View
                            style={[
                              styles.assigneeChip,
                              { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                            ]}
                          >
                            <View
                              style={[
                                styles.assigneeDot,
                                { backgroundColor: assignee.color || colors.primary },
                              ]}
                            >
                              <Text style={styles.assigneeInitial}>{assignee.name.charAt(0)}</Text>
                            </View>
                            <Text numberOfLines={1} style={[styles.assigneeName, { color: theme.textSecondary }]}>
                              {assignee.name}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <TouchableOpacity
                        onPress={() => handleOpenOptions(goal)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityRole="button"
                        accessibilityLabel={`${goal.title} seçenekleri`}
                        style={[
                          styles.optionsBtn,
                          { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                        ]}
                      >
                        <MoreVertical size={16} color={theme.textMuted} />
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => router.push({ pathname: '/goal-detail', params: { id: goal.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={`${goal.title} detayını aç`}
                    >
                      <Text numberOfLines={1} style={[styles.goalTitle, { color: theme.textPrimary }]}>
                        {goal.title}
                      </Text>
                      {goal.description ? (
                        <Text numberOfLines={2} style={[styles.goalDesc, { color: theme.textMuted }]}>
                          {goal.description}
                        </Text>
                      ) : null}

                      <View
                        style={[
                          styles.nextRow,
                          { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                        ]}
                      >
                        <Sparkles size={14} color="#f59e0b" />
                        <Text numberOfLines={1} style={[styles.nextText, { color: theme.textSecondary }]}>
                          <Text style={{ color: theme.textMuted, fontWeight: '800', fontSize: 10 }}>SIRADAKİ: </Text>
                          {nextLabel}
                        </Text>
                        {isHatmiGoal ? <Badge label="600 SAYFA" color="#10b981" /> : null}
                      </View>

                      <View style={styles.metricRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                          <Text style={[styles.metricValue, { color: accent }]}>%{Math.round(progress)}</Text>
                          <Text style={[styles.metricLabel, { color: theme.textMuted }]}>TAMAMLANDI</Text>
                        </View>
                        <Badge
                          label={
                            isHatmiGoal
                              ? `${totalCompletedUnits} / 600 Sayfa`
                              : isVideoGoal
                                ? `${totalCompletedUnits} / ${goal.totalUnits} Video`
                                : `${completedSectionsCount} / ${totalSections} Bölüm`
                          }
                          color={theme.textSecondary}
                          bg={theme.cardSubtle}
                        />
                      </View>
                    </TouchableOpacity>

                    <ProgressBar value={progress} color={accent} height={8} />

                    <View style={[styles.footerRow, { borderTopColor: theme.divider }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <CheckCircle2 size={14} color={accent} />
                        <Text numberOfLines={1} style={[styles.footerText, { color: theme.textSecondary }]}>
                          {isHatmiGoal
                            ? `${completedSectionsCount} / 30 Cüz Tamamlandı`
                            : isVideoGoal
                              ? `${totalCompletedUnits} / ${goal.totalUnits} Video İzlendi`
                              : `${completedSectionsCount} / ${totalSections} Bölüm Bitti`}
                        </Text>
                      </View>
                      <Text style={[styles.footerRemaining, { color: theme.textMuted }]}>
                        {isHatmiGoal
                          ? `${30 - completedSectionsCount} CÜZ KALDI`
                          : isVideoGoal
                            ? `${goal.totalUnits - totalCompletedUnits} VİDEO KALDI`
                            : `${totalSections - completedSectionsCount} BÖLÜM KALDI`}
                      </Text>
                    </View>

                    {/* Bölüm zinciri */}
                    <View style={{ flexDirection: 'row', gap: 4, marginTop: 10 }}>
                      {Array.from({ length: isHatmiGoal ? 30 : Math.max(1, totalSections) }).map((_, secIdx) => {
                        const isSecDone = isHatmiGoal
                          ? goal.sections && goal.sections[secIdx]
                            ? (goal.sections[secIdx].completedUnits || 0) >= 20
                            : secIdx < completedSectionsCount
                          : goal.sections && goal.sections[secIdx]
                            ? goal.sections[secIdx].status === 'completed'
                            : secIdx < completedSectionsCount;
                        const isCurrentSec =
                          !isSecDone &&
                          (isHatmiGoal
                            ? secIdx === Math.min(29, completedSectionsCount)
                            : secIdx === completedSectionsCount);
                        return (
                          <View
                            key={secIdx}
                            style={{
                              flex: 1,
                              height: 5,
                              borderRadius: 3,
                              backgroundColor: isSecDone
                                ? accent
                                : isCurrentSec
                                  ? '#fbbf24'
                                  : theme.isDark
                                    ? 'rgba(255,255,255,0.08)'
                                    : '#e2e8f0',
                            }}
                          />
                        );
                      })}
                    </View>
                  </View>
                </Card>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Oluştur / Düzenle */}
      <Modal
        visible={isFormOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setIsFormOpen(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsFormOpen(false)}
            />
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: theme.card,
                  paddingBottom: Math.max(insets.bottom, 16) + 8,
                },
              ]}
            >
              <View style={styles.sheetHandle} />
              <View style={[styles.sheetHeader, { borderBottomColor: theme.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>
                    {editingGoal ? 'Yol Haritasını Düzenle' : 'Yeni Yol Haritası'}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textMuted, marginTop: 2 }}>
                    {formType === 'video' ? 'Video serisi takibi' : 'Kitap, ders veya hatim hedefi'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setIsFormOpen(false)}
                  style={[styles.sheetClose, { backgroundColor: theme.cardSubtle }]}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat"
                >
                  <X size={18} color={theme.textMuted} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 18, paddingBottom: 24, gap: 14 }}
                keyboardShouldPersistTaps="handled"
              >
                <SegmentedControl
                  options={[
                    { key: 'book', label: 'Kitap / Döküman', icon: <BookOpen size={16} color={formType === 'book' ? colors.primary : theme.textMuted} /> },
                    { key: 'video', label: 'Video Listesi', icon: <PlayCircle size={16} color={formType === 'video' ? colors.primary : theme.textMuted} /> },
                  ]}
                  value={formType}
                  onChange={(v) => handleTypeChange(v as 'book' | 'video')}
                />

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleApplyHatimTemplate}
                  style={[
                    styles.templateBtn,
                    {
                      backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : '#ecfdf5',
                      borderColor: isDark ? 'rgba(16,185,129,0.3)' : '#a7f3d0',
                    },
                  ]}
                >
                  <BookOpen size={18} color="#10b981" />
                  <Text style={[styles.templateText, { color: isDark ? '#6ee7b7' : '#047857' }]}>
                    30 Cüz (600 Sayfa) Kuran Hatmi Şablonunu Yükle
                  </Text>
                  <Sparkles size={14} color="#10b981" />
                </TouchableOpacity>

                <TextField
                  label="BAŞLIK"
                  placeholder={formType === 'book' ? 'Kitap veya hedef konusu adı...' : 'YouTube Oynatma Listesi adı...'}
                  value={formTitle}
                  onChangeText={setFormTitle}
                />

                <View>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>SORUMLU KİŞİ</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {familyMembers?.map((member: FamilyMember) => {
                      const selected = formAssigneeId === member.id;
                      return (
                        <TouchableOpacity
                          key={member.id}
                          onPress={() => setFormAssigneeId(member.id)}
                          activeOpacity={0.8}
                          style={[
                            styles.memberOption,
                            {
                              backgroundColor: selected
                                ? isDark
                                  ? 'rgba(99,102,241,0.18)'
                                  : '#eef2ff'
                                : theme.cardSubtle,
                              borderColor: selected ? colors.primary : theme.cardBorder,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.memberOptionAvatar,
                              { backgroundColor: member.color || colors.primary },
                            ]}
                          >
                            <Text style={styles.memberOptionInitial}>{member.name.charAt(0)}</Text>
                          </View>
                          <Text
                            style={[
                              styles.memberOptionText,
                              { color: selected ? colors.primary : theme.textSecondary },
                            ]}
                          >
                            {member.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {formType === 'video' ? (
                  <TextField
                    label="OYNATMA LİSTESİ URL'Sİ (YOUTUBE)"
                    placeholder="https://www.youtube.com/playlist?list=..."
                    value={formVideoUrl}
                    onChangeText={setFormVideoUrl}
                    autoCapitalize="none"
                    autoCorrect={false}
                    icon={<Link2 size={17} color={theme.textMuted} />}
                  />
                ) : (
                  <TextField
                    label="AÇIKLAMA"
                    placeholder="Hedef hakkında kısa açıklama..."
                    value={formDescription}
                    onChangeText={setFormDescription}
                    multiline
                    icon={<AlignLeft size={17} color={theme.textMuted} />}
                    inputStyle={{ minHeight: 44, paddingVertical: 8 }}
                  />
                )}

                <View
                  style={[
                    styles.formBox,
                    { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                  ]}
                >
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <TextField
                        label="MİKTAR"
                        keyboardType="numeric"
                        placeholder="100"
                        value={String(formTotalUnits)}
                        onChangeText={(val) => setFormTotalUnits(parseInt(val) || 0)}
                        inputStyle={{ textAlign: 'center' }}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <TextField
                        label="BİRİM"
                        placeholder="sayfa"
                        editable={formType !== 'video'}
                        value={formUnitName}
                        onChangeText={setFormUnitName}
                        inputStyle={{ textAlign: 'center' }}
                      />
                    </View>
                  </View>

                  {formType === 'book' ? (
                    <View style={{ marginTop: 12 }}>
                      <TextField
                        label="BÖLÜM SAYISI"
                        keyboardType="numeric"
                        placeholder="1"
                        value={String(formSectionCount)}
                        onChangeText={handleSectionCountChange}
                        icon={<Layers size={17} color={theme.textMuted} />}
                      />
                    </View>
                  ) : null}
                </View>

                {formType === 'book' && formSections.length > 0 ? (
                  <View>
                    <SectionHeader title="Bölüm Başlıkları" style={{ marginBottom: 8 }} />
                    <View style={{ gap: 8 }}>
                      {formSections.map((section, idx) => (
                        <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View
                            style={[
                              styles.sectionIndex,
                              { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder },
                            ]}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>
                              {idx + 1}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <TextField
                              placeholder={`Bölüm ${idx + 1} Başlığı`}
                              value={section.title}
                              onChangeText={(text) => {
                                setFormSections((prev) => {
                                  const next = [...prev];
                                  next[idx] = { ...next[idx], title: text };
                                  return next;
                                });
                              }}
                            />
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                <AppButton
                  title={editingGoal ? 'Değişiklikleri Kaydet' : 'Yol Haritasını Oluştur'}
                  size="lg"
                  onPress={() => { void handleSaveGoal(); }}
                  style={{ marginTop: 4 }}
                />
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  filterAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },
  filterInitial: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  hatimBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  hatimEyebrow: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: '#059669',
  },
  hatimTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginTop: 2,
  },
  hatimDesc: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  hatimAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginLeft: 8,
  },
  hatimActionText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  assigneeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
    maxWidth: 140,
  },
  assigneeDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assigneeInitial: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  assigneeName: {
    fontSize: 11,
    fontWeight: '700',
  },
  optionsBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
    lineHeight: 22,
  },
  goalDesc: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    marginTop: 3,
  },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginTop: 12,
    marginBottom: 12,
  },
  nextText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  metricValue: {
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  footerText: {
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  footerRemaining: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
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
  templateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  templateText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 7,
    marginLeft: 2,
  },
  memberOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  memberOptionAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberOptionInitial: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900',
  },
  memberOptionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  formBox: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
  },
  sectionIndex: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
