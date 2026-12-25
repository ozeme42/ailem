import React, { useMemo, useState } from 'react';
import {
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
import { useRouter } from 'expo-router';
import {
  Award,
  Check,
  Key,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Shield,
  Sparkles,
  Star,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react-native';
import { updatePassword } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/auth-context';
import { auth, db } from '../lib/firebase';
import type { FamilyMember } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Badge,
  Card,
  Chip,
  EmptyState,
  IconTile,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  TextField,
} from '../components/ui';

type ProfileTab = 'overview' | 'members' | 'security';
type MemberRole = 'Anne' | 'Baba' | 'Kız Çocuk' | 'Erkek Çocuk' | 'Bebek';

const PRESET_AVATARS = ['👨', '👩', '👧', '👦', '👶', '🦁', '🐼', '🦊', '🦄', '🦖', '🚀', '🎨', '🎸', '⚽'];
const PRESET_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#f97316', '#14b8a6'];
const MEMBER_ROLES: MemberRole[] = ['Anne', 'Baba', 'Kız Çocuk', 'Erkek Çocuk', 'Bebek'];

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, userName, userRole, familyName, familyId, familyMembers, logout } = useAuth();
  const { theme, isDark, colors } = useAppTheme();

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');

  // Şifre değiştirme
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState({ text: '', type: 'error' as 'error' | 'success' });

  // Üye yönetimi
  const [memberModalVisible, setMemberModalVisible] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<MemberRole>('Kız Çocuk');
  const [memberAvatar, setMemberAvatar] = useState('👧');
  const [memberColor, setMemberColor] = useState('#6366f1');
  const [memberLoading, setMemberLoading] = useState(false);

  const currentUserMember = useMemo(() => {
    if (!familyMembers?.length) return null;
    const byUid = user?.uid ? familyMembers.find((m) => m.id === user.uid) : null;
    if (byUid) return byUid;
    const byName = userName
      ? familyMembers.find((m) => m.name.toLocaleLowerCase('tr-TR') === userName.toLocaleLowerCase('tr-TR'))
      : null;
    if (byName) return byName;
    const byEmail = user?.email
      ? familyMembers.find((m) => m.name.toLocaleLowerCase('tr-TR') === user.email!.split('@')[0].toLocaleLowerCase('tr-TR'))
      : null;
    return byEmail || familyMembers[0];
  }, [familyMembers, user, userName]);

  const displayName = currentUserMember?.name || userName || user?.email?.split('@')[0] || 'Kullanıcı';
  const displayRole = currentUserMember?.role || userRole || 'Üye';
  const starBalance = currentUserMember?.starBalance ?? 0;
  const totalStars = currentUserMember?.totalStarsEarned ?? 0;
  const level = currentUserMember?.level ?? 1;
  const xp = currentUserMember?.xp ?? 0;

  /* ───────────── Şifre değiştirme ───────────── */
  const handleChangePassword = async () => {
    setPasswordMessage({ text: '', type: 'error' });
    if (!newPassword || !confirmPassword) {
      setPasswordMessage({ text: 'Lütfen tüm alanları doldurun.', type: 'error' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMessage({ text: 'Şifre en az 6 karakter olmalıdır.', type: 'error' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ text: 'Şifreler eşleşmiyor.', type: 'error' });
      return;
    }

    try {
      setPasswordLoading(true);
      if (auth.currentUser) {
        await updatePassword(auth.currentUser, newPassword);
        setPasswordMessage({ text: 'Şifreniz başarıyla güncellendi.', type: 'success' });
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPasswordMessage({ text: 'Kullanıcı oturumu bulunamadı.', type: 'error' });
      }
    } catch (e: any) {
      if (e.code === 'auth/requires-recent-login') {
        setPasswordMessage({
          text: 'Güvenlik nedeniyle şifre değiştirmeden önce çıkış yapıp tekrar giriş yapmalısınız.',
          type: 'error',
        });
      } else {
        setPasswordMessage({ text: e.message || 'Şifre değiştirilirken hata oluştu.', type: 'error' });
      }
    } finally {
      setPasswordLoading(false);
    }
  };

  /* ───────────── Üye yönetimi ───────────── */
  const handleOpenAddModal = () => {
    setEditingMember(null);
    setMemberName('');
    setMemberRole('Kız Çocuk');
    setMemberAvatar('👧');
    setMemberColor('#6366f1');
    setMemberModalVisible(true);
  };

  const handleOpenEditModal = (member: FamilyMember) => {
    setEditingMember(member);
    setMemberName(member.name);
    setMemberRole(member.role as MemberRole);
    setMemberAvatar(member.avatar || '👧');
    setMemberColor(member.color || '#6366f1');
    setMemberModalVisible(true);
  };

  const handleSaveMember = async () => {
    if (!memberName.trim()) {
      notify('Eksik Bilgi', 'Lütfen üye adını girin.');
      return;
    }
    if (!familyId) return;

    try {
      setMemberLoading(true);
      let updatedMembers: FamilyMember[] = [...familyMembers];

      if (editingMember) {
        updatedMembers = familyMembers.map((m) =>
          m.id === editingMember.id
            ? { ...m, name: memberName.trim(), role: memberRole, avatar: memberAvatar, color: memberColor }
            : m
        );
      } else {
        const newMember: FamilyMember = {
          id: `member-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
          name: memberName.trim(),
          role: memberRole,
          avatar: memberAvatar,
          color: memberColor,
          completedTasks: 0,
          level: 1,
          xp: 0,
          streak: 0,
          badges: [],
          mood: 'happy',
          status: 'offline',
          starBalance: 0,
          totalStarsEarned: 0,
          stickerBalance: 0,
          totalStickersEarned: 0,
          totalBigRewardsEarned: 0,
          stickerCollection: [],
        };
        updatedMembers.push(newMember);
      }

      await updateDoc(doc(db, 'families', familyId), { members: updatedMembers });
      setMemberModalVisible(false);
      setEditingMember(null);
    } catch (e: any) {
      notify('Hata', e?.message || 'Üye kaydedilemedi.');
    } finally {
      setMemberLoading(false);
    }
  };

  const handleDeleteMember = (member: FamilyMember) => {
    if (!familyId) return;
    if (familyMembers.length <= 1) {
      notify('Uyarı', 'Ailede en az bir üye kalmalıdır.');
      return;
    }
    const runDelete = async () => {
      try {
        const updatedMembers = familyMembers.filter((m) => m.id !== member.id);
        await updateDoc(doc(db, 'families', familyId), { members: updatedMembers });
      } catch (e: any) {
        notify('Hata', e?.message || 'Üye silinemedi.');
      }
    };
    const message = `"${member.name}" aileden çıkarılsın mı? Bu işlem geri alınamaz.`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Üyeyi Sil', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { void runDelete(); } },
    ]);
  };

  const handleLogout = () => {
    const doLogout = async () => {
      await logout();
      router.replace('/login');
    };
    const message = 'Çıkış yapmak istediğinize emin misiniz?';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void doLogout();
      return;
    }
    Alert.alert('Oturumu Kapat', message, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış Yap', style: 'destructive', onPress: () => { void doLogout(); } },
    ]);
  };

  const totalBadges = currentUserMember?.badges?.length ?? 0;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Profil & Ayarlar"
        subtitle={familyName ? `${familyName} • ${familyMembers.length} üye` : 'Aile hesabınız'}
        icon={<User size={19} color="#fff" />}
        iconColors={colors.primaryGradientSoft}
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: Math.max(insets.bottom, 16) + 28,
          gap: 14,
        }}
        showsVerticalScrollIndicator={false}
      >
        <SegmentedControl<ProfileTab>
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { key: 'overview', label: 'Genel Bakış', icon: <Sparkles size={14} color={activeTab === 'overview' ? colors.primary : theme.textMuted} /> },
            { key: 'members', label: 'Üyeler', icon: <Users size={14} color={activeTab === 'members' ? colors.primary : theme.textMuted} /> },
            { key: 'security', label: 'Güvenlik', icon: <Key size={14} color={activeTab === 'security' ? colors.primary : theme.textMuted} /> },
          ]}
        />

        {/* ───────────── GENEL BAKIŞ ───────────── */}
        {activeTab === 'overview' && (
          <>
            <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
              <View
                style={[
                  styles.avatarBig,
                  {
                    backgroundColor: currentUserMember?.color || colors.primary,
                    shadowColor: currentUserMember?.color || colors.primary,
                  },
                ]}
              >
                <Text style={styles.avatarBigText}>{currentUserMember?.avatar || '👤'}</Text>
              </View>
              <Text style={{ fontSize: 21, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.4 }}>
                {displayName}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                <Mail size={13} color={theme.textMuted} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted }} numberOfLines={1}>
                  {user?.email || 'E-posta yok'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 12 }}>
                <Badge label={displayRole} color={colors.primary} />
                {familyName ? <Badge label={familyName} color={theme.semantic.success} /> : null}
                {totalBadges > 0 ? <Badge label={`${totalBadges} rozet`} color={theme.semantic.warning} /> : null}
              </View>
            </Card>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Card style={{ flex: 1, alignItems: 'center' }} padded>
                <IconTile colors={['#6366f1', '#4f46e5']} size={36}>
                  <Award size={18} color="#fff" />
                </IconTile>
                <Text style={[styles.statValue, { color: theme.textPrimary }]}>{level}</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>Seviye</Text>
              </Card>
              <Card style={{ flex: 1, alignItems: 'center' }} padded>
                <IconTile colors={['#0ea5e9', '#0284c7']} size={36}>
                  <Star size={18} color="#fff" />
                </IconTile>
                <Text style={[styles.statValue, { color: theme.textPrimary }]}>{xp}</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>XP</Text>
              </Card>
              <Card style={{ flex: 1, alignItems: 'center' }} padded>
                <IconTile colors={['#f59e0b', '#d97706']} size={36}>
                  <Star size={18} color="#fff" />
                </IconTile>
                <Text style={[styles.statValue, { color: theme.textPrimary }]}>{starBalance}</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>Yıldız</Text>
              </Card>
            </View>

            <Card>
              <View style={styles.infoRow}>
                <IconTile colors={['#10b981', '#059669']} size={36}>
                  <Shield size={17} color="#fff" />
                </IconTile>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.infoTitle, { color: theme.textPrimary }]}>Toplam Kazanılan Yıldız</Text>
                  <Text style={[styles.infoSub, { color: theme.textMuted }]}>{totalStars} yıldız biriktirildi</Text>
                </View>
                <Badge label={`${starBalance} mevcut`} color={theme.semantic.warning} />
              </View>
            </Card>

            <AppButton
              title="Oturumu Kapat"
              variant="danger"
              icon={<LogOut size={18} color="#fff" />}
              onPress={handleLogout}
            />
          </>
        )}

        {/* ───────────── AİLE ÜYELERİ ───────────── */}
        {activeTab === 'members' && (
          <>
            <SectionHeader
              title="Aile Üyeleri"
              subtitle={`${familyMembers.length} üye kayıtlı`}
              icon={<Users size={17} color={colors.primary} />}
              iconColors={colors.primaryGradientSoft}
              actionLabel="+ Yeni Üye"
              onAction={handleOpenAddModal}
            />

            {familyMembers.length === 0 ? (
              <EmptyState
                icon={<Users size={28} color={colors.primary} />}
                title="Henüz aile üyesi yok"
                description="Aile üyesi ekleyerek görev, ödül ve takip akışını paylaşabilirsiniz."
                action={
                  <AppButton
                    title="Yeni Üye Ekle"
                    icon={<Plus size={18} color="#fff" />}
                    onPress={handleOpenAddModal}
                  />
                }
              />
            ) : (
              familyMembers.map((member) => (
                <Card key={member.id} style={{ padding: 0 }} padded={false}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', padding: 13 }}>
                    <View
                      style={[
                        styles.memberAvatar,
                        { backgroundColor: `${member.color || colors.primary}22` },
                      ]}
                    >
                      <Text style={{ fontSize: 21 }}>{member.avatar || '👤'}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 11 }}>
                      <Text style={[styles.memberName, { color: theme.textPrimary }]} numberOfLines={1}>
                        {member.name}
                      </Text>
                      <Text style={[styles.memberRole, { color: theme.textMuted }]} numberOfLines={1}>
                        {member.role} • {member.starBalance ?? 0} ⭐ • Sv. {member.level ?? 1}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleOpenEditModal(member)}
                      style={[styles.iconBtn, { backgroundColor: theme.cardSubtle }]}
                      accessibilityRole="button"
                      accessibilityLabel={`${member.name} üyesini düzenle`}
                    >
                      <Pencil size={15} color={theme.textSecondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeleteMember(member)}
                      style={[styles.iconBtn, { backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#fef2f2' }]}
                      accessibilityRole="button"
                      accessibilityLabel={`${member.name} üyesini sil`}
                    >
                      <Trash2 size={15} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                </Card>
              ))
            )}
          </>
        )}

        {/* ───────────── GÜVENLİK ───────────── */}
        {activeTab === 'security' && (
          <Card>
            <SectionHeader
              title="Şifre Değiştir"
              subtitle="Hesabınızın giriş şifresini güncelleyin"
              icon={<Key size={17} color={colors.primary} />}
              iconColors={colors.primaryGradientSoft}
            />

            {passwordMessage.text ? (
              <View
                style={{
                  padding: 11,
                  borderRadius: 14,
                  marginBottom: 12,
                  backgroundColor:
                    passwordMessage.type === 'success'
                      ? isDark
                        ? 'rgba(16,185,129,0.14)'
                        : '#ecfdf5'
                      : isDark
                        ? 'rgba(239,68,68,0.14)'
                        : '#fef2f2',
                  borderWidth: 1,
                  borderColor:
                    passwordMessage.type === 'success'
                      ? 'rgba(16,185,129,0.3)'
                      : 'rgba(239,68,68,0.3)',
                }}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    textAlign: 'center',
                    color: passwordMessage.type === 'success' ? theme.semantic.success : '#ef4444',
                  }}
                >
                  {passwordMessage.text}
                </Text>
              </View>
            ) : null}

            <TextField
              label="Yeni Şifre"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="Yeni şifrenizi girin"
              icon={<Key size={17} color={theme.textMuted} />}
              containerStyle={{ marginBottom: 12 }}
            />
            <TextField
              label="Şifre Tekrar"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Yeni şifrenizi doğrulayın"
              icon={<Key size={17} color={theme.textMuted} />}
              containerStyle={{ marginBottom: 16 }}
              hint="Şifreniz en az 6 karakter olmalıdır."
            />
            <AppButton
              title="Şifreyi Güncelle"
              loading={passwordLoading}
              loadingTitle="Güncelleniyor..."
              onPress={handleChangePassword}
              icon={<Check size={18} color="#fff" />}
            />
          </Card>
        )}
      </ScrollView>

      {/* Üye Ekle / Düzenle Modalı */}
      <Modal
        visible={memberModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setMemberModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1, backgroundColor: theme.overlay, justifyContent: 'flex-end' }}
        >
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setMemberModalVisible(false)}
          />
          <View
            style={{
              backgroundColor: theme.card,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingTop: 18,
              paddingBottom: Math.max(insets.bottom, 16) + 16,
              maxHeight: '88%',
              borderWidth: 1,
              borderColor: theme.cardBorder,
            }}
          >
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <IconTile colors={colors.primaryGradientSoft} size={34}>
                  <Users size={16} color="#fff" />
                </IconTile>
                <Text style={{ fontSize: 17, fontWeight: '800', color: theme.textPrimary }} numberOfLines={1}>
                  {editingMember ? 'Üyeyi Düzenle' : 'Yeni Aile Üyesi'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setMemberModalVisible(false)}
                style={[styles.iconBtn, { backgroundColor: theme.cardSubtle }]}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
              >
                <X size={17} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ paddingHorizontal: 18 }}
              contentContainerStyle={{ paddingBottom: 6 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <TextField
                label="İsim"
                value={memberName}
                onChangeText={setMemberName}
                placeholder="Üye adı girin"
                icon={<User size={17} color={theme.textMuted} />}
                containerStyle={{ marginBottom: 16 }}
                autoFocus
              />

              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>ROL</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {MEMBER_ROLES.map((role) => (
                  <Chip
                    key={role}
                    label={role}
                    active={memberRole === role}
                    color={colors.primary}
                    onPress={() => setMemberRole(role)}
                  />
                ))}
              </View>

              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>TEMA RENGİ</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                {PRESET_COLORS.map((color) => (
                  <TouchableOpacity
                    key={color}
                    onPress={() => setMemberColor(color)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: color, borderColor: memberColor === color ? theme.textPrimary : 'transparent' },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Renk ${color}`}
                  >
                    {memberColor === color ? <Check size={14} color="#fff" /> : null}
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>AVATAR</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
                {PRESET_AVATARS.map((avatar) => (
                  <TouchableOpacity
                    key={avatar}
                    onPress={() => setMemberAvatar(avatar)}
                    style={[
                      styles.avatarOption,
                      {
                        backgroundColor: memberAvatar === avatar ? `${colors.primary}22` : theme.cardSubtle,
                        borderColor: memberAvatar === avatar ? colors.primary : theme.cardBorder,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Avatar ${avatar}`}
                  >
                    <Text style={{ fontSize: 22 }}>{avatar}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <AppButton
                title={editingMember ? 'Değişiklikleri Kaydet' : 'Üyeyi Ekle'}
                loading={memberLoading}
                loadingTitle="Kaydediliyor..."
                onPress={handleSaveMember}
                icon={<Check size={18} color="#fff" />}
                style={{ marginBottom: 6 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarBig: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.55)',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
  },
  avatarBigText: { fontSize: 38 },
  statValue: { fontSize: 19, fontWeight: '900', marginTop: 8, letterSpacing: -0.4 },
  statLabel: { fontSize: 11, fontWeight: '700', marginTop: 1 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  infoTitle: { fontSize: 13.5, fontWeight: '800' },
  infoSub: { fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberName: { fontSize: 14.5, fontWeight: '800' },
  memberRole: { fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 7,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 14,
    marginBottom: 4,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
  },
  avatarOption: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
});
