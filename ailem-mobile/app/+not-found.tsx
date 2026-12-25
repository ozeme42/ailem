import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Compass, Home, MapPinOff } from 'lucide-react-native';
import { AppButton, EmptyState, ScreenHeader } from '@/components/ui';
import { useAppTheme } from '@/constants/theme';

export default function NotFoundScreen() {
  const router = useRouter();
  const { theme, colors } = useAppTheme();

  return (
    <>
      <Stack.Screen options={{ title: 'Sayfa Bulunamadı' }} />
      <View style={[styles.container, { backgroundColor: theme.bg }]}>
        <ScreenHeader
          title="Sayfa Bulunamadı"
          subtitle="Aradığınız sayfa taşınmış veya kaldırılmış olabilir"
          icon={<Compass size={19} color="#fff" />}
          iconColors={['#6366f1', '#8b5cf6']}
        />

        <View style={styles.content}>
          <Text style={[styles.code, { color: theme.textMuted }]}>404</Text>
          <EmptyState
            icon={<MapPinOff size={28} color={colors.primary} />}
            accent={colors.primary}
            title="Bu sayfa bulunamadı"
            description="Bağlantı eski olabilir ya da sayfa artık mevcut değil. Ana sayfaya dönerek devam edebilirsiniz."
            action={
              <AppButton
                title="Ana Sayfaya Dön"
                icon={<Home size={18} color="#fff" />}
                onPress={() => router.replace('/')}
              />
            }
          />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  code: {
    fontSize: 72,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -2,
    marginBottom: -10,
    opacity: 0.55,
  },
});
