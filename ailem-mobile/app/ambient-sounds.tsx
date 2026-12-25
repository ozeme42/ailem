import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { Headphones, Minus, Play, Plus, Square, Volume2, VolumeX } from 'lucide-react-native';
import { onAmbientSoundsUpdate } from '../lib/dataService';
import type { AmbientSound } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import { Card, EmptyState, IconTile, ProgressBar, ScreenHeader } from '../components/ui';

export default function AmbientSoundsScreen() {
  const { theme, isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [sounds, setSounds] = useState<AmbientSound[]>([]);
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.7);

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    let unsubscribe: any;
    try {
      unsubscribe = onAmbientSoundsUpdate((data: AmbientSound[]) => {
        setSounds(data || []);
        setLoading(false);
      });
    } catch (e) {
      console.error('Error fetching sounds:', e);
      setLoading(false);
    }
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      try {
        player.pause();
      } catch {}
    };
  }, []);

  useEffect(() => {
    try {
      player.volume = volume;
    } catch {}
  }, [volume, player]);

  // Ses doğal olarak biterse (loop kapalıysa) durumu sıfırla
  useEffect(() => {
    if (playingId && status && !status.playing && status.didJustFinish) {
      setPlayingId(null);
    }
  }, [status?.playing, status?.didJustFinish, playingId]);

  const toggleSound = (sound: AmbientSound) => {
    if (!sound.url) {
      notify('Ses bağlantısı yok', `"${sound.name}" için geçerli bir ses adresi tanımlı değil.`);
      return;
    }
    try {
      if (playingId === sound.id) {
        player.pause();
        setPlayingId(null);
        return;
      }
      player.pause();
      player.replace({ uri: sound.url });
      player.loop = sound.loop ?? true;
      player.volume = volume;
      player.play();
      setPlayingId(sound.id);
    } catch (e: any) {
      notify('Oynatılamadı', e?.message || 'Ses dosyası açılamadı.');
      setPlayingId(null);
    }
  };

  const stopPlayer = () => {
    try {
      player.pause();
      player.seekTo(0);
    } catch {}
    setPlayingId(null);
  };

  const changeVolume = (delta: number) => {
    setVolume((v) => Math.max(0, Math.min(1, Math.round((v + delta) * 10) / 10)));
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const activeSound = sounds.find((s) => s.id === playingId) || null;
  const isPlaying = !!playingId && (status?.playing ?? true);
  const isBuffering = !!playingId && !!status?.isBuffering;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Odaklanma Sesleri"
        subtitle="Rahatlatıcı ortam ve doğa sesleri"
        icon={<Headphones size={19} color="#fff" />}
        iconColors={['#14b8a6', '#0891b2']}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 18) + (activeSound ? 124 : 24) }}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#14b8a6', '#0891b2']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>ODAKLANMAYI ARTIRIN</Text>
            <Text style={styles.heroTitle}>Çalışırken veya okurken rahatlatıcı sesler dinleyin.</Text>
          </View>
          <View style={styles.heroIcon}>
            <Headphones size={28} color="#fff" />
          </View>
        </LinearGradient>

        {/* Ses seviyesi */}
        <Card style={{ marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {volume === 0 ? (
              <VolumeX size={18} color={theme.textMuted} />
            ) : (
              <Volume2 size={18} color={colors.primary} />
            )}
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.textSecondary, width: 76 }}>
              Ses: %{Math.round(volume * 100)}
            </Text>
            <TouchableOpacity
              onPress={() => changeVolume(-0.1)}
              activeOpacity={0.75}
              style={[styles.volBtn, { backgroundColor: theme.cardSubtle, borderColor: theme.cardBorder }]}
              accessibilityLabel="Sesi azalt"
            >
              <Minus size={15} color={theme.textSecondary} />
            </TouchableOpacity>
            <View style={{ flex: 1, marginHorizontal: 4 }}>
              <ProgressBar value={volume * 100} color="#14b8a6" height={8} />
            </View>
            <TouchableOpacity
              onPress={() => changeVolume(0.1)}
              activeOpacity={0.75}
              style={[styles.volBtn, { backgroundColor: '#14b8a6', borderColor: '#14b8a6' }]}
              accessibilityLabel="Sesi artır"
            >
              <Plus size={15} color="#fff" />
            </TouchableOpacity>
          </View>
        </Card>

        {sounds.length === 0 ? (
          <EmptyState
            icon={<Headphones size={28} color="#14b8a6" />}
            accent="#14b8a6"
            title="Ses kütüphanesi henüz boş"
            description="Aile panosuna eklenen rahatlatıcı sesler burada listelenir ve doğrudan oynatılabilir."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {sounds.map((sound) => {
              const playing = playingId === sound.id;
              return (
                <TouchableOpacity
                  key={sound.id}
                  activeOpacity={0.82}
                  onPress={() => toggleSound(sound)}
                  style={[
                    styles.soundCard,
                    {
                      backgroundColor: playing
                        ? isDark
                          ? 'rgba(20, 184, 166, 0.12)'
                          : '#f0fdfa'
                        : theme.card,
                      borderColor: playing ? 'rgba(20, 184, 166, 0.35)' : theme.cardBorder,
                    },
                  ]}
                >
                  <IconTile colors={['#14b8a6', '#0d9488']} size={44} radius={15}>
                    <Headphones size={20} color="#fff" />
                  </IconTile>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 15,
                        fontWeight: '800',
                        color: playing ? (isDark ? '#5eead4' : '#0f766e') : theme.textPrimary,
                      }}
                    >
                      {sound.name}
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 3 }}>
                      {playing ? (isBuffering ? 'Yükleniyor...' : 'Çalıyor...') : 'Rahatlatıcı Ses'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.playBtn,
                      { backgroundColor: playing ? '#14b8a6' : theme.cardSubtle },
                    ]}
                  >
                    {playing ? (
                      <Square size={15} color="#fff" fill="#fff" />
                    ) : (
                      <Play size={15} color={theme.textSecondary} fill={theme.textSecondary} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Alt oynatma çubuğu */}
      {activeSound ? (
        <View
          style={[
            styles.miniBar,
            {
              backgroundColor: theme.card,
              borderColor: theme.cardBorder,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.miniBarTrack}>
            <View style={[styles.miniBarFill, { width: `${Math.round(volume * 100)}%` }]} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: theme.textPrimary }} numberOfLines={1}>
                {activeSound.name}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: isPlaying ? '#14b8a6' : theme.textMuted }}>
                {isBuffering ? 'Yükleniyor...' : isPlaying ? 'Şimdi çalıyor' : 'Duraklatıldı'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => toggleSound(activeSound)}
              activeOpacity={0.8}
              style={[styles.miniBtn, { backgroundColor: '#14b8a6' }]}
              accessibilityLabel={isPlaying ? 'Duraklat' : 'Oynat'}
            >
              {isPlaying ? (
                <Square size={14} color="#fff" fill="#fff" />
              ) : (
                <Play size={14} color="#fff" fill="#fff" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={stopPlayer}
              activeOpacity={0.8}
              style={[styles.miniBtn, { backgroundColor: theme.cardSubtle, borderWidth: 1, borderColor: theme.cardBorder }]}
              accessibilityLabel="Durdur"
            >
              <Square size={13} color={theme.textSecondary} fill={theme.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    shadowColor: '#0d9488',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
    overflow: 'hidden',
  },
  heroLabel: { fontSize: 10.5, fontWeight: '800', color: 'rgba(255,255,255,0.75)', letterSpacing: 0.8 },
  heroTitle: { fontSize: 16, fontWeight: '800', color: '#fff', lineHeight: 22, marginTop: 4, letterSpacing: -0.2 },
  heroIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  volBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 12,
  },
  playBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 10,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 10,
  },
  miniBarTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(20,184,166,0.18)',
    overflow: 'hidden',
  },
  miniBarFill: { height: '100%', backgroundColor: '#14b8a6', borderRadius: 2 },
  miniBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
});
