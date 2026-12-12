import { LinearGradient } from 'expo-linear-gradient';
import { BookOpen } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

const COVER_PALETTES: Array<[string, string]> = [
  ['#047857', '#0D9488'],
  ['#4F46E5', '#7C3AED'],
  ['#0369A1', '#0891B2'],
  ['#BE185D', '#DB2777'],
  ['#B45309', '#D97706'],
  ['#334155', '#475569'],
];

export const normalizeBookCoverUri = (raw?: string | null): string | null => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
  if (trimmed.includes('placehold.co')) return null;

  // Upgrade plain http:// URLs (e.g. legacy Google Books / Open Library links) for Android TLS safety
  if (trimmed.startsWith('http://')) {
    return 'https://' + trimmed.slice('http://'.length);
  }
  if (trimmed.startsWith('//')) {
    return 'https:' + trimmed;
  }
  return trimmed;
};

interface BookCoverImageProps {
  uri?: string | null;
  title?: string;
  author?: string;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  compact?: boolean;
}

function BookCoverImage({
  uri,
  title,
  author,
  style,
  imageStyle,
  compact = false,
}: BookCoverImageProps) {
  const normalized = useMemo(() => normalizeBookCoverUri(uri), [uri]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed((prev) => (prev ? false : prev));
  }, [normalized]);

  const colors = useMemo(() => {
    const seed = (title || 'Kitap')
      .split('')
      .reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    return COVER_PALETTES[seed % COVER_PALETTES.length];
  }, [title]);

  if (!normalized || failed) {
    return (
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.fallbackBox, style]}
      >
        <View style={styles.spineStripe} />
        <View style={styles.fallbackInner}>
          <View style={styles.iconCircle}>
            <BookOpen size={compact ? 14 : 18} color="#FFFFFF" />
          </View>
          {title ? (
            <Text
              style={[styles.fallbackTitle, compact && styles.fallbackTitleCompact]}
              numberOfLines={compact ? 2 : 3}
            >
              {title}
            </Text>
          ) : null}
          {!compact && author ? (
            <Text style={styles.fallbackAuthor} numberOfLines={1}>
              {author}
            </Text>
          ) : null}
        </View>
      </LinearGradient>
    );
  }

  return (
    <View style={[styles.imageWrapper, style]}>
      <Image
        source={{ uri: normalized }}
        style={[styles.imageFill, imageStyle]}
        onError={() => setFailed(true)}
        onLoad={(e) => {
          const src = e?.nativeEvent?.source;
          if (src && src.width > 0 && src.width <= 2 && src.height <= 2) {
            setFailed(true);
          }
        }}
      />
    </View>
  );
}

export default React.memo(BookCoverImage);

const styles = StyleSheet.create({
  imageWrapper: {
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  imageFill: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  fallbackBox: {
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  spineStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  fallbackInner: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 8,
    paddingVertical: 10,
    paddingLeft: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackTitle: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 14.5,
  },
  fallbackTitleCompact: {
    fontSize: 10,
    lineHeight: 13,
  },
  fallbackAuthor: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 9.5,
    fontWeight: '600',
    textAlign: 'center',
  },
});
