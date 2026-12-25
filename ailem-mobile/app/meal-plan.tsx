import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { format, addDays, startOfWeek, addWeeks, subWeeks, subDays, isSameDay } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  BarChart3,
  CalendarDays,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Edit3,
  ExternalLink,
  Flame,
  ImagePlus,
  Link2,
  Maximize2,
  Plus,
  Search,
  Soup,
  Sparkles,
  Star,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react-native';

import { useAppTheme } from '../constants/theme';
import {
  onMealPlanUpdate,
  onRecipesUpdate,
  onCalorieLogsUpdate,
  addRecipe,
  updateRecipe,
  deleteRecipe,
  updateMealPlan,
} from '../lib/dataService';
import { MealPlan, Recipe, CalorieLog } from '../lib/data';
import {
  AppButton,
  Badge,
  Card,
  Chip,
  EmptyState,
  HeaderAction,
  IconTile,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  TextField,
} from '../components/ui';

const MEAL_TYPES = ['Kahvaltı', 'Akşam Yemeği'];
const CATEGORIES = ['Kahvaltı', 'Akşam Yemeği', 'Atıştırmalık', 'Tatlı', 'Diğer'];
const WEEK_DAYS = 7;

const CATEGORY_COLORS: Record<string, string> = {
  Kahvaltı: '#f97316',
  'Akşam Yemeği': '#6366f1',
  Atıştırmalık: '#14b8a6',
  Tatlı: '#ec4899',
  Diğer: '#64748b',
};

const categoryColor = (category?: string) => CATEGORY_COLORS[category || 'Diğer'] || CATEGORY_COLORS['Diğer'];

const mealAccent = (meal: string) =>
  meal === 'Kahvaltı'
    ? { color: '#f97316', soft: 'rgba(249,115,22,0.12)', border: 'rgba(249,115,22,0.28)' }
    : { color: '#6366f1', soft: 'rgba(99,102,241,0.12)', border: 'rgba(99,102,241,0.28)' };

const filterRecipes = (list: Recipe[], query: string, filter: string) => {
  const q = query.trim().toLowerCase();
  return list.filter((r) => {
    const matchesQuery = !q || r.title.toLowerCase().includes(q);
    const matchesFilter = filter === 'Hepsi' || (r.category || 'Diğer') === filter;
    return matchesQuery && matchesFilter;
  });
};

export default function MealPlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const { theme, isDark, colors } = useAppTheme();

  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const onRefresh = () => {
    setRefreshing(true);
    setRefreshNonce((n) => n + 1);
  };

  const [mealPlan, setMealPlan] = useState<MealPlan>({});
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [calorieLogs, setCalorieLogs] = useState<CalorieLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'plan' | 'recipes' | 'stats'>('plan');
  const [currentWeekBase, setCurrentWeekBase] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(new Date());

  // Tarif seçici
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [selectorMealType, setSelectorMealType] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [recipeFilter, setRecipeFilter] = useState('Hepsi');
  const [selectorFilter, setSelectorFilter] = useState('Hepsi');
  const [viewingRecipe, setViewingRecipe] = useState<Recipe | null>(null);
  const [mealStatsPeriod, setMealStatsPeriod] = useState<'monthly' | 'yearly' | 'all'>('monthly');

  // Tarif formu
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [recipeTitle, setRecipeTitle] = useState('');
  const [recipeCategory, setRecipeCategory] = useState('Akşam Yemeği');
  const [recipeRating, setRecipeRating] = useState(4);
  const [recipeInstructions, setRecipeInstructions] = useState('');
  const [recipeSourceUrl, setRecipeSourceUrl] = useState('');
  const [recipeImageUrls, setRecipeImageUrls] = useState<string[]>([]);
  const [instructionsModalOpen, setInstructionsModalOpen] = useState(false);
  const [instructionsTab, setInstructionsTab] = useState<'notes' | 'images'>('notes');
  const [savingRecipe, setSavingRecipe] = useState(false);

  useEffect(() => {
    const unsub1 = onMealPlanUpdate((data) => {
      setMealPlan(data);
      setLoading(false);
      setRefreshing(false);
    });
    const unsub2 = onRecipesUpdate((data) => {
      setRecipes(data);
      setRefreshing(false);
    });
    const unsub3 = onCalorieLogsUpdate((data) => {
      setCalorieLogs(data);
      setRefreshing(false);
    });
    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  }, [refreshNonce]);

  const weekStart = useMemo(
    () => startOfWeek(currentWeekBase, { weekStartsOn: 1 }),
    [currentWeekBase]
  );
  const weekDays = useMemo(
    () => Array.from({ length: WEEK_DAYS }).map((_, i) => addDays(weekStart, i)),
    [weekStart]
  );
  const dayKey = format(selectedDay, 'yyyy-MM-dd');
  const todaysMeals = mealPlan[dayKey] || {};

  const allTimeRecipeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.values(mealPlan).forEach((meals) => {
      if (!meals) return;
      MEAL_TYPES.forEach((mt) => {
        const r = meals[mt];
        if (r?.id) counts[r.id] = (counts[r.id] || 0) + 1;
      });
    });
    return counts;
  }, [mealPlan]);

  const plannedDayCount = useMemo(
    () => Object.values(mealPlan).filter((meals) => meals && MEAL_TYPES.some((mt) => Boolean(meals[mt]))).length,
    [mealPlan]
  );

  const filteredRecipes = useMemo(
    () => filterRecipes(recipes, searchQuery, recipeFilter),
    [recipes, searchQuery, recipeFilter]
  );

  const selectorRecipes = useMemo(
    () => filterRecipes(recipes, searchQuery, selectorFilter),
    [recipes, searchQuery, selectorFilter]
  );

  const mealStats = useMemo(() => {
    const recipeCounts: Record<string, { recipe: Recipe; count: number }> = {};
    const categoryCounts: Record<string, number> = {};
    let totalMeals = 0;

    let periodKeys: string[] = [];
    if (mealStatsPeriod === 'all') {
      periodKeys = Object.keys(mealPlan);
    } else {
      const dayCount = mealStatsPeriod === 'yearly' ? 365 : 30;
      const now = new Date();
      periodKeys = Array.from({ length: dayCount }).map((_, i) =>
        format(subDays(now, dayCount - 1 - i), 'yyyy-MM-dd')
      );
    }

    periodKeys.forEach((key) => {
      const meals = mealPlan[key];
      if (!meals) return;
      Object.entries(meals).forEach(([mealKey, mealItem]) => {
        if (mealKey === 'id' || mealKey === 'familyId' || !mealItem) return;
        const raw: any = mealItem;
        let recipe: Recipe | undefined;
        if (typeof raw === 'string') {
          recipe = recipes.find((r) => r.id === raw || r.title === raw);
          if (!recipe) recipe = { id: raw, familyId: '', title: raw, category: 'Diğer', rating: 0 };
        } else {
          recipe = raw as Recipe;
        }
        if (!recipe) return;
        totalMeals++;
        const id = recipe.id || recipe.title;
        if (!recipeCounts[id]) recipeCounts[id] = { recipe, count: 0 };
        recipeCounts[id].count++;
        const cat = recipe.category || 'Diğer';
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      });
    });

    return {
      totalMeals,
      distinctRecipes: Object.keys(recipeCounts).length,
      topRecipes: Object.values(recipeCounts).sort((a, b) => b.count - a.count),
      topCategories: Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]),
    };
  }, [mealPlan, recipes, mealStatsPeriod]);

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') window.alert(message ? `${title}: ${message}` : title);
    else Alert.alert(title, message);
  };

  const confirmAction = (title: string, message: string, onConfirm: () => void) => {
    if (Platform.OS === 'web') {
      if (window.confirm(message)) onConfirm();
    } else {
      Alert.alert(title, message, [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Onayla', style: 'destructive', onPress: onConfirm },
      ]);
    }
  };

  const closeSelector = () => {
    setSelectorOpen(false);
    setSelectorMealType(null);
    setSearchQuery('');
    setSelectorFilter('Hepsi');
  };

  const changeWeek = (dir: -1 | 1) => {
    const nextBase = dir === 1 ? addWeeks(currentWeekBase, 1) : subWeeks(currentWeekBase, 1);
    const nextWeekStart = startOfWeek(nextBase, { weekStartsOn: 1 });
    const currentWeekStart = startOfWeek(currentWeekBase, { weekStartsOn: 1 });
    const inCurrentWeek =
      selectedDay.getTime() >= currentWeekStart.getTime() &&
      selectedDay.getTime() < addDays(currentWeekStart, 7).getTime();
    const weekdayIndex = inCurrentWeek ? (selectedDay.getDay() + 6) % 7 : 0;
    setCurrentWeekBase(nextBase);
    setSelectedDay(addDays(nextWeekStart, weekdayIndex));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentWeekBase(today);
    setSelectedDay(today);
  };

  const handleAssignRecipe = (recipe: Recipe) => {
    if (!selectorMealType) return;
    updateMealPlan(dayKey, { ...todaysMeals, [selectorMealType]: recipe });
    closeSelector();
  };

  const handleRemoveMeal = (
    mealType: string,
    dKeyOverride?: string,
    mealsOverride?: MealPlan[string]
  ) => {
    const dKey = dKeyOverride || dayKey;
    const meals = mealsOverride || todaysMeals;
    confirmAction('Öğünü Kaldır', `${mealType} öğününü kaldırmak istediğinize emin misiniz?`, () => {
      updateMealPlan(dKey, { ...meals, [mealType]: null }).catch(() => {
        notify('Hata', 'Öğün kaldırılamadı.');
      });
    });
  };

  const openAddRecipe = (keepSelectedMeal: boolean = false) => {
    if (!keepSelectedMeal) setSelectorMealType(null);
    setEditingRecipe(null);
    setRecipeTitle('');
    setRecipeCategory('Akşam Yemeği');
    setRecipeRating(4);
    setRecipeInstructions('');
    setRecipeSourceUrl('');
    setRecipeImageUrls([]);
    setFormOpen(true);
  };

  const openEditRecipe = (recipe: Recipe) => {
    setSelectorMealType(null);
    setEditingRecipe(recipe);
    setRecipeTitle(recipe.title);
    setRecipeCategory(recipe.category);
    setRecipeRating(recipe.rating || 4);
    setRecipeInstructions(recipe.instructions || '');
    setRecipeSourceUrl(recipe.sourceUrl || '');
    setRecipeImageUrls(recipe.imageUrls || []);
    setFormOpen(true);
  };

  const closeRecipeForm = () => {
    setFormOpen(false);
    setSelectorMealType(null);
    setSavingRecipe(false);
  };

  const pickRecipeImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.5,
        base64: true,
      });
      if (!result.canceled && result.assets && result.assets[0].base64) {
        const base64Url = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setRecipeImageUrls((prev) => [...prev, base64Url]);
      }
    } catch (e) {
      console.log('Image picker error:', e);
    }
  };

  const handleQuickCreateFromSearch = async () => {
    const title = searchQuery.trim();
    if (!title || !selectorMealType) return;
    const mealType = selectorMealType;
    try {
      const newId = await addRecipe({
        title,
        category: mealType || 'Akşam Yemeği',
        rating: 4,
        instructions: '',
        sourceUrl: '',
        imageUrls: [],
      });
      handleAssignRecipe({
        id: String(newId || ''),
        familyId: '',
        title,
        category: mealType || 'Akşam Yemeği',
        rating: 4,
        instructions: '',
        sourceUrl: '',
        imageUrls: [],
      });
    } catch (e) {
      notify('Hata', 'Tarif eklenemedi.');
    }
  };

  const handleSaveRecipe = async () => {
    if (!recipeTitle.trim()) {
      notify('Hata', 'Tarif adı gerekli');
      return;
    }
    try {
      setSavingRecipe(true);
      const data = {
        title: recipeTitle.trim(),
        category: recipeCategory,
        rating: recipeRating,
        instructions: recipeInstructions,
        sourceUrl: recipeSourceUrl.trim(),
        imageUrls: recipeImageUrls,
      };
      if (editingRecipe) {
        await updateRecipe(editingRecipe.id, data);
      } else {
        const newId = await addRecipe(data);
        if (selectorMealType) {
          await updateMealPlan(dayKey, {
            ...todaysMeals,
            [selectorMealType]: { ...data, id: String(newId || ''), familyId: '' } as Recipe,
          });
        }
      }
      setSelectorMealType(null);
      setFormOpen(false);
    } catch (e) {
      notify('Hata', 'Kaydedilemedi');
    } finally {
      setSavingRecipe(false);
    }
  };

  const handleDeleteRecipe = (id: string) => {
    confirmAction('Tarifi Sil', 'Bu tarifi silmek istiyor musunuz?', () => {
      deleteRecipe(id)
        .then(() => {
          setViewingRecipe((prev) => (prev && prev.id === id ? null : prev));
        })
        .catch(() => notify('Hata', 'Tarif silinemedi.'));
    });
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Stack.Screen options={{ headerShown: false }} />
        <LinearGradient
          colors={['#f97316', '#ea580c']}
          style={{ width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}
        >
          <ActivityIndicator color="#ffffff" />
        </LinearGradient>
        <Text style={{ color: theme.textMuted, fontWeight: '800', fontSize: 13, marginTop: 14 }}>
          Yemek planı yükleniyor...
        </Text>
      </View>
    );
  }

  const fieldLabelStyle = {
    fontSize: 11,
    fontWeight: '800' as const,
    letterSpacing: 0.8,
    color: theme.textMuted,
    textTransform: 'uppercase' as const,
  };

  const openSelectorForMeal = (mealType: string) => {
    setSelectorMealType(mealType);
    setSearchQuery('');
    setSelectorFilter('Hepsi');
    setSelectorOpen(true);
  };

  const plannedMealsToday = MEAL_TYPES.filter((mt) => Boolean(todaysMeals[mt])).length;
  const selectedDayIsToday = isSameDay(selectedDay, new Date());
  const currentWeekStartDate = startOfWeek(new Date(), { weekStartsOn: 1 });
  const isCurrentWeek = isSameDay(weekStart, currentWeekStartDate);

  /* ─── PLAN ─────────────────────────────────────────────────────────────── */
  const renderPlan = () => (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 4,
        paddingBottom: Math.max(insets.bottom, 20) + 40,
        gap: 12,
      }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#f97316"
          colors={['#f97316']}
        />
      }
    >
      {/* Hafta şeridi */}
      <LinearGradient
        colors={isDark ? ['#24170d', '#141019'] : ['#fff7ed', '#ffffff']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 24,
          padding: 14,
          borderWidth: 1,
          borderColor: isDark ? 'rgba(249,115,22,0.22)' : 'rgba(249,115,22,0.18)',
          overflow: 'hidden',
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -46,
            right: -34,
            width: 130,
            height: 130,
            borderRadius: 65,
            backgroundColor: isDark ? 'rgba(249,115,22,0.1)' : 'rgba(249,115,22,0.09)',
          }}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
            <LinearGradient
              colors={['#f97316', '#ea580c']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }}
            >
              <CalendarDays size={19} color="#ffffff" />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '900', letterSpacing: -0.3, color: theme.textPrimary }}>
                {format(weekStart, 'MMMM yyyy', { locale: tr })}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted, marginTop: 1 }}>
                Haftalık aile menüsü
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {!isCurrentWeek && (
              <TouchableOpacity
                onPress={goToToday}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Bugüne dön"
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 10,
                  backgroundColor: isDark ? 'rgba(249,115,22,0.2)' : '#ffedd5',
                }}
              >
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#ea580c' }}>Bugün</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => changeWeek(-1)}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel="Önceki hafta"
              style={{
                width: 32,
                height: 32,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                borderWidth: 1,
                borderColor: theme.cardBorder,
              }}
            >
              <ChevronLeft size={18} color={theme.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => changeWeek(1)}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel="Sonraki hafta"
              style={{
                width: 32,
                height: 32,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                borderWidth: 1,
                borderColor: theme.cardBorder,
              }}
            >
              <ChevronRight size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 5 }}>
          {weekDays.map((day) => {
            const dKey = format(day, 'yyyy-MM-dd');
            const dayMeals = mealPlan[dKey] || {};
            const isSelected = isSameDay(day, selectedDay);
            const isToday = isSameDay(day, new Date());
            return (
              <TouchableOpacity
                key={dKey}
                onPress={() => setSelectedDay(day)}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={format(day, 'd MMMM EEEE', { locale: tr })}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  paddingVertical: 8,
                  borderRadius: 14,
                  backgroundColor: isSelected ? 'transparent' : isDark ? 'rgba(255,255,255,0.05)' : '#ffffff',
                  borderWidth: 1,
                  borderColor: isSelected
                    ? 'transparent'
                    : isToday
                    ? 'rgba(249,115,22,0.45)'
                    : theme.cardBorder,
                  overflow: 'hidden',
                }}
              >
                {isSelected && (
                  <LinearGradient
                    colors={['#f97316', '#ea580c']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                )}
                <Text
                  style={{
                    fontSize: 9.5,
                    fontWeight: '800',
                    textTransform: 'uppercase',
                    letterSpacing: 0.3,
                    color: isSelected ? 'rgba(255,255,255,0.88)' : isToday ? '#ea580c' : theme.textMuted,
                  }}
                >
                  {format(day, 'EEE', { locale: tr })}
                </Text>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: '900',
                    marginTop: 1,
                    color: isSelected ? '#ffffff' : isToday ? '#ea580c' : theme.textPrimary,
                  }}
                >
                  {format(day, 'dd')}
                </Text>
                <View style={{ flexDirection: 'row', gap: 3, height: 5, alignItems: 'center', marginTop: 5 }}>
                  {MEAL_TYPES.map((mt) => (
                    <View
                      key={mt}
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 2.5,
                        backgroundColor: dayMeals[mt]
                          ? isSelected
                            ? '#ffffff'
                            : mt === 'Kahvaltı'
                            ? '#f97316'
                            : '#6366f1'
                          : isSelected
                          ? 'rgba(255,255,255,0.32)'
                          : isDark
                          ? 'rgba(255,255,255,0.13)'
                          : 'rgba(15,23,42,0.12)',
                      }}
                    />
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </LinearGradient>

      {/* Seçili gün başlığı */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 2,
          marginTop: 2,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{ fontSize: 15, fontWeight: '900', letterSpacing: -0.2, color: theme.textPrimary }}
          >
            {format(selectedDay, 'd MMMM, EEEE', { locale: tr })}
          </Text>
          {selectedDayIsToday && (
            <Badge label="BUGÜN" color="#f97316" bg={isDark ? 'rgba(249,115,22,0.2)' : '#ffedd5'} />
          )}
        </View>
        <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.textMuted }}>
          {plannedMealsToday} / {MEAL_TYPES.length} öğün
        </Text>
      </View>

      {/* Öğün kartları */}
      {MEAL_TYPES.map((mealType) => {
        const mealData = todaysMeals[mealType] as Recipe | null | undefined;
        const accent = mealAccent(mealType);
        const MealIcon = mealType === 'Kahvaltı' ? Coffee : UtensilsCrossed;
        const mealGradient: [string, string] =
          mealType === 'Kahvaltı' ? ['#fb923c', '#ea580c'] : ['#6366f1', '#7c3aed'];

        if (mealData) {
          const categoryTint = categoryColor(mealData.category);
          return (
            <View
              key={mealType}
              style={{
                borderRadius: 24,
                backgroundColor: theme.card,
                borderWidth: 1,
                borderColor: theme.cardBorder,
                overflow: 'hidden',
                shadowColor: '#0f172a',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: isDark ? 0.3 : 0.07,
                shadowRadius: 14,
                elevation: 3,
              }}
            >
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setViewingRecipe(mealData)}
                accessibilityRole="button"
                accessibilityLabel={`${mealData.title} tarifini görüntüle`}
              >
                {mealData.imageUrls?.[0] ? (
                  <Image
                    source={{ uri: mealData.imageUrls[0] }}
                    style={{ width: '100%', height: 148, backgroundColor: theme.cardSubtle }}
                    resizeMode="cover"
                  />
                ) : null}
                <View style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 999,
                        backgroundColor: accent.soft,
                        borderWidth: 1,
                        borderColor: accent.border,
                      }}
                    >
                      <MealIcon size={12} color={accent.color} />
                      <Text style={{ fontSize: 9.5, fontWeight: '900', letterSpacing: 0.7, color: accent.color }}>
                        {mealType.toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }} />
                    {(mealData.rating || 0) > 0 && (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 2,
                          paddingHorizontal: 7,
                          paddingVertical: 3,
                          borderRadius: 999,
                          backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#fef3c7',
                        }}
                      >
                        <Star size={11} color="#d97706" fill="#f59e0b" />
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#b45309' }}>
                          {mealData.rating}
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text
                    numberOfLines={2}
                    style={{ fontSize: 19, fontWeight: '900', letterSpacing: -0.4, color: theme.textPrimary, lineHeight: 23 }}
                  >
                    {mealData.title}
                  </Text>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 9 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 8,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle,
                      }}
                    >
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: categoryTint }} />
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textSecondary }}>
                        {mealData.category || 'Diğer'}
                      </Text>
                    </View>
                    {mealData.instructions?.trim() ? (
                      <Text
                        numberOfLines={1}
                        style={{ flex: 1, fontSize: 10.5, fontWeight: '600', color: theme.textMuted }}
                      >
                        {mealData.instructions.replace(/\s+/g, ' ').trim()}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 13 }}>
                <TouchableOpacity
                  onPress={() => openSelectorForMeal(mealType)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${mealType} öğününü değiştir`}
                  style={{
                    flex: 1,
                    height: 38,
                    borderRadius: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: accent.soft,
                    borderWidth: 1,
                    borderColor: accent.border,
                  }}
                >
                  <Edit3 size={14} color={accent.color} />
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: accent.color }}>Değiştir</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleRemoveMeal(mealType)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${mealType} öğününü kaldır`}
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#fff1f2',
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(239,68,68,0.24)' : '#fecdd3',
                  }}
                >
                  <Trash2 size={15} color="#e11d48" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setViewingRecipe(mealData)}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={`${mealData.title} tarifini aç`}
                  style={{ flex: 1, height: 38, borderRadius: 12, overflow: 'hidden' }}
                >
                  <LinearGradient
                    colors={mealGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                  >
                    <ChefHat size={14} color="#ffffff" />
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#ffffff' }}>Tarifi Gör</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          );
        }

        return (
          <TouchableOpacity
            key={mealType}
            activeOpacity={0.8}
            onPress={() => openSelectorForMeal(mealType)}
            accessibilityRole="button"
            accessibilityLabel={`${mealType} için tarif seç`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderRadius: 22,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: isDark ? `${accent.color}59` : `${accent.color}66`,
              backgroundColor: isDark ? `${accent.color}0f` : `${accent.color}08`,
              padding: 14,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 15,
                backgroundColor: accent.soft,
                borderWidth: 1,
                borderColor: accent.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MealIcon size={20} color={accent.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 10, fontWeight: '900', letterSpacing: 0.9, color: accent.color }}>
                {mealType.toUpperCase()}
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: theme.textPrimary, marginTop: 2 }}>
                Menü seçilmedi
              </Text>
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 1 }}>
                Tarif seçmek için dokun
              </Text>
            </View>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 13,
                backgroundColor: accent.soft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={18} color={accent.color} strokeWidth={2.6} />
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  /* ─── TARİFLER ─────────────────────────────────────────────────────────── */
  const renderRecipes = () => (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 4, gap: 9 }}>
        <TextField
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Tariflerde ara..."
          icon={<Search size={16} color={theme.textMuted} />}
          autoCorrect={false}
          right={
            searchQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Aramayı temizle"
              >
                <X size={16} color={theme.textMuted} />
              </TouchableOpacity>
            ) : null
          }
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingRight: 4, paddingVertical: 1 }}>
          {['Hepsi', ...CATEGORIES].map((cat) => {
            const count = cat === 'Hepsi' ? recipes.length : recipes.filter((r) => (r.category || 'Diğer') === cat).length;
            return (
              <Chip
                key={cat}
                label={`${cat} (${count})`}
                active={recipeFilter === cat}
                onPress={() => setRecipeFilter(cat)}
                color={cat === 'Hepsi' ? '#f97316' : categoryColor(cat)}
              />
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: Math.max(insets.bottom, 20) + 40,
          gap: 10,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#f97316"
            colors={['#f97316']}
          />
        }
      >
        {recipes.length === 0 ? (
          <EmptyState
            icon={<Soup size={27} color="#f97316" />}
            accent="#f97316"
            title="Henüz tarif yok"
            description="İlk tarifinizi ekleyerek haftalık aile menünüzü planlamaya başlayın."
            action={
              <AppButton
                title="İlk Tarifini Ekle"
                icon={<Plus size={18} color="#ffffff" strokeWidth={2.6} />}
                onPress={() => openAddRecipe()}
              />
            }
          />
        ) : filteredRecipes.length === 0 ? (
          <EmptyState
            compact
            icon={<Search size={24} color="#f97316" />}
            accent="#f97316"
            title="Tarif bulunamadı"
            description="Arama veya kategori filtresine uyan bir tarif yok."
            action={
              <AppButton
                title="Filtreleri Temizle"
                variant="soft"
                size="sm"
                onPress={() => {
                  setSearchQuery('');
                  setRecipeFilter('Hepsi');
                }}
              />
            }
          />
        ) : (
          <>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 2,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '900', letterSpacing: 0.8, color: theme.textMuted }}>
                TARİFLERİM ({filteredRecipes.length})
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted }}>
                Görüntülemek için dokun
              </Text>
            </View>

            {filteredRecipes.map((recipe) => {
              const tint = categoryColor(recipe.category);
              const planCount = allTimeRecipeCounts[recipe.id] || 0;
              return (
                <Card key={recipe.id} padded={false} radius={20}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 11, paddingRight: 10, paddingVertical: 10 }}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setViewingRecipe(recipe)}
                      accessibilityRole="button"
                      accessibilityLabel={`${recipe.title} tarifini görüntüle`}
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, minWidth: 0 }}
                    >
                      {recipe.imageUrls?.[0] ? (
                        <Image
                          source={{ uri: recipe.imageUrls[0] }}
                          style={{ width: 54, height: 54, borderRadius: 15, backgroundColor: theme.cardSubtle }}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={{
                            width: 54,
                            height: 54,
                            borderRadius: 15,
                            backgroundColor: isDark ? `${tint}24` : `${tint}14`,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <ChefHat size={22} color={tint} />
                        </View>
                      )}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '800', letterSpacing: -0.2, color: theme.textPrimary }}>
                          {recipe.title}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5, flexWrap: 'wrap' }}>
                          <View
                            style={{
                              paddingHorizontal: 7,
                              paddingVertical: 2.5,
                              borderRadius: 8,
                              backgroundColor: isDark ? `${tint}24` : `${tint}14`,
                            }}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '800', color: tint }}>
                              {recipe.category || 'Diğer'}
                            </Text>
                          </View>
                          {(recipe.rating || 0) > 0 && (
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 2,
                                paddingHorizontal: 6,
                                paddingVertical: 2.5,
                                borderRadius: 8,
                                backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#fef3c7',
                              }}
                            >
                              <Star size={10} color="#d97706" fill="#f59e0b" />
                              <Text style={{ fontSize: 10, fontWeight: '800', color: '#b45309' }}>{recipe.rating}</Text>
                            </View>
                          )}
                          {planCount > 0 && (
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 2,
                                paddingHorizontal: 6,
                                paddingVertical: 2.5,
                                borderRadius: 8,
                                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle,
                              }}
                            >
                              <Flame size={10} color="#ea580c" />
                              <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textSecondary }}>{planCount}</Text>
                            </View>
                          )}
                          {recipe.sourceUrl ? <ExternalLink size={12} color={theme.textMuted} /> : null}
                        </View>
                      </View>
                    </TouchableOpacity>

                    <View style={{ flexDirection: 'row', gap: 6, marginLeft: 6 }}>
                      <TouchableOpacity
                        onPress={() => openEditRecipe(recipe)}
                        accessibilityRole="button"
                        accessibilityLabel={`${recipe.title} düzenle`}
                        hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                        style={{ ...styles.iconBtn, backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle }}
                      >
                        <Edit3 size={15} color={theme.textSecondary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteRecipe(recipe.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`${recipe.title} sil`}
                        hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                        style={{
                          ...styles.iconBtn,
                          backgroundColor: isDark ? 'rgba(244,63,94,0.14)' : '#fff1f2',
                          borderWidth: 1,
                          borderColor: isDark ? 'rgba(244,63,94,0.28)' : '#fecdd3',
                        }}
                      >
                        <Trash2 size={15} color="#f43f5e" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );

  /* ─── İSTATİSTİK ──────────────────────────────────────────────────────── */
  const renderStats = () => {
    const todayKey = format(new Date(), 'yyyy-MM-dd');
    const todayLog = calorieLogs.find((log) => log.id === todayKey);
    const netCalories = todayLog ? (todayLog.caloriesTaken || 0) - (todayLog.caloriesBurned || 0) : 0;
    const { totalMeals, distinctRecipes, topRecipes: topMealRecipes, topCategories } = mealStats;
    const periodLabel =
      mealStatsPeriod === 'monthly' ? 'Son 30 gün' : mealStatsPeriod === 'yearly' ? 'Son 1 yıl' : 'Tüm zamanlar';

    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 4,
          paddingBottom: Math.max(insets.bottom, 20) + 40,
          gap: 12,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#f97316"
            colors={['#f97316']}
          />
        }
      >
        <LinearGradient
          colors={['#f97316', '#ea580c']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 24, padding: 16, overflow: 'hidden' }}
        >
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -44,
              right: -30,
              width: 140,
              height: 140,
              borderRadius: 70,
              backgroundColor: 'rgba(255,255,255,0.1)',
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              bottom: -46,
              left: -26,
              width: 112,
              height: 112,
              borderRadius: 56,
              backgroundColor: 'rgba(255,255,255,0.07)',
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.16)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.2)',
              }}
            >
              <Sparkles size={12} color="#FDE68A" />
              <Text style={{ color: '#ffffff', fontSize: 9.5, fontWeight: '900', letterSpacing: 0.8 }}>
                YEMEK İSTATİSTİKLERİ
              </Text>
            </View>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '700' }}>{periodLabel}</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 9, marginTop: 13 }}>
            <View
              style={{
                flex: 1,
                borderRadius: 16,
                paddingVertical: 11,
                alignItems: 'center',
                backgroundColor: 'rgba(255,255,255,0.14)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.16)',
              }}
            >
              <Text style={{ color: '#ffffff', fontSize: 25, fontWeight: '900', lineHeight: 28 }}>{totalMeals}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 9.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>
                Planlanan Öğün
              </Text>
            </View>
            <View
              style={{
                flex: 1,
                borderRadius: 16,
                paddingVertical: 11,
                alignItems: 'center',
                backgroundColor: 'rgba(255,255,255,0.14)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.16)',
              }}
            >
              <Text style={{ color: '#ffffff', fontSize: 25, fontWeight: '900', lineHeight: 28 }}>{distinctRecipes}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 9.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>
                Farklı Tarif
              </Text>
            </View>
          </View>
        </LinearGradient>

        <SegmentedControl
          options={[
            { key: 'monthly' as const, label: 'Aylık' },
            { key: 'yearly' as const, label: 'Yıllık' },
            { key: 'all' as const, label: 'Tümü' },
          ]}
          value={mealStatsPeriod}
          onChange={(v) => setMealStatsPeriod(v)}
          accent="#ea580c"
        />

        <Card padded={false} radius={22}>
          <View style={{ padding: 15 }}>
            <SectionHeader
              title="Kategori Dağılımı"
              subtitle={`${periodLabel} planlanan öğünler`}
              icon={<BarChart3 size={16} color="#f97316" />}
              iconColors={['#f97316', '#ea580c']}
              style={{ marginBottom: 12 }}
            />
            {topCategories.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 18, gap: 6 }}>
                <UtensilsCrossed size={26} color={theme.textMuted} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted }}>
                  Bu dönem için planlanan öğün yok
                </Text>
              </View>
            ) : (
              topCategories.map(([category, count], idx) => {
                const pct = totalMeals > 0 ? Math.round((count / totalMeals) * 100) : 0;
                const color = categoryColor(category);
                return (
                  <View key={category} style={{ marginBottom: idx === topCategories.length - 1 ? 0 : 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5, gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.textPrimary }}>{category}</Text>
                      </View>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                        {count} öğün · %{pct}
                      </Text>
                    </View>
                    <ProgressBar value={pct} color={color} height={6} />
                  </View>
                );
              })
            )}
          </View>
        </Card>

        <Card padded={false} radius={22}>
          <View style={{ padding: 15 }}>
            <SectionHeader
              title="En Çok Tercih Edilenler"
              subtitle={`${periodLabel} en sık planlanan tarifler`}
              icon={<Star size={16} color="#f59e0b" />}
              iconColors={['#f59e0b', '#d97706']}
              style={{ marginBottom: 8 }}
            />
            {topMealRecipes.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 18, gap: 6 }}>
                <ChefHat size={26} color={theme.textMuted} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted }}>
                  Henüz yeterli veri yok
                </Text>
              </View>
            ) : (
              topMealRecipes.slice(0, 10).map(({ recipe, count }, i, arr) => {
                const itemTint = categoryColor(recipe.category);
                return (
                  <TouchableOpacity
                    key={recipe.id || `${recipe.title}-${i}`}
                    activeOpacity={0.75}
                    onPress={() => setViewingRecipe(recipe)}
                    accessibilityRole="button"
                    accessibilityLabel={`${recipe.title} tarifini görüntüle`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingVertical: 8,
                      borderBottomWidth: i === arr.length - 1 ? 0 : 1,
                      borderBottomColor: theme.cardBorder,
                    }}
                  >
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor:
                          i === 0
                            ? isDark
                              ? 'rgba(245,158,11,0.2)'
                              : '#fef3c7'
                            : theme.cardSubtle,
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '900', color: i === 0 ? '#d97706' : theme.textMuted }}>
                        {i + 1}
                      </Text>
                    </View>
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 11,
                        overflow: 'hidden',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isDark ? `${itemTint}24` : `${itemTint}14`,
                      }}
                    >
                      {recipe.imageUrls?.[0] ? (
                        <Image
                          source={{ uri: recipe.imageUrls[0] }}
                          style={{ width: 34, height: 34 }}
                          resizeMode="cover"
                        />
                      ) : (
                        <ChefHat size={16} color={itemTint} />
                      )}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '800', color: theme.textPrimary }}>
                        {recipe.title}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted }}>
                        {recipe.category || 'Diğer'}
                      </Text>
                    </View>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 9,
                        backgroundColor: isDark ? 'rgba(249,115,22,0.16)' : '#fff7ed',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#ea580c' }}>{count}×</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </Card>

        <Card padded={false} radius={20} onPress={() => router.push('/calories')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14 }}>
            <IconTile colors={['#ef4444', '#dc2626']} size={40} radius={13}>
              <Flame size={19} color="#ffffff" />
            </IconTile>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: theme.textPrimary }}>Bugünkü Kalori Dengesi</Text>
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                {todayLog
                  ? netCalories >= 0
                    ? `Alınan − yakılan: ${netCalories} kcal`
                    : `Yakılan fazla: ${Math.abs(netCalories)} kcal`
                  : 'Bugün için henüz kalori kaydı yok'}
              </Text>
            </View>
            <Badge
              label={todayLog ? `${netCalories} kcal` : 'Kayıt yok'}
              color={todayLog ? '#ef4444' : theme.textMuted}
            />
            <ChevronRight size={16} color={theme.textMuted} />
          </View>
        </Card>
      </ScrollView>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View
          style={{
            position: 'absolute',
            top: -50,
            right: -40,
            width: 220,
            height: 220,
            borderRadius: 110,
            backgroundColor: isDark ? 'rgba(249,115,22,0.08)' : 'rgba(249,115,22,0.09)',
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: '26%',
            left: -60,
            width: 190,
            height: 190,
            borderRadius: 95,
            backgroundColor: isDark ? 'rgba(99,102,241,0.07)' : 'rgba(99,102,241,0.07)',
          }}
        />
      </View>

      <ScreenHeader
        title="Yemek Planı"
        subtitle={`${recipes.length} tarif • ${plannedDayCount} gün planlı`}
        icon={<ChefHat size={18} color="#ffffff" />}
        iconColors={['#f97316', '#ea580c']}
        right={
          <>
            <HeaderAction
              onPress={() => router.push('/calories')}
              label="Kalori takibi"
              variant="soft"
              tint="#ef4444"
            >
              <Flame size={18} color="#ef4444" />
            </HeaderAction>
            <HeaderAction onPress={() => openAddRecipe()} label="Yeni tarif ekle" variant="solid" tint="#f97316">
              <Plus size={20} color="#ffffff" strokeWidth={2.6} />
            </HeaderAction>
          </>
        }
      />

      <View style={{ paddingHorizontal: 16, paddingTop: 0, paddingBottom: 8 }}>
        <SegmentedControl
          accent="#ea580c"
          options={[
            {
              key: 'plan' as const,
              label: 'Plan',
              icon: <CalendarDays size={15} color={activeTab === 'plan' ? '#ea580c' : theme.textMuted} />,
            },
            {
              key: 'recipes' as const,
              label: 'Tarifler',
              icon: <ChefHat size={15} color={activeTab === 'recipes' ? '#ea580c' : theme.textMuted} />,
            },
            {
              key: 'stats' as const,
              label: 'İstatistik',
              icon: <BarChart3 size={15} color={activeTab === 'stats' ? '#ea580c' : theme.textMuted} />,
            },
          ]}
          value={activeTab}
          onChange={(v) => setActiveTab(v as 'plan' | 'recipes' | 'stats')}
        />
      </View>

      <View style={{ flex: 1 }}>
        {activeTab === 'plan' && renderPlan()}
        {activeTab === 'recipes' && renderRecipes()}
        {activeTab === 'stats' && renderStats()}
      </View>

      {/* ── Tarif Seçici ── */}
      <Modal visible={selectorOpen} animationType="slide" transparent statusBarTranslucent onRequestClose={closeSelector}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalBackdrop}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={closeSelector} />
            <View
              style={{
                backgroundColor: theme.card,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                maxHeight: '88%',
                paddingTop: 10,
                overflow: 'hidden',
              }}
            >
              <View style={[styles.sheetHandle, { backgroundColor: theme.cardBorder }]} />

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 18, paddingBottom: 12 }}>
                <LinearGradient
                  colors={selectorMealType === 'Kahvaltı' ? ['#fb923c', '#ea580c'] : ['#6366f1', '#7c3aed']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
                >
                  {selectorMealType === 'Kahvaltı' ? (
                    <Coffee size={19} color="#ffffff" />
                  ) : (
                    <UtensilsCrossed size={19} color="#ffffff" />
                  )}
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '900', letterSpacing: -0.3, color: theme.textPrimary }} numberOfLines={1}>
                    {selectorMealType} İçin Tarif Seç
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 1 }}>
                    {format(selectedDay, 'd MMMM, EEEE', { locale: tr })}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={closeSelector}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat"
                  style={{ ...styles.iconBtn, backgroundColor: theme.cardSubtle }}
                >
                  <X size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={{ paddingHorizontal: 18, gap: 8, paddingBottom: 10 }}>
                <TextField
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Tarif ara veya yeni tarif adı yaz..."
                  icon={<Search size={16} color={theme.textMuted} />}
                  autoCorrect={false}
                  right={
                    searchQuery.length > 0 ? (
                      <TouchableOpacity
                        onPress={() => setSearchQuery('')}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel="Aramayı temizle"
                      >
                        <X size={16} color={theme.textMuted} />
                      </TouchableOpacity>
                    ) : null
                  }
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingRight: 4, paddingVertical: 1 }}>
                  {['Hepsi', ...CATEGORIES].map((cat) => (
                    <Chip
                      key={cat}
                      label={cat}
                      active={selectorFilter === cat}
                      onPress={() => setSelectorFilter(cat)}
                      color={cat === 'Hepsi' ? '#f97316' : categoryColor(cat)}
                    />
                  ))}
                </ScrollView>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  paddingHorizontal: 16,
                  paddingTop: 4,
                  paddingBottom: Math.max(insets.bottom, 16) + 14,
                  gap: 8,
                }}
              >
                {selectorFilter === 'Hepsi' && !searchQuery.trim() && (
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => {
                      setSelectorOpen(false);
                      openAddRecipe(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Yeni tarif oluştur"
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      padding: 10,
                      borderRadius: 16,
                      borderWidth: 1.5,
                      borderStyle: 'dashed',
                      borderColor: isDark ? 'rgba(249,115,22,0.32)' : 'rgba(249,115,22,0.35)',
                      backgroundColor: isDark ? 'rgba(249,115,22,0.1)' : '#fff7ed',
                    }}
                  >
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 12,
                        backgroundColor: '#f97316',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Plus size={18} color="#ffffff" strokeWidth={2.6} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#ea580c' }}>Yeni Tarif Oluştur</Text>
                      <Text style={{ fontSize: 11.5, fontWeight: '500', color: theme.textMuted, marginTop: 1 }}>
                        Sıfırdan kendi tarifini yaz
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}

                {selectorRecipes.map((recipe) => {
                  const tint = categoryColor(recipe.category);
                  return (
                    <TouchableOpacity
                      key={recipe.id}
                      activeOpacity={0.8}
                      onPress={() => handleAssignRecipe(recipe)}
                      accessibilityRole="button"
                      accessibilityLabel={`${recipe.title} tarifini ${selectorMealType} öğününe ekle`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        padding: 9,
                        borderRadius: 16,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : theme.cardSubtle,
                        borderWidth: 1,
                        borderColor: theme.cardBorder,
                      }}
                    >
                      {recipe.imageUrls?.[0] ? (
                        <Image
                          source={{ uri: recipe.imageUrls[0] }}
                          style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: theme.cardSubtle }}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 12,
                            backgroundColor: isDark ? `${tint}24` : `${tint}14`,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <ChefHat size={18} color={tint} />
                        </View>
                      )}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '800', color: theme.textPrimary }}>
                          {recipe.title}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: tint }}>
                            {recipe.category || 'Diğer'}
                          </Text>
                          {(recipe.rating || 0) > 0 && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                              <Star size={10} color="#f59e0b" fill="#f59e0b" />
                              <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#b45309' }}>{recipe.rating}</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 11,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: selectorMealType === 'Kahvaltı' ? 'rgba(249,115,22,0.14)' : 'rgba(99,102,241,0.14)',
                        }}
                      >
                        <Plus size={16} color={selectorMealType === 'Kahvaltı' ? '#ea580c' : '#4f46e5'} strokeWidth={2.6} />
                      </View>
                    </TouchableOpacity>
                  );
                })}

                {selectorRecipes.length === 0 && searchQuery.trim().length > 0 && (
                  <View
                    style={{
                      alignItems: 'center',
                      paddingVertical: 20,
                      paddingHorizontal: 14,
                      borderRadius: 18,
                      borderWidth: 1.5,
                      borderStyle: 'dashed',
                      borderColor: theme.cardBorder,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : theme.cardSubtle,
                    }}
                  >
                    <Search size={22} color={theme.textMuted} />
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.textPrimary, marginTop: 8, textAlign: 'center' }}>
                      "{searchQuery.trim()}" bulunamadı
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '500', color: theme.textMuted, marginTop: 4, textAlign: 'center', lineHeight: 17 }}>
                      Bu isimle yeni bir tarif oluşturup {selectorMealType} öğününe ekleyebilirsin.
                    </Text>
                    <AppButton
                      title="Ekle ve Plana Koy"
                      size="md"
                      icon={<Plus size={17} color="#ffffff" strokeWidth={2.6} />}
                      onPress={() => {
                        void handleQuickCreateFromSearch();
                      }}
                      style={{ marginTop: 12 }}
                    />
                  </View>
                )}

                {selectorRecipes.length === 0 && searchQuery.trim().length === 0 && recipes.length === 0 && (
                  <View
                    style={{
                      alignItems: 'center',
                      paddingVertical: 22,
                      paddingHorizontal: 16,
                      borderRadius: 18,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : theme.cardSubtle,
                    }}
                  >
                    <ChefHat size={30} color={theme.textMuted} />
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.textPrimary, marginTop: 8 }}>
                      Henüz tarifin yok
                    </Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '500', color: theme.textMuted, marginTop: 4, textAlign: 'center' }}>
                      İlk tarifini oluşturup {selectorMealType} öğününe ekleyebilirsin.
                    </Text>
                    <AppButton
                      title="Yeni Tarif Oluştur"
                      size="sm"
                      icon={<Plus size={16} color="#ffffff" strokeWidth={2.6} />}
                      onPress={() => {
                        setSelectorOpen(false);
                        openAddRecipe(true);
                      }}
                      style={{ marginTop: 12 }}
                    />
                  </View>
                )}

                {selectorRecipes.length === 0 &&
                  searchQuery.trim().length === 0 &&
                  recipes.length > 0 &&
                  selectorFilter !== 'Hepsi' && (
                    <EmptyState
                      compact
                      icon={<Soup size={24} color="#f97316" />}
                      accent="#f97316"
                      title="Bu kategoride tarif yok"
                      description="Başka bir kategori seçebilir veya tüm tarifleri görebilirsin."
                      action={
                        <AppButton
                          title="Tüm Tarifleri Göster"
                          variant="soft"
                          size="sm"
                          onPress={() => setSelectorFilter('Hepsi')}
                        />
                      }
                    />
                  )}
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Tarif Formu ── */}
      <Modal visible={formOpen} animationType="slide" transparent statusBarTranslucent onRequestClose={closeRecipeForm}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalBackdrop}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={closeRecipeForm} />
            <View
              style={{
                backgroundColor: theme.card,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                maxHeight: '93%',
                paddingTop: 10,
                overflow: 'hidden',
              }}
            >
              <View style={[styles.sheetHandle, { backgroundColor: theme.cardBorder }]} />

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 18, paddingBottom: 12 }}>
                <LinearGradient
                  colors={['#f97316', '#ea580c']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
                >
                  {editingRecipe ? <Edit3 size={19} color="#ffffff" /> : <ChefHat size={20} color="#ffffff" />}
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 18, fontWeight: '900', letterSpacing: -0.3, color: theme.textPrimary }}>
                    {editingRecipe ? 'Tarifi Düzenle' : 'Yeni Tarif'}
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted, marginTop: 1 }}>
                    {editingRecipe
                      ? selectorMealType
                        ? `${selectorMealType} öğünü için kaydedilecek`
                        : 'Tarif bilgilerini güncelle'
                      : 'Malzemeler, notlar ve görsellerle tarif oluştur'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={closeRecipeForm}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat"
                  style={{ ...styles.iconBtn, backgroundColor: theme.cardSubtle }}
                >
                  <X size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  paddingHorizontal: 18,
                  paddingTop: 4,
                  paddingBottom: Math.max(insets.bottom, 16) + 16,
                  gap: 14,
                }}
              >
                <TextField
                  label="Tarif Adı"
                  value={recipeTitle}
                  onChangeText={setRecipeTitle}
                  placeholder="Örn. Menemen"
                  autoFocus={!editingRecipe}
                />

                <View>
                  <Text style={[fieldLabelStyle, { marginBottom: 8, marginLeft: 2 }]}>Kategori</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingRight: 4 }}>
                    {CATEGORIES.map((cat) => (
                      <Chip
                        key={cat}
                        label={cat}
                        active={recipeCategory === cat}
                        onPress={() => setRecipeCategory(cat)}
                        color={categoryColor(cat)}
                      />
                    ))}
                  </ScrollView>
                </View>

                <View>
                  <Text style={[fieldLabelStyle, { marginBottom: 8, marginLeft: 2 }]}>Puan</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <TouchableOpacity
                        key={n}
                        onPress={() => setRecipeRating(n)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={`${n} puan`}
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 13,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor:
                            n <= recipeRating
                              ? isDark
                                ? 'rgba(245,158,11,0.16)'
                                : '#fef3c7'
                              : isDark
                              ? 'rgba(255,255,255,0.04)'
                              : theme.cardSubtle,
                          borderWidth: 1,
                          borderColor: n <= recipeRating ? 'rgba(245,158,11,0.35)' : theme.cardBorder,
                        }}
                      >
                        <Star
                          size={20}
                          color={n <= recipeRating ? '#f59e0b' : theme.textMuted}
                          fill={n <= recipeRating ? '#f59e0b' : 'transparent'}
                        />
                      </TouchableOpacity>
                    ))}
                    <Text style={{ marginLeft: 2, fontSize: 12, fontWeight: '800', color: '#b45309' }}>
                      {recipeRating}/5
                    </Text>
                  </View>
                </View>

                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7, gap: 8 }}>
                    <Text style={fieldLabelStyle}>Tarif Notları (Opsiyonel)</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setInstructionsTab('notes');
                        setInstructionsModalOpen(true);
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 9,
                        paddingVertical: 5,
                        borderRadius: 9,
                        borderWidth: 1,
                        backgroundColor: isDark ? 'rgba(99,102,241,0.14)' : '#eef2ff',
                        borderColor: isDark ? 'rgba(99,102,241,0.3)' : '#c7d2fe',
                      }}
                    >
                      <Maximize2 size={12} color={colors.primary} />
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.primary }}>Tam Ekran</Text>
                    </TouchableOpacity>
                  </View>
                  <TextField
                    value={recipeInstructions}
                    onChangeText={setRecipeInstructions}
                    placeholder="Malzemeler, yapılış, ipuçları..."
                    multiline
                    inputStyle={{ minHeight: 100, textAlignVertical: 'top', paddingVertical: 10, lineHeight: 20 }}
                  />
                </View>

                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7, gap: 8 }}>
                    <Text style={fieldLabelStyle}>Tarif Linki (Opsiyonel)</Text>
                    {recipeSourceUrl.trim().length > 0 ? (
                      <TouchableOpacity
                        onPress={() => {
                          void Linking.openURL(recipeSourceUrl.trim()).catch(() => notify('Hata', 'Bağlantı açılamadı.'));
                        }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 5,
                          paddingHorizontal: 9,
                          paddingVertical: 5,
                          borderRadius: 9,
                          borderWidth: 1,
                          backgroundColor: isDark ? 'rgba(99,102,241,0.14)' : '#eef2ff',
                          borderColor: isDark ? 'rgba(99,102,241,0.3)' : '#c7d2fe',
                        }}
                      >
                        <ExternalLink size={12} color={colors.primary} />
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.primary }}>Linki Aç</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <TextField
                    value={recipeSourceUrl}
                    onChangeText={setRecipeSourceUrl}
                    placeholder="https://..."
                    keyboardType="url"
                    autoCapitalize="none"
                    icon={<Link2 size={16} color={theme.textMuted} />}
                  />
                </View>

                <View>
                  <Text style={[fieldLabelStyle, { marginBottom: 8, marginLeft: 2 }]}>
                    Görseller ({recipeImageUrls.length})
                  </Text>
                  {recipeImageUrls.length > 0 ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 10, paddingTop: 6, paddingBottom: 6, paddingRight: 4 }}
                    >
                      {recipeImageUrls.map((url, index) => (
                        <View key={`${url.slice(0, 24)}-${index}`} style={{ position: 'relative' }}>
                          <Image
                            source={{ uri: url }}
                            style={{ width: 76, height: 76, borderRadius: 14, backgroundColor: theme.cardSubtle }}
                            resizeMode="cover"
                          />
                          <TouchableOpacity
                            onPress={() => setRecipeImageUrls((prev) => prev.filter((_, i) => i !== index))}
                            accessibilityRole="button"
                            accessibilityLabel="Görseli kaldır"
                            style={{
                              position: 'absolute',
                              top: -6,
                              right: -6,
                              width: 24,
                              height: 24,
                              borderRadius: 12,
                              backgroundColor: '#f43f5e',
                              alignItems: 'center',
                              justifyContent: 'center',
                              borderWidth: 2,
                              borderColor: theme.card,
                            }}
                          >
                            <X size={12} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </ScrollView>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => {
                      setInstructionsTab('images');
                      setInstructionsModalOpen(true);
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Görselleri yönet"
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 7,
                      height: 46,
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderStyle: 'dashed',
                      borderColor: isDark ? 'rgba(99,102,241,0.35)' : '#c7d2fe',
                      backgroundColor: isDark ? 'rgba(99,102,241,0.12)' : '#eef2ff',
                    }}
                  >
                    <ImagePlus size={17} color={colors.primary} />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.primary }}>
                      {recipeImageUrls.length > 0 ? 'Görsel Ekle / Yönet' : 'Görsel Ekle'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <AppButton
                  title={editingRecipe ? 'Değişiklikleri Kaydet' : 'Tarifi Kaydet'}
                  size="lg"
                  loading={savingRecipe}
                  loadingTitle="Kaydediliyor..."
                  icon={<Check size={18} color="#ffffff" strokeWidth={2.6} />}
                  onPress={() => {
                    void handleSaveRecipe();
                  }}
                />
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Tarif Detayı ── */}
      <Modal
        visible={!!viewingRecipe}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={() => setViewingRecipe(null)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setViewingRecipe(null)} />
          {viewingRecipe && (
            <View
              style={{
                backgroundColor: theme.card,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                maxHeight: '90%',
                paddingTop: 10,
                overflow: 'hidden',
              }}
            >
              <View style={[styles.sheetHandle, { backgroundColor: theme.cardBorder }]} />

              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingHorizontal: 18, paddingBottom: 12 }}>
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDark
                      ? `${categoryColor(viewingRecipe.category)}26`
                      : `${categoryColor(viewingRecipe.category)}16`,
                  }}
                >
                  <ChefHat size={20} color={categoryColor(viewingRecipe.category)} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={2}
                    style={{ fontSize: 18, fontWeight: '900', letterSpacing: -0.3, color: theme.textPrimary }}
                  >
                    {viewingRecipe.title}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                    <Badge
                      label={viewingRecipe.category || 'Diğer'}
                      color={categoryColor(viewingRecipe.category)}
                      bg={
                        isDark
                          ? `${categoryColor(viewingRecipe.category)}24`
                          : `${categoryColor(viewingRecipe.category)}14`
                      }
                    />
                    {(viewingRecipe.rating || 0) > 0 && (
                      <Badge
                        label={`★ ${viewingRecipe.rating}/5`}
                        color="#d97706"
                        bg={isDark ? 'rgba(245,158,11,0.16)' : '#fef3c7'}
                      />
                    )}
                    <Badge
                      label={`${allTimeRecipeCounts[viewingRecipe.id] || 0} kez planlandı`}
                      color={theme.textSecondary}
                      bg={isDark ? 'rgba(255,255,255,0.06)' : theme.cardSubtle}
                    />
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setViewingRecipe(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat"
                  style={{ ...styles.iconBtn, backgroundColor: theme.cardSubtle }}
                >
                  <X size={18} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: 18,
                  paddingBottom: Math.max(insets.bottom, 16) + 16,
                  gap: 12,
                }}
              >
                {viewingRecipe.imageUrls && viewingRecipe.imageUrls.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 10, paddingRight: 8 }}
                  >
                    {viewingRecipe.imageUrls.map((url, idx) => (
                      <Image
                        key={`${url.slice(0, 24)}-${idx}`}
                        source={{ uri: url }}
                        style={{
                          width: Math.min(winWidth - 72, 320),
                          height: 190,
                          borderRadius: 20,
                          backgroundColor: theme.cardSubtle,
                        }}
                        resizeMode="cover"
                      />
                    ))}
                  </ScrollView>
                ) : null}

                {viewingRecipe.instructions?.trim() ? (
                  <View
                    style={{
                      borderRadius: 18,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : theme.cardSubtle,
                      borderWidth: 1,
                      borderColor: theme.cardBorder,
                      padding: 14,
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <UtensilsCrossed size={14} color="#f97316" />
                      <Text style={{ fontSize: 10.5, fontWeight: '900', letterSpacing: 0.8, color: theme.textMuted }}>
                        TARİF NOTLARI
                      </Text>
                    </View>
                    <Text style={{ fontSize: 14, lineHeight: 21, fontWeight: '500', color: theme.textSecondary }}>
                      {viewingRecipe.instructions}
                    </Text>
                  </View>
                ) : (
                  <View
                    style={{
                      borderRadius: 18,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : theme.cardSubtle,
                      padding: 14,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted }}>
                      Bu tarif için not eklenmemiş.
                    </Text>
                  </View>
                )}

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <AppButton
                    title="Düzenle"
                    variant="secondary"
                    icon={<Edit3 size={16} color={theme.textPrimary} />}
                    onPress={() => {
                      const recipe = viewingRecipe;
                      setViewingRecipe(null);
                      openEditRecipe(recipe);
                    }}
                    style={{ flex: 1 }}
                  />
                  {viewingRecipe.sourceUrl?.trim() ? (
                    <AppButton
                      title="Sitede Gör"
                      icon={<ExternalLink size={16} color="#ffffff" />}
                      onPress={() => {
                        void Linking.openURL(viewingRecipe.sourceUrl || '').catch(() =>
                          notify('Hata', 'Bağlantı açılamadı.')
                        );
                      }}
                      style={{ flex: 1 }}
                    />
                  ) : null}
                </View>

                <TouchableOpacity
                  onPress={() => handleDeleteRecipe(viewingRecipe.id)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${viewingRecipe.title} tarifini sil`}
                  style={{
                    height: 42,
                    borderRadius: 13,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: isDark ? 'rgba(239,68,68,0.12)' : 'rgba(239,68,68,0.07)',
                  }}
                >
                  <Trash2 size={14} color="#ef4444" />
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#ef4444' }}>Tarifi Sil</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>

      {/* ── Tam Ekran Notlar & Görseller ── */}
      <Modal
        visible={instructionsModalOpen}
        animationType="slide"
        onRequestClose={() => setInstructionsModalOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 16,
              paddingVertical: 10,
              backgroundColor: theme.card,
              borderBottomWidth: 1,
              borderBottomColor: theme.cardBorder,
            }}
          >
            <TouchableOpacity
              onPress={() => setInstructionsModalOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              style={{ ...styles.iconBtn, backgroundColor: theme.cardSubtle }}
            >
              <X size={18} color={theme.textSecondary} />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 16, fontWeight: '900', letterSpacing: -0.2, color: theme.textPrimary }} numberOfLines={1}>
                Tarif Notları & Görseller
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted, marginTop: 1 }} numberOfLines={1}>
                {recipeTitle.trim() || 'Yeni tarif'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setInstructionsModalOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Tamam"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                height: 36,
                paddingHorizontal: 13,
                borderRadius: 12,
                backgroundColor: isDark ? 'rgba(249,115,22,0.18)' : '#ffedd5',
              }}
            >
              <Check size={15} color="#ea580c" />
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#ea580c' }}>Tamam</Text>
            </TouchableOpacity>
          </View>

          <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 }}>
            <SegmentedControl
              accent="#ea580c"
              options={[
                { key: 'notes' as const, label: 'Notlar' },
                { key: 'images' as const, label: `Görseller (${recipeImageUrls.length})` },
              ]}
              value={instructionsTab}
              onChange={(v) => setInstructionsTab(v as 'notes' | 'images')}
            />
          </View>

          {instructionsTab === 'notes' ? (
            <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 12) + 12 }}>
              <TextField
                value={recipeInstructions}
                onChangeText={setRecipeInstructions}
                placeholder="Malzemeler, yapılış, ipuçları..."
                multiline
                containerStyle={{ flex: 1 }}
                inputStyle={{ flex: 1, textAlignVertical: 'top', paddingVertical: 12, lineHeight: 22 }}
              />
            </View>
          ) : (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingTop: 6,
                paddingBottom: Math.max(insets.bottom, 16) + 24,
                gap: 14,
              }}
              showsVerticalScrollIndicator={false}
            >
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  void pickRecipeImage();
                }}
                accessibilityRole="button"
                accessibilityLabel="Yeni görsel ekle"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  height: 50,
                  borderRadius: 16,
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: isDark ? 'rgba(99,102,241,0.35)' : '#c7d2fe',
                  backgroundColor: isDark ? 'rgba(99,102,241,0.12)' : '#eef2ff',
                }}
              >
                <ImagePlus size={19} color={colors.primary} />
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.primary }}>Yeni Görsel Ekle</Text>
              </TouchableOpacity>

              {recipeImageUrls.length === 0 ? (
                <EmptyState
                  compact
                  icon={<ImagePlus size={24} color={colors.primary} />}
                  accent={colors.primary}
                  title="Henüz görsel yok"
                  description="Tarifinize görsel eklemek için yukarıdaki butonu kullanın."
                />
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  {recipeImageUrls.map((url, index) => (
                    <View key={`${url.slice(0, 24)}-${index}`} style={{ width: '47.5%', aspectRatio: 1 }}>
                      <Image
                        source={{ uri: url }}
                        style={{ width: '100%', height: '100%', borderRadius: 18, backgroundColor: theme.cardSubtle }}
                        resizeMode="cover"
                      />
                      <TouchableOpacity
                        onPress={() => setRecipeImageUrls((prev) => prev.filter((_, i) => i !== index))}
                        accessibilityRole="button"
                        accessibilityLabel="Görseli kaldır"
                        style={{
                          position: 'absolute',
                          top: -7,
                          right: -7,
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          backgroundColor: '#f43f5e',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: 2,
                          borderColor: theme.bg,
                        }}
                      >
                        <X size={14} color="#ffffff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.55)',
    justifyContent: 'flex-end',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 42,
    height: 4.5,
    borderRadius: 3,
    marginBottom: 12,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
