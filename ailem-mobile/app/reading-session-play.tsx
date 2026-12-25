import { View, Text, TouchableOpacity, ActivityIndicator, Image, Modal, TextInput, KeyboardAvoidingView, Platform, Alert, Dimensions, Animated, Easing, StyleSheet, ImageBackground, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useRouter, Stack, useLocalSearchParams } from 'expo-router';
import { useAudioPlayer } from 'expo-audio';
import { ChevronLeft, Play, Pause, Square, Volume2, VolumeX, BookOpen, X, Sparkles, Clock, CheckCircle2, CloudRain, Music, Settings, Wind, MonitorSmartphone, Minimize2, Circle as CircleIcon, Hourglass as HourglassIcon, Maximize } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Svg, { Mask, Circle, Path, Defs, ClipPath, G, Rect, LinearGradient as SvgLinearGradient, Stop, Ellipse, Polygon, Line } from 'react-native-svg';

import { useAuth } from '../context/auth-context';
import { onBooksUpdate, onAmbientSoundsUpdate, addReadingSession, updateUserBookStatus, getUserBookProgress } from '../lib/dataService';
import { AmbientSound, Book } from '../lib/data';

const { width, height } = Dimensions.get('window');

export default function ReadingSessionPlayScreen() {
  const router = useRouter();
  const { familyId } = useAuth();
  const { bookId, memberId } = useLocalSearchParams();

  // Data State
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  // Timer State
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(true);
  // Yüzde yüz stabil SVG render için state
  const [animVal, setAnimVal] = useState(0);
  const startTimeRef = useRef(new Date().toISOString());

  // Audio State
  const [ambientSounds, setAmbientSounds] = useState<AmbientSound[]>([]);
  const [selectedSoundId, setSelectedSoundId] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(true);
  const player = useAudioPlayer();

  const [activeTab, setActiveTab] = useState<'timer'|'pomodoro'>('timer');
  const [isFinishModalOpen, setIsFinishModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  
  const [pagesReadInput, setPagesReadInput] = useState('');
  const [currentPageInput, setCurrentPageInput] = useState('');
  const [oldPagesState, setOldPagesState] = useState(0);

  // Settings
  const [pomodoroWorkTime, setPomodoroWorkTime] = useState(25);
  const [animationMode, setAnimationMode] = useState<'pulse' | 'rain' | 'snow' | 'cafe' | 'off'>('pulse');
const [timerMode, setTimerMode] = useState<'hourglass' | 'ring' | 'orb' | 'digital'>('hourglass');
  const [timerDirection, setTimerDirection] = useState<'up' | 'down'>('up');
  const [targetMinutes, setTargetMinutes] = useState<number>(30);
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  
  // Circular & Hourglass Timer Animation (0 to 60)
  const circleAnim = useRef(new Animated.Value(0)).current;

  // Kum saati: artık dönmüyor, her dakika alttan doluyor.
  // animVal 0..60 → t = animVal/60 (0→1)
  // Üst hazne t=0'da dolu, t=1'de boş (yukarıdan daralır)
  // Alt hazne t=0'da boş, t=1'de dolu (tabandan yükselir)
  useEffect(() => {
    const id = circleAnim.addListener(({ value }) => {
      setAnimVal(value);
    });
    return () => circleAnim.removeListener(id);
  }, []);

  // Particles for weather animations
  const particles = useRef(Array.from({ length: 15 }).map(() => ({
    x: Math.random() * width,
    y: new Animated.Value(Math.random() * -height),
    speed: Math.random() * 2 + 2,
    size: Math.random() * 10 + 10,
    opacity: new Animated.Value(Math.random() * 0.5 + 0.3)
  }))).current;

  // Fetch book details
  useEffect(() => {
    if (!bookId) return;
    const unsubscribe = onBooksUpdate((allBooks) => {
      const found = allBooks.find(b => b.id === bookId);
      setBook(found || null);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [bookId]);

  // Fetch old pages
  useEffect(() => {
    if (familyId && memberId && bookId && book?.pageCount) {
      getUserBookProgress(memberId as string, bookId as string).then(oldProgressPercent => {
        setOldPagesState(Math.round((oldProgressPercent / 100) * book.pageCount!));
      }).catch(() => {});
    }
  }, [familyId, memberId, bookId, book]);

  // Timer loop & Pulse Animation
  useEffect(() => {
    let interval: any = null;
    if (isActive) {
      interval = setInterval(() => {
        setSeconds(prev => {
          const nextSeconds = prev + 1;
          // Check for countdown finish
          if (timerDirection === 'down' && nextSeconds >= targetMinutes * 60) {
            setIsActive(false);
            setIsFinishModalOpen(true);
          }
          return nextSeconds;
        });
      }, 1000);

      // Pulse Animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 1000,
            useNativeDriver: true,
            easing: Easing.inOut(Easing.ease)
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
            easing: Easing.inOut(Easing.ease)
          })
        ])
      ).start();
      
      // Float Animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(floatAnim, {
            toValue: -10,
            duration: 2000,
            useNativeDriver: true,
            easing: Easing.inOut(Easing.sin)
          }),
          Animated.timing(floatAnim, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
            easing: Easing.inOut(Easing.sin)
          })
        ])
      ).start();

    } else {
      clearInterval(interval);
      pulseAnim.stopAnimation();
      floatAnim.stopAnimation();
      Animated.spring(pulseAnim, { toValue: 1, useNativeDriver: true }).start();
    }
    
    // Particle loop
    let reqId: any;
    const loopParticles = () => {
      particles.forEach(p => {
        // Simple manual fall animation logic without heavy Animated.loop for each
        const curY = (p.y as any)._value;
        if (curY > height) {
          p.y.setValue(-50);
        } else {
          p.y.setValue(curY + p.speed);
        }
      });
      if (isActive && animationMode !== 'off' && animationMode !== 'pulse') {
        reqId = requestAnimationFrame(loopParticles);
      }
    };
    if (isActive && animationMode !== 'off' && animationMode !== 'pulse') {
      reqId = requestAnimationFrame(loopParticles);
    }

    return () => {
      clearInterval(interval);
      pulseAnim.stopAnimation();
      floatAnim.stopAnimation();
      if (reqId) cancelAnimationFrame(reqId);
    };
  }, [isActive, animationMode, timerDirection, targetMinutes]);

  // Handle Real-Time SVG Timer Animation (0-60 seconds logic for full progress)
  useEffect(() => {
    if (!isActive) {
      circleAnim.stopAnimation();
      return;
    }

    const maxSeconds = timerDirection === 'down' ? targetMinutes * 60 : 60;
    
    if (timerMode === 'hourglass') {
      // Her dakika yeni döngü: sıfırdan başlat
      const progressInCycle = seconds % 60;
      if (progressInCycle === 0 && seconds > 0) {
        circleAnim.setValue(0);
      }

      // Her saniye: mevcut dakika içindeki ilerleme (0..60)
      const nextVal = progressInCycle + 1;

      Animated.timing(circleAnim, {
        toValue: nextVal,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: false
      }).start();
    } else {
      const currentBase = timerDirection === 'down' ? seconds : (seconds % 60);
      
      if (timerDirection === 'up' && seconds > 0 && seconds % 60 === 0) {
        circleAnim.setValue(0);
      }
  
      const nextVal = ((currentBase + 1) / maxSeconds) * 60;
  
      Animated.timing(circleAnim, {
        toValue: nextVal,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: false
      }).start();
    }
  }, [seconds, isActive, timerDirection, targetMinutes, timerMode]);

  // Ambient sounds (web ile aynı Firestore koleksiyonu)
  useEffect(() => {
    let unsubscribe: any;
    try {
      unsubscribe = onAmbientSoundsUpdate((sounds) => {
        setAmbientSounds(sounds || []);
      });
    } catch {
      setAmbientSounds([]);
    }
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const selectedSound = useMemo(
    () => ambientSounds.find(s => s.id === selectedSoundId) || null,
    [ambientSounds, selectedSoundId]
  );

  // Seçili ortam sesini yükle
  useEffect(() => {
    try {
      if (selectedSound?.url) {
        player.replace({ uri: selectedSound.url });
        player.loop = selectedSound.loop ?? true;
      } else {
        player.pause();
      }
    } catch {}
  }, [selectedSound?.url]);

  // Okuma devam ederken ve ses açıkken çal
  useEffect(() => {
    try {
      if (isAudioPlaying && isActive && selectedSound?.url) {
        player.play();
      } else {
        player.pause();
      }
    } catch {}
  }, [isAudioPlaying, isActive, selectedSound?.url, player]);

  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {}
    };
  }, [player]);

  const handlePauseToggle = () => {
    setIsActive(!isActive);
  };

  const handleCancelSession = () => {
    const cancel = () => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Oturumu sonlandırmak ve kaydetmemek istediğinize emin misiniz?')) cancel();
      return;
    }
    Alert.alert(
      "Oturumu İptal Et",
      "Oturumu sonlandırmak ve kaydetmemek istediğinize emin misiniz?",
      [
        { text: "Vazgeç", style: "cancel" },
        { text: "İptal Et", style: "destructive", onPress: cancel },
      ]
    );
  };

  const handleFinishTimer = () => {
    setIsActive(false);
    setIsFinishModalOpen(true);
  };

  const handleSaveSession = async () => {
    const pages = Number(pagesReadInput);
    const targetPage = Number(currentPageInput);

    if (!Number.isFinite(pages) || pages < 0 || (pages === 0 && !currentPageInput.trim())) {
      notify("Hata", "Lütfen geçerli bir okunan sayfa sayısı girin.");
      return;
    }
    if (currentPageInput.trim() && (!Number.isFinite(targetPage) || targetPage < 0)) {
      notify("Hata", "Lütfen geçerli bir güncel sayfa numarası girin.");
      return;
    }

    if (!familyId || !memberId || !bookId || !book) return;

    try {
      const pageCount = book.pageCount || 100;
      const oldProgressPercent = await getUserBookProgress(memberId as string, bookId as string);
      const oldPages = Math.round((oldProgressPercent / 100) * pageCount);
      
      let newPagesRead = pages;
      if (targetPage > oldPages && newPagesRead === 0) {
          newPagesRead = targetPage - oldPages;
      }

      // Save Session
      await addReadingSession({
        memberId: memberId as string,
        bookId: bookId as string,
        startTime: startTimeRef.current,
        endTime: new Date().toISOString(),
        durationSeconds: seconds,
        pagesRead: newPagesRead,
      });

      const newProgressPercent = targetPage > 0 
        ? Math.min(100, Math.round((targetPage / pageCount) * 100))
        : Math.min(100, Math.round(((oldPages + newPagesRead) / pageCount) * 100));
        
      const finalStatus = (newProgressPercent >= 100 && !book.isForChildren) ? 'finished' : 'reading';

      await updateUserBookStatus(familyId, memberId as string, bookId as string, finalStatus, newProgressPercent);

      setIsFinishModalOpen(false);
      const finish = () => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)');
        }
      };
      if (Platform.OS === 'web') {
        window.alert(`${newPagesRead} sayfa okuma oturumu başarıyla kaydedildi!`);
        finish();
      } else {
        Alert.alert("Tebrikler! 🎉", `${newPagesRead} sayfa okuma oturumu başarıyla kaydedildi!`, [
          { text: "Tamam", onPress: finish },
        ]);
      }
    } catch (e) {
      notify("Hata", "Oturum kaydedilirken hata oluştu.");
    }
  };

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const displaySeconds = timerDirection === 'down' 
    ? Math.max(0, targetMinutes * 60 - seconds)
    : seconds;

  if (loading) {
    return (
      <View style={styles.loadingRoot}>
        <Stack.Screen options={{ headerShown: false }} />
        <LinearGradient
          colors={['#070b18', '#0f1734', '#1a1040']}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.loadingOrbA} />
        <View style={styles.loadingOrbB} />
        <LinearGradient
          colors={['#6366f1', '#8b5cf6', '#a855f7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.loadingIconTile}
        >
          <BookOpen size={28} color="#ffffff" />
        </LinearGradient>
        <Text style={styles.loadingTitle}>Okuma Odası</Text>
        <Text style={styles.loadingSub}>Kitabın ve odak ortamın hazırlanıyor...</Text>
        <ActivityIndicator size="small" color="#a5b4fc" style={{ marginTop: 18 }} />
      </View>
    );
  }

  if (!book) {
    return (
      <SafeAreaView style={styles.notFoundRoot}>
        <Stack.Screen options={{ headerShown: false }} />
        <LinearGradient
          colors={['#070b18', '#10142c']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.notFoundCard}>
          <LinearGradient
            colors={['#6366f1', '#a855f7']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.notFoundIcon}
          >
            <BookOpen size={28} color="#ffffff" />
          </LinearGradient>
          <Text style={styles.notFoundTitle}>Kitap bulunamadı</Text>
          <Text style={styles.notFoundText}>
            Bu okuma oturumu için seçilen kitap kütüphanede yok veya kaldırılmış.
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.86}
            style={styles.notFoundBtnWrap}
          >
            <LinearGradient
              colors={['#6366f1', '#818cf8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.notFoundBtn}
            >
              <ChevronLeft size={17} color="#ffffff" />
              <Text style={styles.notFoundBtnText}>Geri Dön</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* ── IMMERSIVE BACKGROUND ── */}
      <View style={StyleSheet.absoluteFill}>
        <Image
          source={{ uri: book.image }}
          style={styles.bgImage}
          blurRadius={Platform.OS === 'ios' ? 18 : 10}
        />
        <LinearGradient
          colors={['rgba(7,9,18,0.42)', 'rgba(7,9,18,0.86)', '#070912']}
          locations={[0, 0.46, 1]}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['rgba(99,102,241,0.2)', 'rgba(99,102,241,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.bgAuraTop}
        />
        <LinearGradient
          colors={['rgba(16,185,129,0.13)', 'rgba(16,185,129,0)']}
          start={{ x: 1, y: 1 }}
          end={{ x: 0, y: 0 }}
          style={styles.bgAuraBottom}
        />
      </View>

      {/* ── PARTICLES (Rain/Snow/Cafe) ── */}
      {(animationMode === 'rain' || animationMode === 'snow' || animationMode === 'cafe') &&
        isActive && (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {particles.map((p, i) => (
              <Animated.Text
                key={i}
                style={{
                  position: 'absolute',
                  left: p.x,
                  top: p.y,
                  fontSize: p.size,
                  opacity: p.opacity,
                }}
              >
                {animationMode === 'rain' ? '💧' : animationMode === 'snow' ? '❄️' : '☕'}
              </Animated.Text>
            ))}
          </View>
        )}

      <SafeAreaView style={styles.safeArea}>
        {/* ── HEADER ── */}
        {!isFullScreen && (
          <View style={styles.header}>
            <TouchableOpacity
              onPress={handleCancelSession}
              activeOpacity={0.82}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Okuma oturumunu iptal et"
            >
              <ChevronLeft size={21} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.headerPill}>
              <LinearGradient
                colors={['rgba(99,102,241,0.35)', 'rgba(139,92,246,0.22)']}
                style={styles.headerPillIcon}
              >
                <Sparkles size={13} color="#c7d2fe" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>Odaklanmış Okuma</Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  {book.title}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setIsSettingsModalOpen(true)}
              activeOpacity={0.82}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Okuma ayarlarını aç"
            >
              <Settings size={19} color="#e2e8f0" />
            </TouchableOpacity>
          </View>
        )}

        {/* ── EXIT FULLSCREEN BUTTON ── */}
        {isFullScreen && (
          <TouchableOpacity
            onPress={() => setIsFullScreen(false)}
            activeOpacity={0.82}
            style={[styles.iconBtn, styles.fullscreenExitBtn]}
            accessibilityRole="button"
            accessibilityLabel="Tam ekrandan çık"
          >
            <Minimize2 size={21} color="#ffffff" />
          </TouchableOpacity>
        )}

        {/* ── MAIN CONTENT ── */}
        <View
          style={[
            styles.mainContent,
            {
              justifyContent:
                timerMode === 'digital' || isFullScreen ? 'center' : 'flex-start',
              paddingTop: timerMode === 'digital' || isFullScreen ? 0 : 10,
            },
          ]}
        >
          {!isFullScreen &&
            (timerMode === 'digital' ? (
              <>
                <Animated.View
                  style={[
                    styles.bookHeroWrap,
                    { transform: [{ translateY: floatAnim }] },
                  ]}
                >
                  <View style={styles.bookGlow} />
                  <Image source={{ uri: book.image }} style={styles.bookCover} />
                  <View style={styles.bookHeroBadge}>
                    <View style={[styles.liveDot, !isActive && styles.liveDotPaused]} />
                    <Text style={styles.bookHeroBadgeText}>
                      {isActive ? 'ODAKTA' : 'MOLA'}
                    </Text>
                  </View>
                </Animated.View>

                <View style={styles.infoContainer}>
                  <Text style={styles.bookTitle} numberOfLines={2}>
                    {book.title}
                  </Text>
                  <Text style={styles.bookAuthor}>{book.author}</Text>
                </View>
              </>
            ) : (
              <View style={styles.compactBookCard}>
                <Image source={{ uri: book.image }} style={styles.compactBookCover} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.compactBookEyebrow}>ŞU AN OKUNUYOR</Text>
                  <Text style={styles.compactBookTitle} numberOfLines={2}>
                    {book.title}
                  </Text>
                  <Text style={styles.compactBookAuthor} numberOfLines={1}>
                    {book.author}
                  </Text>
                </View>
                <View
                  style={[
                    styles.compactStatusPill,
                    !isActive && styles.compactStatusPillPaused,
                  ]}
                >
                  <View style={[styles.statusDot, !isActive && styles.statusDotPaused]} />
                  <Text
                    style={[
                      styles.compactStatusText,
                      !isActive && { color: '#fbbf24' },
                    ]}
                  >
                    {isActive ? 'Odakta' : 'Mola'}
                  </Text>
                </View>
              </View>
            ))}

          {/* ── TIMER AREA ── */}
          <View
            style={[
              styles.timerWrapper,
              timerMode !== 'digital' && { flex: 1, justifyContent: 'center' },
            ]}
          >
            {/* Animated Pulse Rings (Only for Digital Mode) */}
            {isActive && animationMode === 'pulse' && timerMode === 'digital' && (
              <>
                <Animated.View
                  style={[
                    styles.pulseRing,
                    {
                      transform: [{ scale: pulseAnim }],
                      opacity: pulseAnim.interpolate({
                        inputRange: [1, 1.1],
                        outputRange: [0.28, 0],
                      }),
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.pulseRing,
                    {
                      transform: [{ scale: pulseAnim }],
                      opacity: pulseAnim.interpolate({
                        inputRange: [1, 1.1],
                        outputRange: [0.14, 0],
                      }),
                      padding: 80,
                    },
                  ]}
                />
              </>
            )}

            {timerMode === 'hourglass' ? (
              <View
                style={[
                  styles.hourglassStage,
                  isFullScreen && { transform: [{ scale: 1.24 }] },
                ]}
              >
                <View style={{ width: 160, height: 300 }}>
                  {/* WEB PROJESİNDEKİ KUM SAATİ BİREBİR AYNISI */}
                  {(() => {
                    const W = 160;
                    const H = 300;
                    const midX = W / 2;
                    const neckW = 8;
                    const rimH = 18;
                    const neckY = H / 2;

                    const cycleProgress = seconds % 60;
                    const topSandPct = 100 - (cycleProgress / 60) * 100;
                    const bottomSandPct = 100 - topSandPct;

                    const topInnerH = neckY - rimH;
                    const topSandH = (topSandPct / 100) * topInnerH;
                    const topSandFreeY = neckY - topSandH;
                    const topPolyY1 = topSandFreeY;
                    const topPolyY2 = neckY;

                    const topWidthAtY = (y: number) => {
                      const t = (y - rimH) / topInnerH;
                      return (W - 16) * (1 - t) + neckW * t;
                    };
                    const topFreeW = topWidthAtY(topSandFreeY);
                    const topPolyW1 = topWidthAtY(topPolyY1);
                    const topPolyW2 = topWidthAtY(topPolyY2);

                    const bottomInnerH = H - rimH - neckY;
                    const bottomSandH = (bottomSandPct / 100) * bottomInnerH;
                    const bottomSandFreeY = H - rimH - bottomSandH;
                    const bottomPolyY1 = bottomSandFreeY;
                    const bottomPolyY2 = H - rimH;

                    const bottomWidthAtY = (y: number) => {
                      const t = (y - neckY) / bottomInnerH;
                      return neckW * (1 - t) + (W - 16) * t;
                    };
                    const bottomFreeW = bottomWidthAtY(bottomSandFreeY);
                    const bottomPolyW1 = bottomWidthAtY(bottomPolyY1);
                    const bottomPolyW2 = bottomWidthAtY(bottomPolyY2);

                    const sandColor = '#6366f1';
                    const sandColor2 = '#06b6d4';

                    return (
                      <Svg
                        width={W}
                        height={H}
                        viewBox={`0 0 ${W} ${H}`}
                        style={{
                          filter: 'drop-shadow(0 8px 32px rgba(99,102,241,0.28))',
                        }}
                      >
                        <Defs>
                          <SvgLinearGradient id="hg-sandGrad" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0%" stopColor={sandColor2} />
                            <Stop offset="100%" stopColor={sandColor} />
                          </SvgLinearGradient>
                          <SvgLinearGradient id="hg-glassBody" x1="0" y1="0" x2="1" y2="0">
                            <Stop offset="0%" stopColor="white" stopOpacity="0.25" />
                            <Stop offset="40%" stopColor="white" stopOpacity="0.05" />
                            <Stop offset="100%" stopColor="white" stopOpacity="0.15" />
                          </SvgLinearGradient>
                          <SvgLinearGradient id="hg-rimGrad" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0%" stopColor="#e2e8f0" />
                            <Stop offset="50%" stopColor="#94a3b8" />
                            <Stop offset="100%" stopColor="#cbd5e1" />
                          </SvgLinearGradient>
                          <SvgLinearGradient id="hg-glassShine" x1="0" y1="0" x2="1" y2="0">
                            <Stop offset="0%" stopColor="white" stopOpacity="0.6" />
                            <Stop offset="100%" stopColor="white" stopOpacity="0" />
                          </SvgLinearGradient>
                        </Defs>

                        {topSandPct > 0 && (
                          <Polygon
                            points={`${midX - topPolyW1 / 2},${topPolyY1} ${midX + topPolyW1 / 2},${topPolyY1} ${midX + topPolyW2 / 2},${topPolyY2} ${midX - topPolyW2 / 2},${topPolyY2}`}
                            fill="url(#hg-sandGrad)"
                            opacity="0.92"
                          />
                        )}
                        {topSandPct > 1 && (
                          <Line
                            x1={midX - topFreeW / 2 + 2}
                            y1={topSandFreeY + 1}
                            x2={midX + topFreeW / 2 - 2}
                            y2={topSandFreeY + 1}
                            stroke="white"
                            strokeWidth="2"
                            strokeOpacity="0.4"
                            strokeLinecap="round"
                          />
                        )}

                        {bottomSandPct > 0 && (
                          <Polygon
                            points={`${midX - bottomPolyW1 / 2},${bottomPolyY1} ${midX + bottomPolyW1 / 2},${bottomPolyY1} ${midX + bottomPolyW2 / 2},${bottomPolyY2} ${midX - bottomPolyW2 / 2},${bottomPolyY2}`}
                            fill="url(#hg-sandGrad)"
                            opacity="0.92"
                          />
                        )}
                        {bottomSandPct > 1 && (
                          <Line
                            x1={midX - bottomFreeW / 2 + 2}
                            y1={bottomSandFreeY - 1}
                            x2={midX + bottomFreeW / 2 - 2}
                            y2={bottomSandFreeY - 1}
                            stroke="white"
                            strokeWidth="2"
                            strokeOpacity="0.35"
                            strokeLinecap="round"
                          />
                        )}

                        <Polygon
                          points={`${8},${rimH} ${W - 8},${rimH} ${midX + neckW / 2},${neckY} ${midX - neckW / 2},${neckY}`}
                          fill="url(#hg-glassBody)"
                          stroke="white"
                          strokeWidth="1.5"
                          strokeOpacity="0.4"
                        />
                        <Polygon
                          points={`${midX - neckW / 2},${neckY} ${midX + neckW / 2},${neckY} ${W - 8},${H - rimH} ${8},${H - rimH}`}
                          fill="url(#hg-glassBody)"
                          stroke="white"
                          strokeWidth="1.5"
                          strokeOpacity="0.4"
                        />
                        <Polygon
                          points={`${10},${rimH + 4} ${22},${rimH + 4} ${midX - neckW / 2 - 2},${neckY - 8} ${midX - neckW / 2 - 14},${neckY - 8}`}
                          fill="url(#hg-glassShine)"
                          opacity="0.5"
                        />

                        <Rect
                          x={midX - neckW / 2}
                          y={neckY - 2}
                          width={neckW}
                          height={4}
                          fill={sandColor}
                          rx="2"
                          opacity="0.7"
                        />

                        {isActive && topSandPct > 0 && (
                          <Rect
                            x={midX - 1}
                            y={neckY + 2}
                            width={2}
                            height={
                              bottomSandFreeY > neckY + 14
                                ? bottomSandFreeY - neckY - 14
                                : 28
                            }
                            fill={sandColor2}
                            opacity={seconds % 2 === 0 ? '0.8' : '0.3'}
                            rx="1"
                          />
                        )}

                        <Rect x="2" y="2" width={W - 4} height={rimH - 2} rx="8" fill="url(#hg-rimGrad)" />
                        <Rect x="4" y="3" width={W - 8} height="6" rx="4" fill="white" fillOpacity="0.5" />
                        <Rect x="2" y={H - rimH} width={W - 4} height={rimH - 2} rx="8" fill="url(#hg-rimGrad)" />
                        <Rect x="4" y={H - 10} width={W - 8} height="6" rx="4" fill="white" fillOpacity="0.3" />
                      </Svg>
                    );
                  })()}
                </View>

                <BlurView intensity={24} tint="dark" style={styles.hourglassTimePill}>
                  <Text style={styles.hourglassTimeText}>{formatTime(displaySeconds)}</Text>
                  <View style={styles.statusBadge}>
                    <View style={isActive ? styles.activeDot : styles.pausedDot} />
                    <Text
                      style={isActive ? styles.statusTextActive : styles.statusTextPaused}
                    >
                      {isActive ? 'Okunuyor' : 'Duraklatıldı'}
                    </Text>
                  </View>
                </BlurView>
              </View>
            ) : timerMode === 'ring' ? (
              <View
                style={[
                  styles.ringStage,
                  isFullScreen && { transform: [{ scale: 1.3 }] },
                ]}
              >
                <Svg width="240" height="240" viewBox="0 0 240 240" style={{ position: 'absolute' }}>
                  <Circle
                    cx="120"
                    cy="120"
                    r="105"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="6"
                    fill="none"
                  />
                  <AnimatedCircle
                    cx="120"
                    cy="120"
                    r="105"
                    stroke={isActive ? '#34d399' : '#f59e0b'}
                    strokeWidth="6"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 105}
                    strokeDashoffset={circleAnim.interpolate({
                      inputRange: [0, 60],
                      outputRange:
                        timerDirection === 'down'
                          ? [0, 2 * Math.PI * 105]
                          : [2 * Math.PI * 105, 0],
                      extrapolate: 'clamp',
                    })}
                    transform="rotate(-90 120 120)"
                  />
                </Svg>
                <BlurView intensity={24} tint="dark" style={styles.ringBlur}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[styles.timerText, { fontSize: 38 }]}
                  >
                    {formatTime(displaySeconds)}
                  </Text>
                  <View style={styles.statusBadge}>
                    <View style={isActive ? styles.activeDot : styles.pausedDot} />
                    <Text
                      style={isActive ? styles.statusTextActive : styles.statusTextPaused}
                    >
                      {isActive ? 'Okunuyor' : 'Duraklatıldı'}
                    </Text>
                  </View>
                </BlurView>
              </View>
            ) : timerMode === 'orb' ? (
              <View
                style={[
                  styles.orbStage,
                  isFullScreen && { transform: [{ scale: 1.3 }] },
                ]}
              >
                {(() => {
                  const fillPct =
                    timerDirection === 'down'
                      ? (targetMinutes * 60 - seconds) / (targetMinutes * 60)
                      : (seconds % 60) / 60;
                  const validFillPct = isNaN(fillPct) ? 0 : Math.max(0, Math.min(1, fillPct));
                  const liqY = 240 - validFillPct * 240;
                  return (
                    <Svg width="240" height="240" viewBox="0 0 240 240" style={{ position: 'absolute' }}>
                      <Defs>
                        <ClipPath id="orb-clip">
                          <Circle cx="120" cy="120" r="110" />
                        </ClipPath>
                        <SvgLinearGradient id="orb-liq" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor="#34d399" />
                          <Stop offset="100%" stopColor="#10b981" />
                        </SvgLinearGradient>
                      </Defs>
                      <Circle
                        cx="120"
                        cy="120"
                        r="110"
                        fill="rgba(255,255,255,0.05)"
                        stroke="rgba(255,255,255,0.2)"
                        strokeWidth="2"
                      />
                      <Rect
                        x="0"
                        y={liqY}
                        width="240"
                        height="240"
                        fill="url(#orb-liq)"
                        clipPath="url(#orb-clip)"
                        opacity="0.9"
                      />
                      <Ellipse
                        cx="70"
                        cy="60"
                        rx="15"
                        ry="30"
                        fill="white"
                        opacity="0.15"
                        transform="rotate(-30 70 60)"
                      />
                    </Svg>
                  );
                })()}
                <BlurView intensity={20} tint="dark" style={styles.orbBlur}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.timerText,
                      {
                        fontSize: 38,
                        textShadowColor: 'rgba(0,0,0,0.5)',
                        textShadowOffset: { width: 0, height: 2 },
                        textShadowRadius: 4,
                      },
                    ]}
                  >
                    {formatTime(displaySeconds)}
                  </Text>
                  <View style={styles.statusBadge}>
                    <View style={isActive ? styles.activeDot : styles.pausedDot} />
                    <Text
                      style={isActive ? styles.statusTextActive : styles.statusTextPaused}
                    >
                      {isActive ? 'Okunuyor' : 'Duraklatıldı'}
                    </Text>
                  </View>
                </BlurView>
              </View>
            ) : (
              <View
                style={[
                  styles.digitalTimerShell,
                  { transform: [{ scale: isFullScreen ? 1.45 : 1 }] },
                ]}
              >
                <LinearGradient
                  colors={['rgba(99,102,241,0.24)', 'rgba(50,20,100,0.28)', 'rgba(255,255,255,0.07)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.digitalTimerGlow} />
                <Text style={styles.digitalTimerEyebrow}>
                  {timerDirection === 'down' ? 'KALAN SÜRE' : 'OKUMA SÜRESİ'}
                </Text>
                <Text style={styles.timerText}>{formatTime(displaySeconds)}</Text>
                <View style={styles.statusBadge}>
                  <View style={isActive ? styles.activeDot : styles.pausedDot} />
                  <Text
                    style={isActive ? styles.statusTextActive : styles.statusTextPaused}
                  >
                    {isActive ? 'Okunuyor' : 'Duraklatıldı'}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* ── CONTROLS ── */}
        {!isFullScreen && (
          <BlurView intensity={32} tint="dark" style={styles.controlsDock}>
            <TouchableOpacity
              onPress={() => {
                if (!selectedSound) {
                  setIsSettingsModalOpen(true);
                  return;
                }
                setIsAudioPlaying((v) => !v);
              }}
              style={styles.sideControlBtn}
              accessibilityRole="button"
              accessibilityLabel={
                selectedSound
                  ? isAudioPlaying
                    ? 'Arka plan sesini duraklat'
                    : 'Arka plan sesini çal'
                  : 'Arka plan sesi seç'
              }
            >
              {selectedSound && isAudioPlaying ? (
                <Volume2 size={21} color="#a5b4fc" />
              ) : (
                <VolumeX size={21} color="rgba(255,255,255,0.52)" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handlePauseToggle}
              activeOpacity={0.85}
              style={styles.playPauseBtnWrap}
              accessibilityRole="button"
              accessibilityLabel={isActive ? 'Okumayı duraklat' : 'Okumaya devam et'}
            >
              <LinearGradient
                colors={isActive ? ['#6366f1', '#8b5cf6'] : ['#f59e0b', '#ea580c']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.playPauseBtn}
              >
                {isActive ? (
                  <Pause size={27} color="#ffffff" fill="#ffffff" />
                ) : (
                  <Play
                    size={27}
                    color="#ffffff"
                    fill="#ffffff"
                    style={{ marginLeft: 3 }}
                  />
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleFinishTimer}
              activeOpacity={0.85}
              style={styles.finishBtnWrapper}
              accessibilityRole="button"
              accessibilityLabel="Oturumu bitir"
            >
              <LinearGradient
                colors={['#10b981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.finishBtn}
              >
                <Square size={18} color="#ffffff" fill="#ffffff" />
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setIsFullScreen(true)}
              style={styles.sideControlBtn}
              accessibilityRole="button"
              accessibilityLabel="Tam ekran okuma"
            >
              <Maximize size={21} color="#e2e8f0" />
            </TouchableOpacity>
          </BlurView>
        )}
      </SafeAreaView>

      {/* ── SETTINGS MODAL ── */}
      <Modal visible={isSettingsModalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsSettingsModalOpen(false)}
          />

          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Ayarlar & Odak</Text>
                <Text style={styles.modalHeaderSub}>
                  Okuma deneyimini kişiselleştir
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsSettingsModalOpen(false)}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="Ayarları kapat"
              >
                <X size={18} color="rgba(255,255,255,0.75)" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.settingsScroll}
            >
              {/* Timer Direction Settings */}
              <View style={styles.settingsSection}>
                <View style={styles.settingsLabelRow}>
                  <Clock size={13} color="#a5b4fc" />
                  <Text style={styles.settingsLabel}>SAYAÇ TÜRÜ</Text>
                </View>
                <View style={styles.twoCol}>
                  {[
                    { id: 'up', label: 'İleri Sayım', icon: Clock },
                    { id: 'down', label: 'Geri Sayım', icon: HourglassIcon },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isSelected = timerDirection === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.choiceCard,
                          isSelected && styles.choiceCardActive,
                        ]}
                        onPress={() => setTimerDirection(item.id as any)}
                        activeOpacity={0.85}
                      >
                        <View
                          style={[
                            styles.choiceIcon,
                            isSelected && styles.choiceIconActive,
                          ]}
                        >
                          <Icon
                            size={18}
                            color={isSelected ? '#6ee7b7' : 'rgba(255,255,255,0.62)'}
                          />
                        </View>
                        <Text
                          style={[
                            styles.choiceText,
                            isSelected && styles.choiceTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {timerDirection === 'down' && (
                <View style={styles.settingsSection}>
                  <View style={styles.settingsLabelRow}>
                    <HourglassIcon size={13} color="#a5b4fc" />
                    <Text style={styles.settingsLabel}>SÜRE HEDEFİ</Text>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.durationRow}
                  >
                    {[15, 30, 45, 60, 90, 120].map((mins) => {
                      const isSelected = targetMinutes === mins;
                      return (
                        <TouchableOpacity
                          key={mins}
                          style={[
                            styles.durationChip,
                            isSelected && styles.durationChipActive,
                          ]}
                          onPress={() => setTargetMinutes(mins)}
                          activeOpacity={0.85}
                        >
                          <Text
                            style={[
                              styles.durationChipText,
                              isSelected && styles.durationChipTextActive,
                            ]}
                          >
                            {mins} dk
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Timer Mode Settings */}
              <View style={styles.settingsSection}>
                <View style={styles.settingsLabelRow}>
                  <MonitorSmartphone size={13} color="#a5b4fc" />
                  <Text style={styles.settingsLabel}>SAYAÇ GÖRÜNÜMÜ</Text>
                </View>
                <View style={styles.twoCol}>
                  {[
                    { id: 'hourglass', label: 'Kum Saati', icon: HourglassIcon },
                    { id: 'ring', label: 'Halka', icon: CircleIcon },
                    { id: 'orb', label: 'Küre', icon: CircleIcon },
                    { id: 'digital', label: 'Dijital', icon: MonitorSmartphone },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = timerMode === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => setTimerMode(item.id as any)}
                        activeOpacity={0.85}
                        style={[
                          styles.choiceCard,
                          active && styles.choiceCardActive,
                        ]}
                      >
                        <View
                          style={[
                            styles.choiceIcon,
                            active && styles.choiceIconActive,
                          ]}
                        >
                          <Icon
                            size={18}
                            color={active ? '#6ee7b7' : 'rgba(255,255,255,0.62)'}
                          />
                        </View>
                        <Text
                          style={[
                            styles.choiceText,
                            active && styles.choiceTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Animation Mode Settings */}
              <View style={styles.settingsSection}>
                <View style={styles.settingsLabelRow}>
                  <Sparkles size={13} color="#a5b4fc" />
                  <Text style={styles.settingsLabel}>ANİMASYON MODU</Text>
                </View>
                <View style={styles.animationWrap}>
                  {[
                    { id: 'pulse', label: 'Nabız', icon: Sparkles },
                    { id: 'rain', label: 'Yağmur', icon: CloudRain },
                    { id: 'snow', label: 'Kar', icon: Wind },
                    { id: 'cafe', label: 'Kafe', icon: Music },
                    { id: 'off', label: 'Kapalı', icon: X },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = animationMode === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => setAnimationMode(item.id as any)}
                        activeOpacity={0.85}
                        style={[
                          styles.animChip,
                          active && styles.animChipActive,
                        ]}
                      >
                        <Icon
                          size={14}
                          color={active ? '#c7d2fe' : 'rgba(255,255,255,0.52)'}
                        />
                        <Text
                          style={[
                            styles.animChipText,
                            active && styles.animChipTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Ambient Sound Selection */}
              <View style={styles.settingsSection}>
                <View style={styles.settingsLabelRow}>
                  <Music size={13} color="#a5b4fc" />
                  <Text style={styles.settingsLabel}>ARKA PLAN SESİ</Text>
                </View>
                {ambientSounds.length === 0 ? (
                  <View style={styles.ambientEmpty}>
                    <View style={styles.ambientEmptyIcon}>
                      <Music size={18} color="#a5b4fc" />
                    </View>
                    <Text style={styles.ambientEmptyText}>
                      Henüz ortam sesi yok. Ortam Sesleri ekranından doğa, yağmur veya odak
                      sesleri ekleyebilirsiniz.
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setIsSettingsModalOpen(false);
                        router.push('/ambient-sounds');
                      }}
                      activeOpacity={0.85}
                      style={styles.ambientEmptyBtn}
                    >
                      <Music size={14} color="#c7d2fe" />
                      <Text style={styles.ambientEmptyBtnText}>Ortam Seslerini Aç</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.soundList}>
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedSoundId(null);
                        setIsAudioPlaying(false);
                      }}
                      activeOpacity={0.85}
                      style={[
                        styles.soundRow,
                        selectedSoundId === null && styles.soundRowActive,
                      ]}
                    >
                      <View
                        style={[
                          styles.soundIcon,
                          selectedSoundId === null && styles.soundIconActive,
                        ]}
                      >
                        <VolumeX
                          size={15}
                          color={
                            selectedSoundId === null
                              ? '#a5b4fc'
                              : 'rgba(255,255,255,0.55)'
                          }
                        />
                      </View>
                      <Text
                        style={[
                          styles.soundName,
                          selectedSoundId === null && styles.soundNameActive,
                        ]}
                      >
                        Sessiz Mod
                      </Text>
                      {selectedSoundId === null && (
                        <CheckCircle2 size={17} color="#a5b4fc" />
                      )}
                    </TouchableOpacity>

                    {ambientSounds.map((item) => {
                      const active = selectedSoundId === item.id;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          onPress={() => {
                            setSelectedSoundId(item.id);
                            setIsAudioPlaying(true);
                          }}
                          activeOpacity={0.85}
                          style={[styles.soundRow, active && styles.soundRowActive]}
                        >
                          <View
                            style={[
                              styles.soundIcon,
                              active && styles.soundIconActive,
                            ]}
                          >
                            {active ? (
                              <Volume2 size={15} color="#a5b4fc" />
                            ) : (
                              <Music size={15} color="rgba(255,255,255,0.55)" />
                            )}
                          </View>
                          <Text
                            style={[
                              styles.soundName,
                              active && styles.soundNameActive,
                            ]}
                            numberOfLines={1}
                          >
                            {item.name}
                          </Text>
                          {active && <CheckCircle2 size={17} color="#a5b4fc" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── FINISH MODAL ── */}
      <Modal visible={isFinishModalOpen} transparent animationType="fade">
        <View style={[styles.modalOverlay, { justifyContent: 'center' }]}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsFinishModalOpen(false)}
          />

          <KeyboardAvoidingView behavior="padding" style={{ width: '100%' }}>
            <View style={[styles.modalContent, styles.finishSheet]}>
              <View style={styles.modalHandle} />

              <View style={styles.finishHeader}>
                <LinearGradient
                  colors={['#10b981', '#059669']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.finishHeaderIcon}
                >
                  <CheckCircle2 size={21} color="#ffffff" />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Oturum Tamamlandı 🎉</Text>
                  <View style={styles.finishTimeRow}>
                    <Clock size={12} color="#a5b4fc" />
                    <Text style={styles.modalSubtitle}>
                      Süre:{' '}
                      <Text style={{ color: '#ffffff', fontWeight: '800' }}>
                        {formatTime(seconds)}
                      </Text>
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setIsFinishModalOpen(false)}
                  style={styles.modalCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Tamamlanan oturum penceresini kapat"
                >
                  <X size={18} color="rgba(255,255,255,0.75)" />
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.inputWrapper}>
                  <Text style={styles.inputLabel}>Bugün Kaç Sayfa Okudunuz?</Text>
                  <TextInput
                    placeholder="Örn: 15"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    keyboardType="number-pad"
                    value={pagesReadInput}
                    onChangeText={setPagesReadInput}
                    style={styles.input}
                    autoFocus
                  />
                </View>

                <View style={styles.inputWrapper}>
                  <Text style={styles.inputLabel}>
                    Şu An Kaçıncı Sayfadasınız? (İsteğe Bağlı)
                  </Text>
                  <TextInput
                    placeholder={`Şu an: ${oldPagesState}. Sayfa`}
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    keyboardType="number-pad"
                    value={currentPageInput}
                    onChangeText={setCurrentPageInput}
                    style={styles.input}
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={handleSaveSession}
                activeOpacity={0.85}
                style={styles.saveBtnWrapper}
              >
                <LinearGradient
                  colors={['#4f46e5', '#6366f1', '#8b5cf6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.saveBtn}
                >
                  <CheckCircle2 size={20} color="#ffffff" />
                  <Text style={styles.saveBtnText}>Kaydet ve Bitir</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

// SVG için Web uyumlu Wrapper (collapsable uyarısını çözer)
const CircleWrapper = React.forwardRef((props: any, ref: any) => {
  const { collapsable, ...rest } = props;
  return <Circle ref={ref} {...rest} />;
});
const AnimatedCircle = Animated.createAnimatedComponent(CircleWrapper);

const PathWrapper = React.forwardRef((props: any, ref: any) => {
  const { collapsable, ...rest } = props;
  return <Path ref={ref} {...rest} />;
});
const AnimatedPath = Animated.createAnimatedComponent(PathWrapper);

const RectWrapper = React.forwardRef((props: any, ref: any) => {
  const { collapsable, ...rest } = props;
  return <Rect ref={ref} {...rest} />;
});
const AnimatedRect = Animated.createAnimatedComponent(RectWrapper);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#070912' },
  bgImage: { width: '100%', height: '100%', opacity: 0.5 },
  bgAuraTop: {
    position: 'absolute',
    top: -120,
    left: -80,
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  bgAuraBottom: {
    position: 'absolute',
    bottom: -140,
    right: -100,
    width: 340,
    height: 340,
    borderRadius: 170,
  },
  safeArea: { flex: 1 },

  // ── Loading / not found ──
  loadingRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#070b18',
    overflow: 'hidden',
  },
  loadingOrbA: {
    position: 'absolute',
    top: -80,
    left: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(99,102,241,0.22)',
  },
  loadingOrbB: {
    position: 'absolute',
    bottom: -90,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(168,85,247,0.16)',
  },
  loadingIconTile: {
    width: 66,
    height: 66,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  loadingTitle: { color: '#ffffff', fontSize: 22, fontWeight: '900', letterSpacing: -0.4 },
  loadingSub: {
    color: 'rgba(226,232,240,0.62)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 5,
    textAlign: 'center',
  },
  notFoundRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#070b18',
    padding: 24,
  },
  notFoundCard: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    backgroundColor: 'rgba(19,24,44,0.86)',
    paddingHorizontal: 24,
    paddingVertical: 30,
  },
  notFoundIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  notFoundTitle: { color: '#ffffff', fontSize: 18, fontWeight: '900' },
  notFoundText: {
    color: 'rgba(226,232,240,0.62)',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
  },
  notFoundBtnWrap: { marginTop: 18, borderRadius: 14, overflow: 'hidden' },
  notFoundBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 14,
  },
  notFoundBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '900' },

  // ── Header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
    zIndex: 10,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  fullscreenExitBtn: {
    position: 'absolute',
    top: 18,
    right: 18,
    zIndex: 50,
    backgroundColor: 'rgba(7,9,18,0.55)',
  },
  headerPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(13,18,36,0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 18,
  },
  headerPillIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#ffffff', fontSize: 12.5, fontWeight: '900', letterSpacing: 0.1 },
  headerSub: {
    color: 'rgba(226,232,240,0.55)',
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 1,
  },

  // ── Main stage ──
  mainContent: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  compactBookCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(15,20,38,0.62)',
    padding: 10,
    marginBottom: 8,
    overflow: 'hidden',
  },
  compactBookCover: {
    width: 50,
    height: 72,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  compactBookEyebrow: {
    color: '#a5b4fc',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  compactBookTitle: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '900',
    marginTop: 2,
    letterSpacing: -0.2,
  },
  compactBookAuthor: {
    color: 'rgba(226,232,240,0.58)',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  compactStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.22)',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 9,
  },
  compactStatusPillPaused: {
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderColor: 'rgba(245,158,11,0.22)',
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#34d399' },
  statusDotPaused: { backgroundColor: '#f59e0b' },
  compactStatusText: { color: '#6ee7b7', fontSize: 8.5, fontWeight: '900' },

  bookHeroWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    marginBottom: 22,
  },
  bookGlow: {
    position: 'absolute',
    width: 190,
    height: 260,
    borderRadius: 30,
    backgroundColor: 'rgba(99,102,241,0.32)',
  },
  bookCover: {
    width: 150,
    height: 225,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  bookHeroBadge: {
    position: 'absolute',
    bottom: -10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(7,9,18,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#34d399' },
  liveDotPaused: { backgroundColor: '#f59e0b' },
  bookHeroBadgeText: {
    color: '#e2e8f0',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 1,
  },
  infoContainer: {
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 12,
  },
  bookTitle: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  bookAuthor: {
    color: 'rgba(226,232,240,0.58)',
    fontSize: 13.5,
    fontWeight: '600',
  },

  // ── Timer area ──
  timerWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingVertical: 8,
  },
  pulseRing: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(99,102,241,0.9)',
  },
  hourglassStage: { alignItems: 'center', justifyContent: 'center' },
  hourglassTimePill: {
    marginTop: 4,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
    backgroundColor: 'rgba(10,14,28,0.58)',
    paddingHorizontal: 30,
    paddingVertical: 10,
    alignItems: 'center',
    overflow: 'hidden',
  },
  hourglassTimeText: {
    color: '#fbbf24',
    fontSize: 39,
    fontWeight: '900',
    letterSpacing: 2,
    fontVariant: ['tabular-nums'],
  },
  ringStage: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringBlur: {
    width: 188,
    height: 188,
    borderRadius: 94,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(10,14,28,0.4)',
  },
  orbStage: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbBlur: {
    width: 186,
    height: 186,
    borderRadius: 93,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(10,14,28,0.22)',
  },
  digitalTimerShell: {
    width: 260,
    borderRadius: 34,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
    paddingHorizontal: 24,
    paddingVertical: 22,
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(14,18,36,0.6)',
  },
  digitalTimerGlow: {
    position: 'absolute',
    top: -70,
    right: -50,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(129,140,248,0.16)',
  },
  digitalTimerEyebrow: {
    color: 'rgba(199,210,254,0.72)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.8,
    marginBottom: 8,
  },
  timerText: {
    color: '#ffffff',
    fontSize: 54,
    fontWeight: '900',
    letterSpacing: 2,
    fontVariant: ['tabular-nums'],
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  activeDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#34d399' },
  pausedDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#f59e0b' },
  statusTextActive: {
    color: '#6ee7b7',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  statusTextPaused: {
    color: '#fbbf24',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  // ── Controls dock ──
  controlsDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.11)',
    backgroundColor: 'rgba(9,12,24,0.55)',
    overflow: 'hidden',
  },
  sideControlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  playPauseBtnWrap: {
    width: 62,
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  playPauseBtn: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 31,
  },
  finishBtnWrapper: {
    width: 50,
    height: 50,
    borderRadius: 25,
    overflow: 'hidden',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
    elevation: 6,
  },
  finishBtn: {
    width: '100%',
    height: '100%',
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Modals ──
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(3,5,12,0.74)',
  },
  modalContent: {
    backgroundColor: '#10152b',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingTop: 10,
    maxHeight: '90%',
  },
  finishSheet: {
    alignSelf: 'center',
    width: '90%',
    borderRadius: 28,
    padding: 20,
    maxHeight: '90%',
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  modalHeaderSub: {
    color: 'rgba(226,232,240,0.55)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  modalTitle: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  modalSubtitle: {
    color: 'rgba(226,232,240,0.58)',
    fontSize: 12,
    fontWeight: '600',
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsScroll: {
    paddingHorizontal: 18,
    paddingBottom: 50,
    paddingTop: 4,
  },
  settingsSection: { marginBottom: 18 },
  settingsLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 9,
  },
  settingsLabel: {
    color: 'rgba(226,232,240,0.68)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceCard: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  choiceCardActive: {
    backgroundColor: 'rgba(52,211,153,0.1)',
    borderColor: 'rgba(52,211,153,0.5)',
  },
  choiceIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  choiceIconActive: { backgroundColor: 'rgba(52,211,153,0.15)' },
  choiceText: { color: 'rgba(226,232,240,0.68)', fontSize: 11.5, fontWeight: '700' },
  choiceTextActive: { color: '#6ee7b7', fontWeight: '900' },
  durationRow: { gap: 8, paddingVertical: 2, paddingRight: 8 },
  durationChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  durationChipActive: {
    backgroundColor: 'rgba(99,102,241,0.22)',
    borderColor: 'rgba(129,140,248,0.8)',
  },
  durationChipText: { color: 'rgba(226,232,240,0.64)', fontSize: 13, fontWeight: '700' },
  durationChipTextActive: { color: '#c7d2fe', fontWeight: '900' },
  animationWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  animChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  animChipActive: {
    backgroundColor: 'rgba(99,102,241,0.22)',
    borderColor: 'rgba(129,140,248,0.8)',
  },
  animChipText: { color: 'rgba(226,232,240,0.64)', fontSize: 11.5, fontWeight: '700' },
  animChipTextActive: { color: '#c7d2fe', fontWeight: '900' },
  ambientEmpty: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    padding: 16,
  },
  ambientEmptyIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(99,102,241,0.18)',
    marginBottom: 9,
  },
  ambientEmptyText: {
    color: 'rgba(226,232,240,0.68)',
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 17,
    textAlign: 'center',
  },
  ambientEmptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 11,
    backgroundColor: 'rgba(99,102,241,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(129,140,248,0.55)',
  },
  ambientEmptyBtnText: { color: '#e0e7ff', fontSize: 11.5, fontWeight: '900' },
  soundList: { gap: 7 },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  soundRowActive: {
    backgroundColor: 'rgba(99,102,241,0.17)',
    borderColor: 'rgba(129,140,248,0.65)',
  },
  soundIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  soundIconActive: { backgroundColor: 'rgba(99,102,241,0.25)' },
  soundName: { flex: 1, color: 'rgba(226,232,240,0.7)', fontSize: 12.5, fontWeight: '700' },
  soundNameActive: { color: '#ffffff', fontWeight: '900' },

  // ── Finish modal ──
  finishHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  finishHeaderIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  inputGroup: { gap: 12, marginBottom: 18 },
  inputWrapper: { gap: 7 },
  inputLabel: {
    color: 'rgba(226,232,240,0.68)',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.2,
    marginLeft: 2,
  },
  input: {
    height: 50,
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    paddingHorizontal: 15,
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  saveBtnWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
    marginBottom: Platform.OS === 'ios' ? 4 : 0,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 54,
    borderRadius: 16,
  },
  saveBtnText: { color: '#ffffff', fontSize: 14.5, fontWeight: '900' },
});
