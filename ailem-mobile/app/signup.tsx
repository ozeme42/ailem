import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  UserPlus,
} from 'lucide-react-native';
import { ParentRole, useAuth } from '../context/auth-context';
import { useAppTheme } from '../constants/theme';
import { AppButton, Chip, TextField } from '../components/ui';

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const ROLES: { key: ParentRole; label: string; emoji: string }[] = [
  { key: 'Anne', label: 'Anne', emoji: '👩' },
  { key: 'Baba', label: 'Baba', emoji: '👨' },
];

function signupErrorMessage(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Bu e-posta adresi zaten kullanılıyor.';
    case 'auth/invalid-email':
      return 'Geçerli bir e-posta adresi girin.';
    case 'auth/weak-password':
      return 'Şifre en az 6 karakter olmalıdır.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantınızı kontrol edip tekrar deneyin.';
    default:
      return 'Hesap oluşturulamadı. Lütfen tekrar deneyin.';
  }
}

export default function SignupScreen() {
  const [name, setName] = useState('');
  const [role, setRole] = useState<ParentRole | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [nameError, setNameError] = useState('');
  const [roleError, setRoleError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signup } = useAuth();
  const { theme, isDark, colors } = useAppTheme();
  const router = useRouter();

  const handleSignup = async () => {
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    let valid = true;
    setError('');
    setNameError('');
    setRoleError('');
    setEmailError('');
    setPasswordError('');

    if (cleanName.length < 2) {
      setNameError('İsim en az 2 karakter olmalıdır.');
      valid = false;
    }
    if (!role) {
      setRoleError('Lütfen rolünüzü seçin.');
      valid = false;
    }
    if (!cleanEmail) {
      setEmailError('E-posta adresinizi girin.');
      valid = false;
    } else if (!EMAIL_RE.test(cleanEmail)) {
      setEmailError('Geçerli bir e-posta adresi girin.');
      valid = false;
    }
    if (password.length < 6) {
      setPasswordError('Şifre en az 6 karakter olmalıdır.');
      valid = false;
    }
    if (!valid || !role) return;

    try {
      setLoading(true);
      await signup(cleanEmail, password, cleanName, role);
      router.replace('/join-family');
    } catch (e: any) {
      setError(signupErrorMessage(e));
    } finally {
      setLoading(false);
    }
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
                colors={['#6366f1', '#8b5cf6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoTile}
              >
                <UserPlus size={32} color="#ffffff" strokeWidth={2.2} />
              </LinearGradient>
              <Text style={[styles.heroTitle, { color: theme.textPrimary }]}>
                Aramıza katıl
              </Text>
              <Text style={[styles.heroSubtitle, { color: theme.textMuted }]}>
                Hesabını oluştur, ardından aileni kur veya mevcut ailene katıl.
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
                {
                  backgroundColor: theme.card,
                  borderColor: theme.cardBorder,
                },
              ]}
            >
              <TextField
                label="İsim"
                placeholder="Adınız"
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  if (nameError) setNameError('');
                  if (error) setError('');
                }}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                error={nameError}
                icon={<User size={18} color={theme.textMuted} />}
                containerStyle={{ marginBottom: 16 }}
              />

              <View style={{ marginBottom: 16 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: theme.textSecondary,
                    marginBottom: 7,
                    marginLeft: 2,
                  }}
                >
                  Rolünüz
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {ROLES.map((r) => (
                    <Chip
                      key={r.key}
                      label={r.label}
                      emoji={r.emoji}
                      active={role === r.key}
                      onPress={() => {
                        setRole(r.key);
                        if (roleError) setRoleError('');
                      }}
                      style={{ flex: 1, justifyContent: 'center', paddingVertical: 11 }}
                    />
                  ))}
                </View>
                {roleError ? (
                  <Text style={styles.fieldError}>{roleError}</Text>
                ) : (
                  <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 6, marginLeft: 2 }}>
                    Ailenin yönetici ebeveyni olarak başlayacaksın.
                  </Text>
                )}
              </View>

              <TextField
                label="E-posta"
                placeholder="ornek@mail.com"
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  if (emailError) setEmailError('');
                  if (error) setError('');
                }}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="next"
                error={emailError}
                icon={<Mail size={18} color={theme.textMuted} />}
                containerStyle={{ marginBottom: 16 }}
              />

              <TextField
                label="Şifre"
                placeholder="En az 6 karakter"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (passwordError) setPasswordError('');
                  if (error) setError('');
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={handleSignup}
                error={passwordError}
                icon={<Lock size={18} color={theme.textMuted} />}
                right={
                  <TouchableOpacity
                    onPress={() => setShowPassword((s) => !s)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                  >
                    {showPassword ? (
                      <EyeOff size={18} color={theme.textMuted} />
                    ) : (
                      <Eye size={18} color={theme.textMuted} />
                    )}
                  </TouchableOpacity>
                }
                containerStyle={{ marginBottom: 22 }}
              />

              <AppButton
                title="Hesap Oluştur"
                loadingTitle="Hesap oluşturuluyor..."
                onPress={handleSignup}
                loading={loading}
                disabled={loading}
                size="lg"
              />
            </View>

            <View style={styles.footerRow}>
              <Text style={{ color: theme.textMuted, fontSize: 14, fontWeight: '500' }}>
                Zaten hesabınız var mı?{' '}
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/login')}
                hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                accessibilityRole="button"
              >
                <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '800' }}>
                  Giriş Yap
                </Text>
              </TouchableOpacity>
            </View>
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
    paddingVertical: 32,
  },
  container: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoTile: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#6366f1',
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
    maxWidth: 320,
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
  fieldError: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ef4444',
    marginTop: 6,
    marginLeft: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
});
