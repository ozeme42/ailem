import { Check, Film, Link as LinkIcon, Minus, Play, Plus, Tag, Users } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../constants/theme';
import { FamilyMember } from '../lib/data';
import AppButton from './ui/AppButton';
import { Badge, Chip } from './ui/Misc';
import TextField from './ui/TextField';

export interface NewVideoData {
  title: string;
  totalVideos: number;
  url?: string;
  tags: string[];
  assigneeId: string;
  platform: 'YouTube' | 'Other';
}

interface NewVideoFormProps {
  initialData?: Partial<NewVideoData>;
  defaultAssigneeId?: string;
  familyMembers: FamilyMember[];
  /** Ailede kayıtlı mevcut raf/etiketler (video formunda seçilebilir) */
  existingTags?: string[];
  onSubmit: (data: NewVideoData) => void;
  onCancel: () => void;
  submitLabel?: string;
}

const PRESET_TAGS = ['Aile', 'Çocuk', 'Belgesel', 'Sohbet', 'Tarih', 'Gezi', 'Yemek', 'Film/Dizi'];
const EPISODE_PRESETS = [1, 5, 10, 20, 30];

export default function NewVideoForm({
  initialData,
  defaultAssigneeId,
  familyMembers,
  existingTags = [],
  onSubmit,
  onCancel,
  submitLabel = 'Kaydet',
}: NewVideoFormProps) {
  const { theme, isDark, colors } = useAppTheme();

  const [title, setTitle] = useState(initialData?.title || '');
  const [totalVideos, setTotalVideos] = useState(
    initialData?.totalVideos ? String(initialData.totalVideos) : '1'
  );
  const [url, setUrl] = useState(initialData?.url || '');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(initialData?.tags || []);
  const [assigneeId, setAssigneeId] = useState<string>(
    initialData?.assigneeId || defaultAssigneeId || familyMembers[0]?.id || 'shared'
  );

  const accent = '#e11d48';
  const isYouTubeUrl =
    url.toLowerCase().includes('youtube.com') || url.toLowerCase().includes('youtu.be');

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const addCustomTag = () => {
    const clean = tagInput.trim();
    if (!clean) return;
    if (!tags.includes(clean)) setTags((prev) => [...prev, clean]);
    setTagInput('');
  };

  const adjustCount = (delta: number) => {
    const cur = parseInt(totalVideos, 10) || 1;
    setTotalVideos(String(Math.max(1, cur + delta)));
  };

  const canSubmit = title.trim().length > 0 && Boolean(assigneeId);

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({
      title: title.trim(),
      totalVideos: Math.max(1, parseInt(totalVideos, 10) || 1),
      url: url.trim() || undefined,
      tags,
      assigneeId,
      platform: isYouTubeUrl ? 'YouTube' : 'Other',
    });
  };

  const customTags = Array.from(new Set([...existingTags, ...tags])).filter(
    (t) => t && !PRESET_TAGS.includes(t)
  );

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.body}
    >
      {/* Başlık */}
      <TextField
        label="VİDEO / SERİ BAŞLIĞI"
        value={title}
        onChangeText={setTitle}
        placeholder="Örn: Doğa Belgeselleri, Yemek Tarifleri..."
        icon={<Film size={17} color={accent} />}
      />

      {/* Link */}
      <View style={styles.block}>
        <View style={styles.labelRow}>
          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            VİDEO LİNKİ (İSTEĞE BAĞLI)
          </Text>
          {isYouTubeUrl ? (
            <Badge
              label="YouTube"
              color={accent}
              bg={isDark ? 'rgba(225,29,72,0.18)' : 'rgba(225,29,72,0.09)'}
              icon={<Play size={10} color={accent} fill={accent} />}
            />
          ) : null}
        </View>
        <TextField
          value={url}
          onChangeText={setUrl}
          placeholder="https://youtube.com/..."
          keyboardType="url"
          autoCapitalize="none"
          icon={<LinkIcon size={16} color={theme.textMuted} />}
        />
      </View>

      {/* Bölüm sayısı */}
      <View style={styles.block}>
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
          TOPLAM BÖLÜM SAYISI
        </Text>
        <View
          style={[
            styles.stepperCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
            },
          ]}
        >
          <View style={styles.stepperRow}>
            <TouchableOpacity
              onPress={() => adjustCount(-1)}
              activeOpacity={0.8}
              style={[
                styles.stepBtn,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : theme.cardSubtle,
                  borderColor: theme.cardBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Bölüm sayısını azalt"
            >
              <Minus size={16} color={theme.textPrimary} />
            </TouchableOpacity>
            <View
              style={[
                styles.stepValueWrap,
                {
                  backgroundColor: isDark ? 'rgba(225,29,72,0.12)' : 'rgba(225,29,72,0.07)',
                  borderColor: isDark ? 'rgba(225,29,72,0.28)' : 'rgba(225,29,72,0.18)',
                },
              ]}
            >
              <Text style={[styles.stepPrefix, { color: accent }]}>BÖLÜM</Text>
              <TextInput
                value={totalVideos}
                onChangeText={(t) => setTotalVideos(t.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                placeholder="1"
                placeholderTextColor="#e11d48"
                style={styles.stepValueInput}
              />
            </View>
            <TouchableOpacity
              onPress={() => adjustCount(1)}
              activeOpacity={0.8}
              style={[
                styles.stepBtn,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : theme.cardSubtle,
                  borderColor: theme.cardBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Bölüm sayısını artır"
            >
              <Plus size={16} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />
          <Text style={[styles.presetLabel, { color: theme.textMuted }]}>HIZLI SEÇİM</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetRow}
          >
            {EPISODE_PRESETS.map((n) => {
              const active = totalVideos === String(n);
              return (
                <Chip
                  key={n}
                  label={`${n}`}
                  active={active}
                  color={accent}
                  onPress={() => setTotalVideos(String(n))}
                  style={styles.presetChip}
                />
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Etiketler */}
      <View style={styles.block}>
        <View style={styles.labelRow}>
          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            KATEGORİ / RAF
          </Text>
          <Text style={[styles.countText, { color: theme.textMuted }]}>
            {tags.length > 0 ? `${tags.length} seçili` : 'İsteğe bağlı'}
          </Text>
        </View>
        <View style={styles.chipWrap}>
          {PRESET_TAGS.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              active={tags.includes(tag)}
              onPress={() => toggleTag(tag)}
              color={colors.primary}
            />
          ))}
          {customTags.map((tag) => {
            const active = tags.includes(tag);
            return (
              <TouchableOpacity
                key={tag}
                onPress={() => toggleTag(tag)}
                activeOpacity={0.8}
                style={[
                  styles.customChip,
                  {
                    backgroundColor: active
                      ? colors.primary
                      : isDark
                      ? 'rgba(255,255,255,0.04)'
                      : theme.card,
                    borderColor: active ? colors.primary : theme.cardBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.customChipText,
                    { color: active ? '#ffffff' : theme.textPrimary },
                  ]}
                >
                  {tag}
                </Text>
                {active ? <Text style={styles.customChipX}>✕</Text> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.customTagRow}>
          <TextField
            containerStyle={{ flex: 1 }}
            value={tagInput}
            onChangeText={setTagInput}
            onSubmitEditing={addCustomTag}
            placeholder="Özel etiket ekle..."
            returnKeyType="done"
            icon={<Tag size={15} color={theme.textMuted} />}
          />
          <TouchableOpacity
            onPress={addCustomTag}
            activeOpacity={0.82}
            style={[
              styles.addTagBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(99,102,241,0.18)'
                  : 'rgba(99,102,241,0.1)',
                borderColor: isDark
                  ? 'rgba(99,102,241,0.3)'
                  : 'rgba(99,102,241,0.18)',
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Özel etiketi ekle"
          >
            <Plus size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Kim izleyecek */}
      <View style={styles.block}>
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
          KİM İZLEYECEK?
        </Text>
        <View style={styles.memberGrid}>
          {familyMembers.map((member) => {
            const selected = assigneeId === member.id;
            const accentColor = member.color || accent;
            return (
              <TouchableOpacity
                key={member.id}
                onPress={() => setAssigneeId(member.id)}
                activeOpacity={0.84}
                style={[
                  styles.memberCard,
                  {
                    backgroundColor: selected
                      ? isDark
                        ? `${accentColor}30`
                        : `${accentColor}16`
                      : isDark
                      ? 'rgba(255,255,255,0.035)'
                      : theme.card,
                    borderColor: selected ? accentColor : theme.cardBorder,
                  },
                ]}
              >
                <View
                  style={[
                    styles.memberAvatar,
                    {
                      backgroundColor: selected ? accentColor : `${accentColor}20`,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.memberAvatarText,
                      { color: selected ? '#ffffff' : accentColor },
                    ]}
                  >
                    {member.avatar && member.avatar.length <= 4
                      ? member.avatar
                      : member.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.memberName,
                      { color: selected ? theme.textPrimary : theme.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {member.name}
                  </Text>
                  <Text style={[styles.memberRole, { color: theme.textMuted }]} numberOfLines={1}>
                    {member.role || 'Üye'}
                  </Text>
                </View>
                {selected ? <Check size={15} color={accentColor} /> : null}
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            onPress={() => setAssigneeId('shared')}
            activeOpacity={0.84}
            style={[
              styles.memberCard,
              {
                backgroundColor:
                  assigneeId === 'shared'
                    ? isDark
                      ? 'rgba(99,102,241,0.24)'
                      : 'rgba(99,102,241,0.1)'
                    : isDark
                    ? 'rgba(255,255,255,0.035)'
                    : theme.card,
                borderColor:
                  assigneeId === 'shared' ? colors.primary : theme.cardBorder,
              },
            ]}
          >
            <View
              style={[
                styles.memberAvatar,
                {
                  backgroundColor:
                    assigneeId === 'shared'
                      ? colors.primary
                      : isDark
                      ? 'rgba(99,102,241,0.16)'
                      : 'rgba(99,102,241,0.1)',
                },
              ]}
            >
              <Users
                size={15}
                color={assigneeId === 'shared' ? '#ffffff' : colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.memberName,
                  {
                    color:
                      assigneeId === 'shared' ? theme.textPrimary : theme.textSecondary,
                  },
                ]}
              >
                Ortak
              </Text>
              <Text style={[styles.memberRole, { color: theme.textMuted }]}>
                Tüm aile
              </Text>
            </View>
            {assigneeId === 'shared' ? <Check size={15} color={colors.primary} /> : null}
          </TouchableOpacity>
        </View>
      </View>

      {/* Eylemler */}
      <View style={styles.footerRow}>
        <AppButton
          title="Vazgeç"
          variant="secondary"
          size="md"
          onPress={onCancel}
          style={{ flex: 1 }}
        />
        <AppButton
          title={submitLabel}
          icon={<Check size={18} color="#ffffff" />}
          onPress={handleSubmit}
          disabled={!canSubmit}
          style={{ flex: 1.6 }}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 34, gap: 16 },
  block: { gap: 8 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginLeft: 2,
  },
  countText: { fontSize: 10.5, fontWeight: '700' },
  stepperCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 42,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValueWrap: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
  },
  stepPrefix: { fontSize: 8.5, fontWeight: '900', letterSpacing: 0.8 },
  stepValueInput: {
    flex: 1,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '900',
    color: '#e11d48',
    paddingVertical: 0,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(148,163,184,0.16)',
  },
  presetLabel: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginLeft: 2,
  },
  presetRow: { gap: 7, paddingRight: 4 },
  presetChip: { paddingHorizontal: 14, paddingVertical: 7 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  customChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  customChipText: { fontSize: 12, fontWeight: '800' },
  customChipX: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '900' },
  customTagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  addTagBtn: {
    width: 48,
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    borderRadius: 16,
    borderWidth: 1,
    width: '48%',
    flexGrow: 1,
  },
  memberAvatar: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: { fontSize: 12, fontWeight: '900' },
  memberName: { fontSize: 12, fontWeight: '900' },
  memberRole: { fontSize: 9.5, fontWeight: '700', marginTop: 1 },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
});
