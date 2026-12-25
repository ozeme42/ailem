import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertCircle,
  Home,
  KeyRound,
  LogOut,
  Plus,
  User,
  Users,
} from 'lucide-react-native';
import { MemberRole, ParentRole, useAuth } from '../context/auth-context';
import { useAppTheme } from '../constants/theme';
import {
  AppButton,
  Chip,
  SegmentedControl,
  TextField,
} from '../components/ui';

type Mode = 'create' | 'join';

const CREATOR_ROLES: { key: ParentRole; label: string; emoji: string }[] = [
  { key: 'Anne', label: 'Anne', emoji: '👩' },
  { key: 'Baba', label: 'Baba', emoji: '👨' },
];

const JOIN_ROLES: { key: MemberRole; label: string; emoji: string }[] = [
  { key: 'Anne', label: 'Anne', emoji: '👩' },
  { key: 'Baba', label: 'Baba', emoji: '👨' },
  { key: 'Kız Çocuk', label: 'Kız Çocuk', emoji: '👧' },
  { key: 'Erkek Çocuk', label: 'Erkek Çocuk', emoji: '👦' },
  { key: 'Bebek', label: 'Bebek', emoji: '👶' },
];

function familyErrorMessage(err: any, mode: Mode): string {
  const message = err?.message || '';
  if (message.includes('Geçersiz Aile ID')) return message;
  if (message.includes('permission-denied') || err?.code === 'permission-denied') {
    return 'Bu aileye katılma izniniz yok. Aile ID\'sini kontrol edin.';
  }
  if (err?.code === 'unavailable' || err?.code === 'network-request-failed') {
    return 'İnternet bağlantınızı kontrol edip tekrar deneyin.';
  }
  return mode === 'create'
    ? 'Aile oluşturulamadı. Lütfen tekrar deneyin.'
    : 'Aileye katılınamadı. Aile ID\'sini kontrol edip tekrar deneyin.';
}

export default function JoinFamilyScreen() {
  const {
    user,
    userName,
    userRole,
    familyId,
    loading: authLoading,
    createFamilyAndAddMember,
    joinFamilyWithId,
    logout,
  } = useAuth();
  const { theme, isDark, colors } = useAppTheme();
  const router = useRouter();

  const [mode, setMode] = useState<Mode>('create');
  const [creatorName, setCreatorName] = useState('');
  const [creatorRole, setCreatorRole] = useState<ParentRole | null>(null);
  const [joinerName, setJoinerName] = useState('');
  const [joinerRole, setJoinerRole] = useState<MemberRole | null>(null);
  const [familyCode, setFamilyCode] = useState('');

  const [nameError, setNameError] = useState('');
  const [roleError, setRoleError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const displayName = userName || user?.email?.split('@')[0] || '';

  useEffect(() => {
    if (userName) {
      setCreatorName((prev) => prev || userName);
      setJoinerName((prev) => prev || userName);
    }
  }, [userName]);

  useEffect(() => {
    if (userRole) setCreatorRole((prev) => prev || userRole);
  }, [userRole]);

  if (authLoading) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

  if (familyId) {
    return <Redirect href="/(tabs)" />;
  }

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setNameError('');
    setRoleError('');
    setCodeError('');
  };

  const handleCreate = async () => {
    const cleanName = creatorName.trim();
    let valid = true;
    setError('');
    setNameError('');
    setRoleError('');
    if (cleanName.length < 2) {
      setNameError('İsim en az 2 karakter olmalıdır.');
      valid = false;
    }
    if (!creatorRole) {
      setRoleError('Lütfen rolünüzü seçin.');
      valid = false;
    }
    if (!valid || !creatorRole) return;

    try {
      setSubmitting(true);
      await createFamilyAndAddMember(cleanName, creatorRole);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(familyErrorMessage(e, 'create'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async () => {
    const cleanCode = familyCode.trim();
    const cleanName = joinerName.trim();
    let valid = true;
    setError('');
    setCodeError('');
    setNameError('');
    setRoleError('');
    if (!cleanCode) {
      setCodeError("Aile ID'sini girin.");
      valid = false;
    }
    if (cleanName.length < 2) {
      setNameError('İsim en az 2 karakter olmalıdır.');
      valid = false;
    }
    if (!joinerRole) {
      setRoleError('Lütfen rolünüzü seçin.');
      valid = false;
    }
    if (!valid || !joinerRole) return;

    try {
      setSubmitting(true);
      await joinFamilyWithId(cleanCode, cleanName, joinerRole);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(familyErrorMessage(e, 'join'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const mutedTextStyle = { fontSize: 12, color: theme.textMuted, marginTop: 6, marginLeft: 2 };
  const errorTextStyle = { fontSize: 12, fontWeight: '600' as const, color: '#ef4444', marginTop: 6, marginLeft: 2 };
  const labelStyle = {
    fontSize: 13,
    fontWeight: '700' as const,
    color: theme.textSecondary,
    marginBottom: 7,
    marginLeft: 2,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <View style={styles.hero}>
              <LinearGradient
                colors={colors.primaryGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoTile}
              >
                <Users size={32} color="#ffffff" strokeWidth={2.2} />
              </LinearGradient>
              <Text style={[styles.heroTitle, { color: theme.textPrimary }]}>
                Ailene katıl
              </Text>
              <Text style={[styles.heroSubtitle, { color: theme.textMuted }]}>
                {displayName ? `Hoş geldin ${displayName}! ` : ''}
                Yeni bir aile oluştur veya aile kodunla mevcut ailene katıl.
              </Text>
            </View>

            {error ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: isDark
                      ? 'rgba(239, 68, 68, 0.14)'
                      : 'rgba(239, 68, 68, 0.08)',
                    borderColor: 'rgba(239, 68, 68, 0.28)',
                  },
                ]}
              >
                <AlertCircle size={18} color="#ef4444" />
                <Text style={[styles.errorBannerText, { color: isDark ? '#fca5a5' : '#b91c1c' }]}>
                  {error}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.card,
                { backgroundColor: theme.card, borderColor: theme.cardBorder },
              ]}
            >
              <SegmentedControl<Mode>
                options={[
                  { key: 'create', label: 'Yeni Aile Oluştur', icon: <Plus size={15} color={mode === 'create' ? colors.primary : theme.textMuted} /> },
                  { key: 'join', label: 'Aileye Katıl', icon: <KeyRound size={14} color={mode === 'join' ? colors.primary : theme.textMuted} /> },
                ]}
                value={mode}
                onChange={switchMode}
                style={{ marginBottom: 20 }}
              />

              {mode === 'create' ? (
                <View>
                  <TextField
                    label="Adınız"
                    placeholder="Adınızı girin"
                    value={creatorName}
                    onChangeText={(v) => {
                      setCreatorName(v);
                      if (nameError) setNameError('');
                      if (error) setError('');
                    }}
                    autoCapitalize="words"
                    autoComplete="name"
                    returnKeyType="done"
                    error={nameError}
                    icon={<User size={18} color={theme.textMuted} />}
                    containerStyle={{ marginBottom: 16 }}
                  />

                  <View style={{ marginBottom: 8 }}>
                    <Text style={labelStyle}>Rolünüz (Kurucu)</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {CREATOR_ROLES.map((r) => (
                        <Chip
                          key={r.key}
                          label={r.label}
                          emoji={r.emoji}
                          active={creatorRole === r.key}
                          onPress={() => {
                            setCreatorRole(r.key);
                            if (roleError) setRoleError('');
                          }}
                          style={{ flex: 1, justifyContent: 'center', paddingVertical: 11 }}
                        />
                      ))}
                    </View>
                    {roleError ? (
                      <Text style={errorTextStyle}>{roleError}</Text>
                    ) : (
                      <Text style={mutedTextStyle}>
                        Aile kurucusu olarak tüm aile araçlarını yönetebilirsin.
                      </Text>
                    )}
                  </View>

                  <View style={styles.infoBox}>
                    <Home size={17} color={colors.primary} />
                    <Text style={[styles.infoText, { color: theme.textSecondary }]}>
                      Aile oluşturulunca diğer üyelerin katılması için sana özel bir Aile ID'si
                      oluşturulur.
                    </Text>
                  </View>

                  <AppButton
                    title="Aile Oluştur"
                    loadingTitle="Aile oluşturuluyor..."
                    onPress={handleCreate}
                    loading={submitting}
                    disabled={submitting}
                    size="lg"
                    style={{ marginTop: 18 }}
                  />
                </View>
              ) : (
                <View>
                  <TextField
                    label="Aile ID'si"
                    placeholder="Aile kurucusundan aldığınız kodu girin"
                    value={familyCode}
                    onChangeText={(v) => {
                      setFamilyCode(v);
                      if (codeError) setCodeError('');
                      if (error) setError('');
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    error={codeError}
                    icon={<KeyRound size={18} color={theme.textMuted} />}
                    containerStyle={{ marginBottom: 16 }}
                  />

                  <TextField
                    label="Adınız"
                    placeholder="Adınızı girin"
                    value={joinerName}
                    onChangeText={(v) => {
                      setJoinerName(v);
                      if (nameError) setNameError('');
                      if (error) setError('');
                    }}
                    autoCapitalize="words"
                    autoComplete="name"
                    returnKeyType="done"
                    error={nameError}
                    icon={<User size={18} color={theme.textMuted} />}
                    containerStyle={{ marginBottom: 16 }}
                  />

                  <View style={{ marginBottom: 8 }}>
                    <Text style={labelStyle}>Rolünüz</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {JOIN_ROLES.map((r) => (
                        <Chip
                          key={r.key}
                          label={r.label}
                          emoji={r.emoji}
                          active={joinerRole === r.key}
                          onPress={() => {
                            setJoinerRole(r.key);
                            if (roleError) setRoleError('');
                          }}
                        />
                      ))}
                    </View>
                    {roleError ? <Text style={errorTextStyle}>{roleError}</Text> : null}
                  </View>

                  <View style={styles.infoBox}>
                    <Users size={17} color={colors.primary} />
                    <Text style={[styles.infoText, { color: theme.textSecondary }]}>
                      Aileye katılmak için aile kurucusunun size verdiği özel Aile ID'sini
                      girmeniz gerekir.
                    </Text>
                  </View>

                  <AppButton
                    title="Aileye Katıl"
                    loadingTitle="Katılınıyor..."
                    onPress={handleJoin}
                    loading={submitting}
                    disabled={submitting}
                    size="lg"
                    style={{ marginTop: 18 }}
                  />
                </View>
              )}
            </View>

            <TouchableOpacity
              onPress={handleLogout}
              activeOpacity={0.7}
              style={styles.logoutRow}
              accessibilityRole="button"
            >
              <LogOut size={15} color={theme.textMuted} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textMuted }}>
                Farklı hesapla giriş yap
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  container: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 22,
  },
  logoTile: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  heroTitle: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.7,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 340,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(99, 102, 241, 0.08)',
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 18,
  },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 22,
    paddingVertical: 10,
  },
});
