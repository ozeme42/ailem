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
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { useAuth } from '../context/auth-context';
import { useAppTheme } from '../constants/theme';
import { AppButton, IconTile, TextField } from '../components/ui';

const EMAIL_RE = /^\S+@\S+\.\S+$/;

function authErrorMessage(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Geçerli bir e-posta adresi girin.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'E-posta veya şifre hatalı.';
    case 'auth/too-many-requests':
      return 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantınızı kontrol edip tekrar deneyin.';
    case 'auth/user-disabled':
      return 'Bu hesap devre dışı bırakılmış.';
    default:
      return 'Giriş yapılamadı. Bilgilerinizi kontrol edip tekrar deneyin.';
  }
}

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { theme, isDark, colors } = useAppTheme();
  const router = useRouter();

  const handleLogin = async () => {
    const cleanEmail = email.trim();
    let valid = true;
    setError('');
    setEmailError('');
    setPasswordError('');

    if (!cleanEmail) {
      setEmailError('E-posta adresinizi girin.');
      valid = false;
    } else if (!EMAIL_RE.test(cleanEmail)) {
      setEmailError('Geçerli bir e-posta adresi girin.');
      valid = false;
    }
    if (!password) {
      setPasswordError('Şifrenizi girin.');
      valid = false;
    }
    if (!valid) return;

    try {
      setLoading(true);
      await login(cleanEmail, password);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(authErrorMessage(e));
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
            {/* Marka başlığı */}
            <View style={styles.hero}>
              <LinearGradient
                colors={colors.primaryGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoTile}
              >
                <Sparkles size={34} color="#ffffff" strokeWidth={2.2} />
              </LinearGradient>
              <Text style={[styles.brand, { color: theme.textPrimary }]}>Ailem</Text>
              <Text style={[styles.heroTitle, { color: theme.textPrimary }]}>
                Tekrar hoş geldin
              </Text>
              <Text style={[styles.heroSubtitle, { color: theme.textMuted }]}>
                Ailenizin görevleri, bütçesi, kitapları ve ödülleri tek yerde.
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
                placeholder="••••••••"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (passwordError) setPasswordError('');
                  if (error) setError('');
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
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
                title="Giriş Yap"
                loadingTitle="Giriş yapılıyor..."
                onPress={handleLogin}
                loading={loading}
                disabled={loading}
                size="lg"
              />

              <View style={styles.benefitRow}>
                <IconTile colors={['#10b981', '#059669']} size={30} radius={10}>
                  <ShieldCheck size={15} color="#fff" />
                </IconTile>
                <Text style={[styles.benefitText, { color: theme.textMuted }]}>
                  Verileriniz yalnızca ailenizle paylaşılır.
                </Text>
              </View>
            </View>

            <View style={styles.footerRow}>
              <Text style={{ color: theme.textMuted, fontSize: 14, fontWeight: '500' }}>
                Hesabınız yok mu?{' '}
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/signup')}
                hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                accessibilityRole="button"
              >
                <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '800' }}>
                  Kayıt Ol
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
    marginBottom: 28,
  },
  logoTile: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 8,
  },
  brand: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2.4,
    textTransform: 'uppercase',
    marginBottom: 8,
    opacity: 0.65,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 310,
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
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.18)',
  },
  benefitText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
});
