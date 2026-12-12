import { Check, Film, Link as LinkIcon, Minus, Play, Plus, Tag, Users } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { FamilyMember } from '../lib/data';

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
  onSubmit,
  onCancel,
  submitLabel = 'Kaydet',
}: NewVideoFormProps) {
  const isDark = useColorScheme() === 'dark';

  const palette = useMemo(
    () => ({
      surfaceSubtle: isDark ? '#1B1F33' : '#F1F5F9',
      border: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
      text: isDark ? '#F8FAFC' : '#0F172A',
      muted: isDark ? '#94A3B8' : '#64748B',
      subtle: isDark ? '#64748B' : '#94A3B8',
      accent: '#E11D48',
      accentSoft: isDark ? 'rgba(225, 29, 72, 0.22)' : '#FFE4E6',
      violet: '#6D28D9',
      violetSoft: isDark ? 'rgba(109, 40, 217, 0.24)' : '#EDE9FE',
    }),
    [isDark]
  );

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

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.body}
    >
      {/* Title */}
      <View style={styles.block}>
        <Text style={[styles.label, { color: palette.muted }]}>VİDEO / SERİ BAŞLIĞI</Text>
        <View
          style={[
            styles.inputWrap,
            { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
          ]}
        >
          <Film size={17} color={palette.accent} />
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Örn: Doğa Belgeselleri, Yemek Tarifleri..."
            placeholderTextColor={palette.subtle}
            style={[styles.inputInner, { color: palette.text }]}
          />
        </View>
      </View>

      {/* URL */}
      <View style={styles.block}>
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: palette.muted }]}>VİDEO LİNKİ (İSTEĞE BAĞLI)</Text>
          {isYouTubeUrl ? (
            <View style={[styles.ytPill, { backgroundColor: palette.accentSoft }]}>
              <Play size={11} color={palette.accent} fill={palette.accent} />
              <Text style={[styles.ytPillText, { color: palette.accent }]}>YouTube</Text>
            </View>
          ) : null}
        </View>
        <View
          style={[
            styles.inputWrap,
            { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
          ]}
        >
          <LinkIcon size={16} color={palette.muted} />
          <TextInput
            value={url}
            onChangeText={setUrl}
            placeholder="https://youtube.com/..."
            placeholderTextColor={palette.subtle}
            keyboardType="url"
            autoCapitalize="none"
            style={[styles.inputInner, { color: palette.text }]}
          />
        </View>
      </View>

      {/* Total Episodes */}
      <View style={styles.block}>
        <Text style={[styles.label, { color: palette.muted }]}>TOPLAM BÖLÜM SAYISI</Text>
        <View style={styles.stepperRow}>
          <TouchableOpacity
            onPress={() => adjustCount(-1)}
            style={[
              styles.stepBtn,
              { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
            ]}
          >
            <Minus size={16} color={palette.text} />
          </TouchableOpacity>
          <TextInput
            value={totalVideos}
            onChangeText={(t) => setTotalVideos(t.replace(/[^0-9]/g, ''))}
            keyboardType="numeric"
            style={[
              styles.stepInput,
              {
                backgroundColor: palette.surfaceSubtle,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
          />
          <TouchableOpacity
            onPress={() => adjustCount(1)}
            style={[
              styles.stepBtn,
              { backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
            ]}
          >
            <Plus size={16} color={palette.text} />
          </TouchableOpacity>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingLeft: 4 }}
          >
            {EPISODE_PRESETS.map((n) => {
              const active = totalVideos === String(n);
              return (
                <TouchableOpacity
                  key={n}
                  onPress={() => setTotalVideos(String(n))}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: active ? palette.accent : palette.surfaceSubtle,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text style={[styles.presetChipText, { color: active ? '#FFFFFF' : palette.muted }]}>
                    {n}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Tags / Categories */}
      <View style={styles.block}>
        <Text style={[styles.label, { color: palette.muted }]}>KATEGORİ / RAF</Text>
        <View style={styles.chipWrap}>
          {PRESET_TAGS.map((tag) => {
            const active = tags.includes(tag);
            return (
              <TouchableOpacity
                key={tag}
                onPress={() => toggleTag(tag)}
                style={[
                  styles.tagChip,
                  {
                    backgroundColor: active ? palette.violet : palette.surfaceSubtle,
                    borderColor: active ? palette.violet : palette.border,
                  },
                ]}
              >
                <Text style={[styles.tagChipText, { color: active ? '#FFFFFF' : palette.text }]}>
                  {tag}
                </Text>
              </TouchableOpacity>
            );
          })}
          {tags
            .filter((t) => !PRESET_TAGS.includes(t))
            .map((tag) => (
              <TouchableOpacity
                key={tag}
                onPress={() => toggleTag(tag)}
                style={[
                  styles.tagChip,
                  { backgroundColor: palette.violet, borderColor: palette.violet },
                ]}
              >
                <Text style={[styles.tagChipText, { color: '#FFFFFF' }]}>{tag} ✕</Text>
              </TouchableOpacity>
            ))}
        </View>

        <View style={styles.customTagRow}>
          <View
            style={[
              styles.inputWrap,
              { flex: 1, backgroundColor: palette.surfaceSubtle, borderColor: palette.border },
            ]}
          >
            <Tag size={15} color={palette.muted} />
            <TextInput
              value={tagInput}
              onChangeText={setTagInput}
              onSubmitEditing={addCustomTag}
              placeholder="Özel etiket ekle..."
              placeholderTextColor={palette.subtle}
              style={[styles.inputInner, { color: palette.text }]}
            />
          </View>
          <TouchableOpacity
            onPress={addCustomTag}
            style={[styles.addTagBtn, { backgroundColor: palette.violetSoft }]}
          >
            <Plus size={18} color={palette.violet} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Member Assignment */}
      <View style={styles.block}>
        <Text style={[styles.label, { color: palette.muted }]}>KİM İZLEYECEK?</Text>
        <View style={styles.chipWrap}>
          {familyMembers.map((member) => {
            const selected = assigneeId === member.id;
            const accent = member.color || palette.accent;
            return (
              <TouchableOpacity
                key={member.id}
                onPress={() => setAssigneeId(member.id)}
                style={[
                  styles.memberChip,
                  {
                    backgroundColor: selected ? accent : palette.surfaceSubtle,
                    borderColor: selected ? accent : palette.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.memberDot,
                    { backgroundColor: selected ? 'rgba(255,255,255,0.24)' : `${accent}22` },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: selected ? '#FFFFFF' : accent,
                    }}
                  >
                    {member.avatar && member.avatar.length <= 4
                      ? member.avatar
                      : member.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <Text
                  style={[styles.tagChipText, { color: selected ? '#FFFFFF' : palette.text }]}
                >
                  {member.name}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            onPress={() => setAssigneeId('shared')}
            style={[
              styles.memberChip,
              {
                backgroundColor: assigneeId === 'shared' ? palette.violet : palette.surfaceSubtle,
                borderColor: assigneeId === 'shared' ? palette.violet : palette.border,
              },
            ]}
          >
            <Users size={14} color={assigneeId === 'shared' ? '#FFFFFF' : palette.muted} />
            <Text
              style={[
                styles.tagChipText,
                { color: assigneeId === 'shared' ? '#FFFFFF' : palette.text },
              ]}
            >
              Ortak
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Footer Actions */}
      <View style={styles.footerRow}>
        <TouchableOpacity
          onPress={onCancel}
          style={[styles.cancelBtn, { backgroundColor: palette.surfaceSubtle }]}
        >
          <Text style={[styles.cancelBtnText, { color: palette.text }]}>Vazgeç</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!canSubmit}
          style={[
            styles.saveBtn,
            { backgroundColor: palette.accent, opacity: canSubmit ? 1 : 0.45 },
          ]}
        >
          <Check size={18} color="#FFFFFF" />
          <Text style={styles.saveBtnText}>{submitLabel}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 34, gap: 16 },
  block: { gap: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  ytPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  ytPillText: { fontSize: 10, fontWeight: '800' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
  },
  inputInner: { flex: 1, fontSize: 14, fontWeight: '600' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 42,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepInput: {
    width: 58,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
  },
  presetChip: {
    paddingHorizontal: 11,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipText: { fontSize: 12, fontWeight: '800' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  tagChipText: { fontSize: 12, fontWeight: '700' },
  customTagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  addTagBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  memberDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 15, fontWeight: '700' },
  saveBtn: {
    flex: 1.6,
    height: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
