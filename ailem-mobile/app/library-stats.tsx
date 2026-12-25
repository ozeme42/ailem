import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { format, parseISO, isValid } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  BarChart3,
  BookMarked,
  BookOpen,
  ChevronRight,
  Clock,
  Star,
  Tag,
  Trophy,
  UserCheck,
} from 'lucide-react-native';
import { useAuth } from '../context/auth-context';
import {
  onBooksUpdate,
  onReadingSessionsUpdate,
  onUserLibrariesUpdate,
} from '../lib/dataService';
import type { Book, ReadingSession, UserLibrary } from '../lib/data';
import { useAppTheme } from '../constants/theme';
import {
  Badge,
  Card,
  EmptyState,
  IconTile,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
} from '../components/ui';

const MONTH_LABELS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

function formatMinutes(totalSeconds: number): string {
  const totalMinutes = Math.round((totalSeconds || 0) / 60);
  if (totalMinutes < 60) return `${totalMinutes} dk`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} sa ${mins} dk` : `${hours} sa`;
}

function toDate(raw: any): Date | null {
  if (!raw) return null;
  try {
    if (typeof raw === 'string') {
      const d = parseISO(raw);
      if (isValid(d)) return d;
      const d2 = new Date(raw);
      return isValid(d2) ? d2 : null;
    }
    if (typeof raw === 'object' && typeof raw.seconds === 'number') {
      return new Date(raw.seconds * 1000);
    }
  } catch {}
  return null;
}

export default function LibraryStatsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [pageSortOrder, setPageSortOrder] = useState<'desc' | 'asc'>('desc');
  const [showAllAuthors, setShowAllAuthors] = useState(false);
  const { familyId, familyMembers, loading: authLoading } = useAuth();
  const { theme, isDark, colors } = useAppTheme();

  const [books, setBooks] = useState<Book[]>([]);
  const [userLibraries, setUserLibraries] = useState<UserLibrary[]>([]);
  const [readingSessions, setReadingSessions] = useState<ReadingSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!familyId) {
      setLoading(false);
      return;
    }

    let unsubBooks: any = () => {};
    let unsubLibraries: any = () => {};
    let unsubSessions: any = () => {};

    try {
      unsubBooks = onBooksUpdate(setBooks, false, familyId);
      unsubLibraries = onUserLibrariesUpdate(familyId, setUserLibraries);
      unsubSessions = onReadingSessionsUpdate(familyId, setReadingSessions);
    } catch (e) {
      console.warn('Error loading library stats:', e);
    } finally {
      setLoading(false);
    }

    return () => {
      if (typeof unsubBooks === 'function') unsubBooks();
      if (typeof unsubLibraries === 'function') unsubLibraries();
      if (typeof unsubSessions === 'function') unsubSessions();
    };
  }, [familyId, authLoading]);

  const stats = useMemo(() => {
    const totalBooks = books.length;
    const totalPages = books.reduce((sum, b) => sum + (Number(b.pageCount) || 0), 0);
    const authors = Array.from(
      new Set(books.map((b) => (b.author || '').trim()).filter(Boolean))
    );
    const rated = books.filter((b) => Number(b.rating) > 0);
    const avgRating = rated.length
      ? (rated.reduce((s, b) => s + Number(b.rating || 0), 0) / rated.length).toFixed(1)
      : '—';

    const finishedByMember = new Map<string, number>();
    const libraryBookIds = new Set<string>();
    userLibraries.forEach((lib) => {
      (lib.books || []).forEach((entry) => {
        libraryBookIds.add(entry.bookId);
        if (entry.status === 'finished') {
          finishedByMember.set(lib.memberId, (finishedByMember.get(lib.memberId) || 0) + 1);
        }
      });
    });
    const finishedTotal = Array.from(finishedByMember.values()).reduce((a, b) => a + b, 0);

    const totalSessionSeconds = readingSessions.reduce(
      (sum, s) => sum + (Number(s.durationSeconds) || 0),
      0
    );
    const totalSessionPages = readingSessions.reduce(
      (sum, s) => sum + (Number(s.pagesRead) || 0),
      0
    );

    const now = new Date();
    const months = Array.from({ length: 5 }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (4 - idx), 1);
      return {
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: MONTH_LABELS[d.getMonth()],
        pages: 0,
        sessions: 0,
      };
    });

    readingSessions.forEach((s) => {
      const d = toDate(s.startTime);
      if (!d) return;
      const match = months.find((m) => m.key === `${d.getFullYear()}-${d.getMonth()}`);
      if (match) {
        match.pages += Number(s.pagesRead) || 0;
        match.sessions += 1;
      }
    });
    const maxPages = Math.max(1, ...months.map((m) => m.pages));

    const authorCounts = new Map<string, { count: number; pages: number }>();
    books.forEach((b) => {
      const author = (b.author || '').trim();
      if (!author) return;
      const prev = authorCounts.get(author) || { count: 0, pages: 0 };
      authorCounts.set(author, {
        count: prev.count + 1,
        pages: prev.pages + (Number(b.pageCount) || 0),
      });
    });
    const allAuthors = Array.from(authorCounts.entries())
      .map(([author, info]) => ({ author, ...info }))
      .sort((a, b) => b.count - a.count || a.author.localeCompare(b.author, 'tr'));
    const topAuthors = allAuthors.slice(0, 6);

    const tagCounts = new Map<string, number>();
    books.forEach((b) => {
      (b.tags || []).forEach((tag) => {
        const mainTag = String(tag || '').split('/')[0].trim();
        if (!mainTag) return;
        tagCounts.set(mainTag, (tagCounts.get(mainTag) || 0) + 1);
      });
    });
    const genreStats = Array.from(tagCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'tr'));
    const maxGenreCount = Math.max(1, ...genreStats.map((g) => g.count));

    const booksByPages = books
      .filter((b) => Number(b.pageCount) > 0)
      .map((b) => ({
        id: b.id,
        title: b.title || 'İsimsiz Kitap',
        author: (b.author || '').trim(),
        pageCount: Number(b.pageCount) || 0,
      }));

    const memberStats = familyMembers.map((member) => {
      const finished = finishedByMember.get(member.id) || 0;
      const sessions = readingSessions.filter((s) => s.memberId === member.id);
      const pages = sessions.reduce((sum, s) => sum + (Number(s.pagesRead) || 0), 0);
      const seconds = sessions.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0);
      return {
        memberId: member.id,
        name: member.name,
        color: member.color || '#6366f1',
        finished,
        pages,
        seconds,
      };
    });
    const maxMemberPages = Math.max(1, ...memberStats.map((m) => m.pages));
    const sortedMembers = [...memberStats].sort(
      (a, b) => b.finished - a.finished || b.pages - a.pages
    );

    return {
      totalBooks,
      totalPages,
      totalAuthors: authors.length,
      avgRating,
      finishedTotal,
      libraryBookCount: libraryBookIds.size,
      totalSessionSeconds,
      totalSessionPages,
      months: months.map((m) => ({
        ...m,
        heightPercent: m.pages > 0 ? Math.max(10, Math.round((m.pages / maxPages) * 100)) : 4,
      })),
      topAuthors,
      allAuthors,
      sortedMembers,
      maxMemberPages,
      genreStats,
      maxGenreCount,
      booksByPages,
    };
  }, [books, userLibraries, readingSessions, familyMembers]);

  const sortedBooksByPages = useMemo(
    () =>
      [...stats.booksByPages].sort((a, b) =>
        pageSortOrder === 'desc' ? b.pageCount - a.pageCount : a.pageCount - b.pageCount
      ),
    [stats.booksByPages, pageSortOrder]
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const statCards = [
    {
      label: 'Toplam Kitap',
      value: String(stats.totalBooks),
      sub: `${stats.totalAuthors} yazar`,
      icon: BookMarked,
      colors: ['#10b981', '#059669'] as [string, string],
    },
    {
      label: 'Okunan Kitap',
      value: String(stats.finishedTotal),
      sub: `${stats.libraryBookCount} kütüphanede`,
      icon: BookOpen,
      colors: ['#6366f1', '#4f46e5'] as [string, string],
    },
    {
      label: 'Toplam Sayfa',
      value: stats.totalPages.toLocaleString('tr-TR'),
      sub: `${stats.totalSessionPages.toLocaleString('tr-TR')} sayfa okundu`,
      icon: BarChart3,
      colors: ['#f59e0b', '#d97706'] as [string, string],
    },
    {
      label: 'Okuma Süresi',
      value: formatMinutes(stats.totalSessionSeconds),
      sub: `${readingSessions.length} oturum`,
      icon: Clock,
      colors: ['#0ea5e9', '#0284c7'] as [string, string],
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader
        title="Kütüphane İstatistikleri"
        subtitle="Aile okuma özeti, aylık sayfalar ve liderler"
        icon={<BarChart3 size={19} color="#fff" />}
        iconColors={['#10b981', '#0d9488']}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 18) + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#10b981', '#0d9488']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={{ position: 'absolute', right: -16, bottom: -20, opacity: 0.15 }}>
            <BookMarked size={116} color="#fff" />
          </View>
          <Text style={styles.heroLabel}>AİLE KÜTÜPHANESİ</Text>
          <Text style={styles.heroValue}>{stats.totalBooks} kitap • {stats.totalPages.toLocaleString('tr-TR')} sayfa</Text>
          <Text style={styles.heroSub}>
            Ortalama puan {stats.avgRating} • {stats.finishedTotal} kitap tamamlandı
          </Text>
        </LinearGradient>

        {stats.totalBooks === 0 && readingSessions.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={28} color="#10b981" />}
            accent="#10b981"
            title="Henüz istatistik yok"
            description="Kütüphaneye kitap ekledikçe ve okuma oturumları kaydettikçe özet burada oluşur."
          />
        ) : (
          <>
            <View style={styles.grid}>
              {statCards.map((card) => {
                const CardIcon = card.icon;
                return (
                  <Card key={card.label} style={styles.statCard}>
                    <IconTile colors={card.colors} size={38} radius={12}>
                      <CardIcon size={18} color="#fff" />
                    </IconTile>
                    <Text style={{ fontSize: 21, fontWeight: '900', color: theme.textPrimary, marginTop: 10, letterSpacing: -0.5 }}>
                      {card.value}
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.textSecondary, marginTop: 1 }}>
                      {card.label}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '500', color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
                      {card.sub}
                    </Text>
                  </Card>
                );
              })}
            </View>

            {/* Aylık okuma grafiği */}
            <SectionHeader
              title="Son 5 Ay Okuma"
              subtitle="Okuma oturumlarındaki sayfa sayısı"
              icon={<BarChart3 size={17} color="#0ea5e9" />}
              iconColors={['#0ea5e9', '#0284c7']}
              style={{ marginTop: 18 }}
            />
            <Card style={{ marginBottom: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 140, gap: 8 }}>
                {stats.months.map((m) => (
                  <View key={m.key} style={{ flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: m.pages > 0 ? colors.primary : theme.textMuted, marginBottom: 4 }}>
                      {m.pages}
                    </Text>
                    <View style={{ width: '100%', height: 100, justifyContent: 'flex-end' }}>
                      <View
                        style={{
                          height: `${m.heightPercent}%`,
                          minHeight: 4,
                          borderRadius: 10,
                          backgroundColor: m.pages > 0
                            ? isDark ? 'rgba(14,165,233,0.85)' : '#0ea5e9'
                            : theme.cardSubtle,
                        }}
                      />
                    </View>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted, marginTop: 6 }}>
                      {m.label}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>

            {/* Kitap türleri dağılımı */}
            <SectionHeader
              title="Kitap Türleri Dağılımı"
              subtitle="Kütüphanedeki kitapların türlere göre dağılımı"
              icon={<Tag size={17} color="#ec4899" />}
              iconColors={['#ec4899', '#db2777']}
            />
            {stats.genreStats.length === 0 ? (
              <EmptyState
                compact
                icon={<Tag size={24} color="#ec4899" />}
                accent="#ec4899"
                title="Tür bilgisi yok"
                description="Kitaplara tür/etiket eklendikçe dağılım burada oluşur."
              />
            ) : (
              <Card style={{ marginBottom: 18 }}>
                <View style={{ gap: 12 }}>
                  {stats.genreStats.slice(0, 10).map((genre, idx) => (
                    <View key={genre.name}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.textPrimary, flexShrink: 1 }} numberOfLines={1}>
                          {genre.name}
                        </Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textMuted, marginLeft: 8 }}>
                          {genre.count} kitap
                        </Text>
                      </View>
                      <ProgressBar
                        value={(genre.count / stats.maxGenreCount) * 100}
                        color={['#ec4899', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e'][idx % 6]}
                        height={6}
                      />
                    </View>
                  ))}
                </View>
              </Card>
            )}

            {/* Lider okuyucular */}
            <SectionHeader
              title="Okuma Liderleri"
              subtitle={`${stats.sortedMembers.length} aile üyesi`}
              icon={<Trophy size={17} color="#f59e0b" />}
              iconColors={['#f59e0b', '#d97706']}
            />
            {stats.sortedMembers.length === 0 ? (
              <EmptyState
                compact
                icon={<UserCheck size={24} color="#f59e0b" />}
                accent="#f59e0b"
                title="Aile üyesi bulunamadı"
                description="Aile üyeleri eklendiğinde okuma sıralaması burada görünür."
              />
            ) : (
              <View style={{ gap: 10, marginBottom: 18 }}>
                {stats.sortedMembers.map((member, idx) => (
                  <Card key={member.memberId}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: `${member.color}22`, alignItems: 'center', justifyContent: 'center', marginRight: 11 }}>
                        <Text style={{ fontSize: 16, fontWeight: '900', color: member.color }}>
                          {member.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.textPrimary, flexShrink: 1 }} numberOfLines={1}>
                            {member.name}
                          </Text>
                          {idx === 0 && member.finished > 0 ? <Star size={13} color="#f59e0b" fill="#f59e0b" /> : null}
                        </View>
                        <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                          {member.finished} kitap • {member.pages} sayfa • {formatMinutes(member.seconds)}
                        </Text>
                      </View>
                    </View>
                    <View style={{ marginTop: 10 }}>
                      <ProgressBar value={(member.pages / stats.maxMemberPages) * 100} color={member.color} height={6} />
                    </View>
                  </Card>
                ))}
              </View>
            )}

            {/* En çok okunan yazarlar */}
            <SectionHeader
              title="En Çok Okunan Yazarlar"
              subtitle={`${stats.allAuthors.length} yazar • kitap sayısına göre`}
              icon={<UserCheck size={17} color="#8b5cf6" />}
              iconColors={['#8b5cf6', '#6d28d9']}
              actionLabel={
                stats.allAuthors.length > 6
                  ? showAllAuthors
                    ? 'Daralt'
                    : `Tümü (${stats.allAuthors.length})`
                  : undefined
              }
              onAction={
                stats.allAuthors.length > 6 ? () => setShowAllAuthors((v) => !v) : undefined
              }
            />
            {stats.allAuthors.length === 0 ? (
              <EmptyState
                compact
                icon={<UserCheck size={24} color="#8b5cf6" />}
                accent="#8b5cf6"
                title="Yazar bilgisi yok"
                description="Kitap eklerken yazar bilgisi girildiğinde burada listelenir."
              />
            ) : (
              <View style={{ gap: 10 }}>
                {(showAllAuthors ? stats.allAuthors : stats.topAuthors).map((item, idx) => (
                  <TouchableOpacity
                    key={item.author}
                    activeOpacity={0.82}
                    onPress={() =>
                      router.push({
                        pathname: '/author-detail',
                        params: { authorName: item.author },
                      } as any)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${item.author} yazar profili`}
                  >
                    <Card padded={false}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 13 }}>
                        <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: isDark ? 'rgba(139,92,246,0.18)' : '#f5f3ff', alignItems: 'center', justifyContent: 'center', marginRight: 11 }}>
                          <Text style={{ fontSize: 14, fontWeight: '900', color: '#8b5cf6' }}>{idx + 1}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.textPrimary }} numberOfLines={1}>
                            {item.author}
                          </Text>
                          <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                            {item.count} kitap • {item.pages.toLocaleString('tr-TR')} sayfa
                          </Text>
                        </View>
                        <ChevronRight size={18} color={theme.textMuted} />
                      </View>
                    </Card>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Sayfa sayısı sıralaması */}
            <SectionHeader
              title="Sayfa Sayısı Sıralaması"
              subtitle="Kitapların sayfa sayısına göre sıralaması"
              icon={<BookOpen size={17} color="#0ea5e9" />}
              iconColors={['#0ea5e9', '#0284c7']}
              style={{ marginTop: 18 }}
            />
            {stats.booksByPages.length === 0 ? (
              <EmptyState
                compact
                icon={<BookOpen size={24} color="#0ea5e9" />}
                accent="#0ea5e9"
                title="Sayfa bilgisi yok"
                description="Kitaplara sayfa sayısı girildiğinde sıralama burada oluşur."
              />
            ) : (
              <>
                <View style={{ marginBottom: 12 }}>
                  <SegmentedControl
                    value={pageSortOrder}
                    onChange={setPageSortOrder}
                    options={[
                      {
                        key: 'desc',
                        label: 'Çoktan Aza',
                        icon: <ArrowDownWideNarrow size={14} color={pageSortOrder === 'desc' ? colors.primary : theme.textMuted} />,
                      },
                      {
                        key: 'asc',
                        label: 'Azdan Çoğa',
                        icon: <ArrowUpWideNarrow size={14} color={pageSortOrder === 'asc' ? colors.primary : theme.textMuted} />,
                      },
                    ]}
                  />
                </View>
                <View style={{ gap: 10 }}>
                  {sortedBooksByPages.map((book, idx) => (
                    <Card key={book.id} padded={false}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 13 }}>
                        <View
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 11,
                            backgroundColor: isDark ? 'rgba(14,165,233,0.18)' : '#f0f9ff',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 11,
                          }}
                        >
                          <Text style={{ fontSize: 14, fontWeight: '900', color: '#0ea5e9' }}>{idx + 1}</Text>
                        </View>
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.textPrimary }} numberOfLines={1}>
                            {book.title}
                          </Text>
                          <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
                            {book.author || 'Yazar bilgisi yok'}
                          </Text>
                        </View>
                        <Badge label={`${book.pageCount.toLocaleString('tr-TR')} sayfa`} color="#0ea5e9" />
                      </View>
                    </Card>
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#0d9488',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  heroLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.75)',
    letterSpacing: 0.9,
  },
  heroValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: -0.4,
    marginTop: 5,
  },
  heroSub: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.82)',
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.3%',
  },
});
