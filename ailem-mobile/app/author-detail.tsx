import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { BookOpen, User } from 'lucide-react-native';
import { useAuth } from '../context/auth-context';
import { onBooksUpdate } from '../lib/dataService';
import type { Book } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  Card,
  EmptyState,
  IconTile,
  ScreenHeader,
} from '../components/ui';

export default function AuthorDetailScreen() {
  const { authorName } = useLocalSearchParams();
  const { familyId, loading: authLoading } = useAuth();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  const author = String(Array.isArray(authorName) ? authorName[0] : authorName || '').trim();

  useEffect(() => {
    if (authLoading) return;
    if (!author) {
      setLoading(false);
      return;
    }

    let unsubscribe: any = () => {};
    try {
      unsubscribe = onBooksUpdate((data) => {
        setBooks(data || []);
        setLoading(false);
      }, false, familyId);
    } catch (e) {
      console.warn('Error fetching author books:', e);
      setLoading(false);
    }

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [author, familyId, authLoading]);

  const authorBooks = useMemo(
    () => books.filter((b) => (b.author || '').trim().toLocaleLowerCase('tr-TR') === author.toLocaleLowerCase('tr-TR')),
    [books, author]
  );
  const totalPages = useMemo(
    () => authorBooks.reduce((sum, b) => sum + (Number(b.pageCount) || 0), 0),
    [authorBooks]
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={theme.brand.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Yazar Profili"
        subtitle={author || 'Yazar seçilmedi'}
        icon={<User size={19} color="#fff" />}
        iconColors={['#8b5cf6', '#6d28d9']}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 18) + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Card style={{ marginBottom: 16, alignItems: 'center' }}>
          <IconTile colors={['#8b5cf6', '#6d28d9']} size={58} radius={20}>
            <User size={28} color="#fff" />
          </IconTile>
          <Text style={{ fontSize: 19, fontWeight: '900', color: theme.textPrimary, marginTop: 12, textAlign: 'center', letterSpacing: -0.3 }}>
            {author || 'Bilinmeyen Yazar'}
          </Text>
          <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted, marginTop: 4, textAlign: 'center' }}>
            Kütüphanede {authorBooks.length} kitap • {totalPages.toLocaleString('tr-TR')} sayfa
          </Text>
        </Card>

        {authorBooks.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={28} color="#8b5cf6" />}
            accent="#8b5cf6"
            title="Kitap bulunamadı"
            description="Bu yazara ait kitap kütüphanede kayıtlı değil."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {authorBooks.map((book) => (
              <Card key={book.id} padded={false}>
                <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
                  <View style={[styles.cover, { backgroundColor: theme.cardSubtle }]}>
                    {book.image ? (
                      <Image source={{ uri: book.image }} style={styles.coverImage} resizeMode="cover" />
                    ) : (
                      <BookOpen size={20} color={theme.textMuted} />
                    )}
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '800', color: theme.textPrimary }} numberOfLines={2}>
                      {book.title}
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 3 }}>
                      {book.pageCount ? `${book.pageCount} sayfa` : 'Sayfa sayısı bilinmiyor'}
                      {book.rating ? ` • ${book.rating} ⭐` : ''}
                    </Text>
                    {book.tags && book.tags.length > 0 ? (
                      <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
                        {book.tags.slice(0, 3).join(' • ')}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    width: 48,
    height: 66,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
});
