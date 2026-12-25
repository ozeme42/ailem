import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Clock,
  Eye,
  EyeOff,
  Gift,
  History,
  Hourglass,
  Pencil,
  Plus,
  ReceiptText,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProgressBar, TextField } from '../components/ui';
import { cardShadow, useAppTheme } from '../constants/theme';
import { useAuth } from '../context/auth-context';
import type { FamilyMember, RewardClaim, RewardItem } from '../lib/data';
import {
  addRewardItem,
  approveRewardClaim,
  claimReward,
  deleteRewardItem,
  onRewardClaimsUpdate,
  onRewardItemsUpdate,
  rejectRewardClaim,
  updateRewardItem,
} from '../lib/dataService';

type RewardTab = 'market' | 'pending' | 'manage';

/* ─────────────────────────── Palet & sabitler ─────────────────────────── */

const AMBER = '#f59e0b';
const GOLD_STOPS: [string, string] = ['#fcd34d', '#f59e0b'];
const GOLD_INK = '#3b1503';
const EMERALD_STOPS: [string, string] = ['#047857', '#065f46'];
const HERO_STOPS: [string, string, string] = ['#140b2e', '#2a1350', '#441c5c'];
const DOCK_BG = '#161026';

const EMOJI_OPTIONS = [
  '🎬', '🎮', '🍕', '🍦', '🏖', '🎡', '🎁', '🛒', '🎢', '🍫',
  '🎪', '📱', '🎈', '🎠', '⚽', '🏊', '🚴', '🎨', '🎭', '🏆',
];

const RECEIPT_DOTS = Array.from({ length: 20 }, (_, i) => i);
const PERF_DOTS = Array.from({ length: 9 }, (_, i) => i);

type TicketTheme = {
  soft: string;
  softDark: string;
  ink: string;
  inkDark: string;
  border: string;
  borderDark: string;
  bar: string;
};

/** Bilet / kupon kartlarının döngüsel renk paleti — açık tonlar katı renkli */
const TICKET_THEMES: TicketTheme[] = [
  {
    soft: '#FEF3C7',
    softDark: 'rgba(245,158,11,0.16)',
    ink: '#92400e',
    inkDark: '#fcd34d',
    border: '#FDE68A',
    borderDark: 'rgba(245,158,11,0.32)',
    bar: '#f59e0b',
  },
  {
    soft: '#FFE4E6',
    softDark: 'rgba(244,63,94,0.16)',
    ink: '#9f1239',
    inkDark: '#fda4af',
    border: '#FECDD3',
    borderDark: 'rgba(244,63,94,0.32)',
    bar: '#f43f5e',
  },
  {
    soft: '#EDE9FE',
    softDark: 'rgba(139,92,246,0.18)',
    ink: '#5b21b6',
    inkDark: '#c4b5fd',
    border: '#DDD6FE',
    borderDark: 'rgba(139,92,246,0.34)',
    bar: '#8b5cf6',
  },
  {
    soft: '#E0F2FE',
    softDark: 'rgba(14,165,233,0.16)',
    ink: '#075985',
    inkDark: '#7dd3fc',
    border: '#BAE6FD',
    borderDark: 'rgba(14,165,233,0.32)',
    bar: '#0ea5e9',
  },
  {
    soft: '#D1FAE5',
    softDark: 'rgba(16,185,129,0.15)',
    ink: '#065f46',
    inkDark: '#6ee7b7',
    border: '#A7F3D0',
    borderDark: 'rgba(16,185,129,0.32)',
    bar: '#10b981',
  },
  {
    soft: '#FAE8FF',
    softDark: 'rgba(217,70,239,0.16)',
    ink: '#86198f',
    inkDark: '#f0abfc',
    border: '#F5D0FE',
    borderDark: 'rgba(217,70,239,0.32)',
    bar: '#d946ef',
  },
  {
    soft: '#FFEDD5',
    softDark: 'rgba(249,115,22,0.16)',
    ink: '#9a3412',
    inkDark: '#fdba74',
    border: '#FED7AA',
    borderDark: 'rgba(249,115,22,0.32)',
    bar: '#f97316',
  },
  {
    soft: '#CCFBF1',
    softDark: 'rgba(20,184,166,0.16)',
    ink: '#115e59',
    inkDark: '#5eead4',
    border: '#99F6E4',
    borderDark: 'rgba(20,184,166,0.32)',
    bar: '#14b8a6',
  },
];

function ticketThemeAt(index: number): TicketTheme {
  const safe = Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0;
  return TICKET_THEMES[safe % TICKET_THEMES.length];
}

/* ─────────────────────────── GradientButton ─────────────────────────── */

function GradientButton({
  title,
  onPress,
  colors = GOLD_STOPS,
  textColor = GOLD_INK,
  icon,
  loading = false,
  loadingTitle,
  disabled = false,
  size = 'md',
  style,
  shadowColor,
  accessibilityLabel,
}: {
  title: string;
  onPress?: () => void;
  colors?: [string, string];
  textColor?: string;
  icon?: React.ReactNode;
  loading?: boolean;
  loadingTitle?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  shadowColor?: string;
  accessibilityLabel?: string;
}) {
  const heights = { sm: 42, md: 48, lg: 54 };
  const fonts = { sm: 12.5, md: 14.5, lg: 15.5 };
  const isDisabled = disabled || loading;
  const solid = colors[1];
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      style={[
        {
          height: heights[size],
          borderRadius: 18,
          backgroundColor: solid,
          opacity: isDisabled ? 0.55 : 1,
          shadowColor: shadowColor || solid,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.28,
          shadowRadius: 12,
          elevation: 5,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradBtnInner}
      >
        {loading ? (
          <ActivityIndicator size="small" color={textColor} />
        ) : icon ? (
          icon
        ) : null}
        <Text
          numberOfLines={1}
          style={{
            fontSize: fonts[size],
            fontWeight: '800',
            letterSpacing: -0.2,
            color: textColor,
          }}
        >
          {loading && loadingTitle ? loadingTitle : title}
        </Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

/* ─────────────────────────── RewardTicket (kupon) ─────────────────────────── */

function RewardTicket({
  reward,
  index,
  child,
  onPress,
  delay = 0,
}: {
  reward: RewardItem;
  index: number;
  child: FamilyMember | null;
  onPress: () => void;
  delay?: number;
}) {
  const { theme, isDark } = useAppTheme();
  const tk = ticketThemeAt(index);
  const cost = Math.max(1, reward.starCost || 1);
  const balance = Math.max(0, child?.starBalance ?? 0);
  const affordable = !!child && balance >= cost;
  const remaining = Math.max(0, cost - balance);
  const pct = child ? Math.min(100, (balance / cost) * 100) : 0;
  const childFirstName = child ? child.name.split(' ')[0] : '';

  const statusColor = affordable
    ? isDark
      ? '#6ee7b7'
      : '#047857'
    : child
      ? isDark
        ? '#fcd34d'
        : '#92400e'
      : theme.textMuted;
  const progressColor = affordable
    ? isDark
      ? '#34d399'
      : '#059669'
    : isDark
      ? '#fbbf24'
      : '#d97706';
  const statusLabel = child
    ? affordable
      ? `✓ ${childFirstName} alabilir`
      : `${remaining} ⭐ daha lazım`
    : 'Talep etmek için dokun';

  const stubInk = affordable ? GOLD_INK : isDark ? '#cbd5e1' : '#475569';
  const starTint = affordable ? GOLD_INK : isDark ? '#fcd34d' : '#d97706';
  const stubSoft = isDark ? 'rgba(255,255,255,0.05)' : '#F1F5F9';
  const perfDotColor = affordable
    ? 'rgba(59,21,3,0.30)'
    : isDark
      ? 'rgba(255,255,255,0.16)'
      : 'rgba(100,116,139,0.35)';
  const gotoBg = affordable
    ? 'rgba(59,21,3,0.16)'
    : isDark
      ? 'rgba(255,255,255,0.08)'
      : 'rgba(15,23,42,0.06)';

  return (
    <Animated.View
      entering={FadeInDown.delay(delay).springify()}
      style={[styles.ticketShell, { backgroundColor: theme.card, ...cardShadow(isDark) }]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${reward.title} ödülünü talep et`}
        style={[
          styles.ticketCard,
          { backgroundColor: theme.card, borderColor: theme.cardBorder },
        ]}
      >
        <View style={styles.ticketBody}>
          <View style={styles.ticketTop}>
            <View
              style={[
                styles.ticketEmoji,
                {
                  backgroundColor: isDark ? tk.softDark : tk.soft,
                  borderColor: isDark ? tk.borderDark : tk.border,
                },
              ]}
            >
              <Text style={{ fontSize: 28 }}>{reward.emoji || '🎁'}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={2}
                style={[styles.ticketTitle, { color: theme.textPrimary }]}
              >
                {reward.title}
              </Text>
              <Text
                numberOfLines={2}
                style={[styles.ticketDesc, { color: theme.textSecondary }]}
              >
                {reward.description || 'Bu ödülü almak için yıldızlarını biriktir!'}
              </Text>
            </View>
          </View>

          <View style={styles.ticketProgress}>
            <View style={styles.ticketStatusRow}>
              <View
                style={[
                  styles.ticketDot,
                  { backgroundColor: affordable ? progressColor : tk.bar },
                ]}
              />
              <Text
                numberOfLines={1}
                style={[styles.ticketStatusText, { color: statusColor }]}
              >
                {statusLabel}
              </Text>
              {child ? (
                <Text style={[styles.ticketRatio, { color: theme.textMuted }]}>
                  {Math.min(balance, cost)}/{cost} ⭐
                </Text>
              ) : null}
            </View>
            {child ? (
              <ProgressBar
                value={pct}
                color={progressColor}
                trackColor={isDark ? 'rgba(255,255,255,0.08)' : '#EEF1F6'}
                height={6}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.ticketStub}>
          {affordable ? (
            <LinearGradient
              colors={GOLD_STOPS}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: stubSoft }]} />
          )}

          <View style={styles.perfColumn} pointerEvents="none">
            {PERF_DOTS.map((d) => (
              <View
                key={d}
                style={[styles.perfDot, { backgroundColor: perfDotColor }]}
              />
            ))}
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.stubNotch,
              styles.stubNotchTop,
              { backgroundColor: theme.bg },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.stubNotch,
              styles.stubNotchBottom,
              { backgroundColor: theme.bg },
            ]}
          />

          <View style={styles.stubContent}>
            <Star size={16} color={starTint} fill={starTint} />
            <Text style={[styles.stubCost, { color: stubInk }]}>{cost}</Text>
            <Text style={[styles.stubLabel, { color: stubInk }]}>YILDIZ</Text>
            <View style={[styles.stubGo, { backgroundColor: gotoBg }]}>
              <ArrowRight size={13} color={stubInk} strokeWidth={2.6} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

/* ─────────────────────────── PendingTicket ─────────────────────────── */

function PendingTicket({
  claim,
  avatar,
  onApprove,
  onReject,
  delay = 0,
}: {
  claim: RewardClaim;
  avatar: string;
  onApprove: () => void;
  onReject: () => void;
  delay?: number;
}) {
  const { theme, isDark } = useAppTheme();
  const amberText = isDark ? '#fbbf24' : '#b45309';
  const amberSoft = isDark ? 'rgba(245,158,11,0.16)' : '#FFF7E6';
  const amberBorder = isDark ? 'rgba(245,158,11,0.32)' : '#FDE68A';
  const roseText = isDark ? '#fda4af' : '#be123c';

  return (
    <Animated.View
      entering={FadeInDown.delay(delay).springify()}
      style={[styles.claimShell, { backgroundColor: theme.card, ...cardShadow(isDark) }]}
    >
      <View
        style={[
          styles.claimCard,
          { backgroundColor: theme.card, borderColor: theme.cardBorder },
        ]}
      >
        <LinearGradient
          colors={['#fbbf24', '#f97316']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.claimSpine}
        />
        <View style={styles.claimBody}>
          <View style={styles.claimTop}>
            <View
              style={[
                styles.claimEmoji,
                { backgroundColor: amberSoft, borderColor: amberBorder },
              ]}
            >
              <Text style={{ fontSize: 26 }}>{claim.rewardEmoji || '🎁'}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
              <Text
                numberOfLines={2}
                style={[styles.claimTitle, { color: theme.textPrimary }]}
              >
                {claim.rewardTitle}
              </Text>
              <View
                style={[
                  styles.claimCostPill,
                  { backgroundColor: amberSoft, borderColor: amberBorder },
                ]}
              >
                <Star size={12} color={amberText} fill={amberText} />
                <Text style={[styles.claimCostText, { color: amberText }]}>
                  {claim.starCost} yıldız
                </Text>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.claimMeta,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : theme.bg,
                borderColor: theme.cardBorderSubtle,
              },
            ]}
          >
            <View
              style={[
                styles.claimAvatar,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                  borderColor: theme.cardBorder,
                },
              ]}
            >
              <Text style={{ fontSize: 16 }}>{avatar}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={1}
                style={[styles.claimMember, { color: theme.textPrimary }]}
              >
                {claim.memberName}
              </Text>
              <View style={styles.claimDateRow}>
                <CalendarClock size={11} color={theme.textMuted} />
                <Text
                  numberOfLines={1}
                  style={[styles.claimDate, { color: theme.textMuted }]}
                >
                  {new Date(claim.claimedAt).toLocaleDateString('tr-TR')} tarihinde
                  talep edildi
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.claimActions}>
            <TouchableOpacity
              onPress={onReject}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`${claim.memberName} talebini reddet`}
              style={[
                styles.rejectBtn,
                {
                  backgroundColor: isDark ? 'rgba(244,63,94,0.12)' : '#FFF1F2',
                  borderColor: isDark ? 'rgba(244,63,94,0.32)' : '#FECDD3',
                },
              ]}
            >
              <X size={16} color={roseText} strokeWidth={2.6} />
              <Text style={[styles.rejectText, { color: roseText }]}>Reddet</Text>
            </TouchableOpacity>
            <GradientButton
              title="Onayla & Ödülü Ver"
              colors={EMERALD_STOPS}
              textColor="#ffffff"
              icon={<Check size={16} color="#ffffff" strokeWidth={2.6} />}
              size="sm"
              shadowColor="#047857"
              onPress={onApprove}
              style={{ flex: 1.75 }}
            />
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

/* ─────────────────────────── PastTimelineRow ─────────────────────────── */

function PastTimelineRow({
  claim,
  index,
  total,
  delay = 0,
}: {
  claim: RewardClaim;
  index: number;
  total: number;
  delay?: number;
}) {
  const { theme, isDark } = useAppTheme();
  const approved = claim.status === 'approved';
  const isFirst = index === 0;
  const isLast = index === total - 1;
  const tone = approved
    ? isDark
      ? '#6ee7b7'
      : '#047857'
    : isDark
      ? '#fda4af'
      : '#be123c';
  const softBg = approved
    ? isDark
      ? 'rgba(16,185,129,0.16)'
      : '#ECFDF5'
    : isDark
      ? 'rgba(244,63,94,0.14)'
      : '#FFF1F2';
  const softBorder = approved
    ? isDark
      ? 'rgba(16,185,129,0.32)'
      : '#A7F3D0'
    : isDark
      ? 'rgba(244,63,94,0.32)'
      : '#FECDD3';

  return (
    <Animated.View
      entering={FadeInDown.delay(delay).springify()}
      style={[styles.pastRow, { paddingBottom: isLast ? 0 : 12 }]}
    >
      <View style={styles.pastRail}>
        {total > 1 ? (
          <View
            style={[
              styles.pastLine,
              {
                backgroundColor: theme.cardBorder,
                top: isFirst ? 31 : 0,
                ...(isLast ? { height: 31 } : { bottom: 0 }),
              },
            ]}
          />
        ) : null}
        <View
          style={[
            styles.pastDot,
            { backgroundColor: softBg, borderColor: softBorder },
          ]}
        >
          {approved ? (
            <Check size={13} color={tone} strokeWidth={3} />
          ) : (
            <X size={13} color={tone} strokeWidth={3} />
          )}
        </View>
      </View>

      <View
        style={[
          styles.pastCard,
          { backgroundColor: theme.card, borderColor: theme.cardBorder },
        ]}
      >
        <View style={[styles.pastEmoji, { backgroundColor: softBg }]}>
          <Text style={{ fontSize: 20 }}>{claim.rewardEmoji || '🎁'}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={[styles.pastTitle, { color: theme.textPrimary }]}
          >
            {claim.rewardTitle}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.pastSub, { color: theme.textMuted }]}
          >
            {claim.memberName} ·{' '}
            {new Date(claim.resolvedAt || claim.claimedAt).toLocaleDateString('tr-TR')}
          </Text>
        </View>
        <View
          style={[
            styles.pastPill,
            { backgroundColor: softBg, borderColor: softBorder },
          ]}
        >
          <Text style={[styles.pastPillText, { color: tone }]}>
            {approved ? 'Onaylandı' : 'Reddedildi'}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

/* ─────────────────────────── EmptyPanel ─────────────────────────── */

function EmptyPanel({
  icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  const { theme, isDark } = useAppTheme();
  return (
    <View
      style={[
        styles.emptyPanel,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.6)',
          borderColor: isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1',
          paddingVertical: compact ? 22 : 30,
        },
      ]}
    >
      <View
        style={[
          styles.emptyHalo,
          { backgroundColor: isDark ? 'rgba(245,158,11,0.10)' : '#FEF3C7' },
        ]}
      >
        <View
          style={[
            styles.emptyIcon,
            {
              backgroundColor: isDark ? theme.card : '#ffffff',
              borderColor: isDark ? 'rgba(255,255,255,0.10)' : '#F1E5CE',
            },
          ]}
        >
          {icon}
        </View>
      </View>
      <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={[styles.emptyDesc, { color: theme.textSecondary }]}>
        {description}
      </Text>
      {action ? <View style={{ marginTop: 14 }}>{action}</View> : null}
    </View>
  );
}

/* ─────────────────────────── Screen ─────────────────────────── */

const DOCK_TABS: { key: RewardTab; label: string; Icon: typeof Gift }[] = [
  { key: 'market', label: 'Market', Icon: Gift },
  { key: 'pending', label: 'Bekleyen', Icon: Hourglass },
  { key: 'manage', label: 'Yönet', Icon: SlidersHorizontal },
];

export default function RewardMarketScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { theme, isDark } = useAppTheme();
  const { familyId, familyMembers, user } = useAuth();

  const amberText = isDark ? '#fbbf24' : '#b45309';
  const amberSoft = isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7';
  const amberBorder = isDark ? 'rgba(245,158,11,0.32)' : '#FDE68A';
  const roseText = isDark ? '#fda4af' : '#be123c';
  const emeraldText = isDark ? '#6ee7b7' : '#047857';
  const emeraldSoft = isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5';

  const notify = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message ? `${title}: ${message}` : title);
    } else {
      Alert.alert(title, message);
    }
  };

  const [rewardItems, setRewardItems] = useState<RewardItem[]>([]);
  const [claims, setClaims] = useState<RewardClaim[]>([]);
  const [activeTab, setActiveTab] = useState<RewardTab>('market');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [walletMemberId, setWalletMemberId] = useState<string | null>(null);
  const [gridWidth, setGridWidth] = useState(0);

  // Reward form (add / edit)
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingReward, setEditingReward] = useState<RewardItem | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newCost, setNewCost] = useState('');
  const [newEmoji, setNewEmoji] = useState('🎁');
  const [newDesc, setNewDesc] = useState('');
  const [newIsActive, setNewIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Claim modal
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [selectedReward, setSelectedReward] = useState<RewardItem | null>(null);
  const [claimMember, setClaimMember] = useState<FamilyMember | null>(null);

  const childMembers = useMemo(
    () =>
      (familyMembers || []).filter(
        (m) => m.role === 'Kız Çocuk' || m.role === 'Erkek Çocuk'
      ),
    [familyMembers]
  );

  const activeRewards = useMemo(
    () => rewardItems.filter((r) => r.isActive !== false),
    [rewardItems]
  );

  const pendingClaims = useMemo(
    () => claims.filter((c) => c.status === 'pending'),
    [claims]
  );

  const pastClaims = useMemo(
    () => claims.filter((c) => c.status !== 'pending').slice(0, 5),
    [claims]
  );

  const selectedChild = useMemo(
    () => childMembers.find((m) => m.id === walletMemberId) || childMembers[0] || null,
    [childMembers, walletMemberId]
  );

  const walletBalance = selectedChild?.starBalance ?? 0;
  const affordableCount = selectedChild
    ? activeRewards.filter((r) => walletBalance >= r.starCost).length
    : 0;

  const claimBalance = claimMember?.starBalance ?? 0;
  const claimCost = selectedReward?.starCost ?? 0;
  const claimAfter = claimBalance - claimCost;
  const claimHasEnough = !!claimMember && claimAfter >= 0;
  const selectedTicketTheme = ticketThemeAt(
    activeRewards.findIndex((r) => r.id === selectedReward?.id)
  );

  const fallbackGridWidth = Math.max(240, Math.min(width, 720) - 36);
  const effectiveGridWidth = gridWidth || fallbackGridWidth;
  const gridCols = effectiveGridWidth >= 560 ? 3 : 2;
  const tileWidth = (effectiveGridWidth - 12 * (gridCols - 1)) / gridCols;
  const dockWidth = Math.min(width - 28, 520);
  const dockLeft = Math.max(14, (width - dockWidth) / 2);
  const selectedFirstName = selectedChild ? selectedChild.name.split(' ')[0] : '';

  useEffect(() => {
    if (!familyId) return;
    const u1 = onRewardItemsUpdate(familyId, setRewardItems);
    const u2 = onRewardClaimsUpdate(familyId, setClaims);
    return () => {
      if (typeof u1 === 'function') u1();
      if (typeof u2 === 'function') u2();
    };
  }, [familyId, refreshNonce]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshNonce((n) => n + 1);
    setTimeout(() => setRefreshing(false), 500);
  }, []);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const openRewardModal = (item?: RewardItem) => {
    if (item) {
      setEditingReward(item);
      setNewTitle(item.title);
      setNewCost(String(item.starCost));
      setNewEmoji(item.emoji || '🎁');
      setNewDesc(item.description || '');
      setNewIsActive(item.isActive !== false);
    } else {
      setEditingReward(null);
      setNewTitle('');
      setNewCost('');
      setNewEmoji('🎁');
      setNewDesc('');
      setNewIsActive(true);
    }
    setShowAddModal(true);
  };

  const closeRewardModal = () => {
    setShowAddModal(false);
    setEditingReward(null);
  };

  const handleAddReward = async () => {
    if (!newTitle.trim() || !newCost.trim()) {
      notify('Eksik Bilgi', 'Lütfen ödül adı ve yıldız maliyetini girin.');
      return;
    }
    if (!familyId) return;
    setSaving(true);
    try {
      const payload = {
        familyId,
        title: newTitle.trim(),
        starCost: Math.max(1, parseInt(newCost, 10) || 1),
        emoji: newEmoji || '🎁',
        description: newDesc.trim() || undefined,
        isActive: newIsActive,
      };
      if (editingReward) {
        await updateRewardItem(editingReward.id, payload);
        closeRewardModal();
      } else {
        await addRewardItem(payload);
        closeRewardModal();
      }
    } catch {
      notify('Hata', editingReward ? 'Ödül güncellenemedi.' : 'Ödül eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleClaim = async () => {
    if (!selectedReward || !claimMember || !familyId) return;
    const balance = claimMember.starBalance ?? 0;
    if (balance < selectedReward.starCost) {
      notify(
        'Yetersiz Yıldız ⭐',
        `${claimMember.name} için yeterli yıldız yok.\nGerekli: ${selectedReward.starCost} ⭐\nMevcut: ${balance} ⭐`
      );
      return;
    }
    setSaving(true);
    try {
      await claimReward(familyId, claimMember.id, claimMember.name, selectedReward);
      setShowClaimModal(false);
      notify(
        '🎉 Talep Gönderildi!',
        `${claimMember.name} için "${selectedReward.title}" talebi ebeveyn onayına gönderildi!`
      );
    } catch {
      notify('Hata', 'Talep gönderilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (claim: RewardClaim) => {
    if (!familyId || !user) return;
    try {
      await approveRewardClaim(
        familyId,
        claim.id,
        claim.memberId,
        claim.starCost,
        user.displayName || user.email || 'Ebeveyn'
      );
    } catch {
      notify('Hata', 'İşlem yapılamadı.');
    }
  };

  const handleReject = async (claim: RewardClaim) => {
    if (!user) return;
    const rejectNow = async () => {
      try {
        await rejectRewardClaim(claim.id, user.displayName || user.email || 'Ebeveyn');
      } catch {
        notify('Hata', 'Talep reddedilemedi.');
      }
    };
    const message = `${claim.memberName}'nin "${claim.rewardTitle}" talebini reddetmek istediğinize emin misiniz?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void rejectNow();
      return;
    }
    Alert.alert('Talebi Reddet', message, [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Reddet',
        style: 'destructive',
        onPress: () => {
          void rejectNow();
        },
      },
    ]);
  };

  const handleDeleteReward = (reward: RewardItem) => {
    const runDelete = async () => {
      try {
        await deleteRewardItem(reward.id);
      } catch {
        notify('Hata', 'Ödül silinemedi.');
      }
    };
    const message = `"${reward.title}" silinsin mi?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert('Ödülü Sil', message, [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          void runDelete();
        },
      },
    ]);
  };

  const openClaimModal = (reward: RewardItem) => {
    setSelectedReward(reward);
    const affordable = childMembers.find((m) => (m.starBalance ?? 0) >= reward.starCost);
    setClaimMember(affordable || childMembers[0] || null);
    setShowClaimModal(true);
  };

  const avatarFor = (claim: RewardClaim) =>
    childMembers.find((m) => m.id === claim.memberId)?.avatar || '🙂';

  const emojiChoices =
    newEmoji && !EMOJI_OPTIONS.includes(newEmoji) ? [newEmoji, ...EMOJI_OPTIONS] : EMOJI_OPTIONS;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style="light" />

      <ScrollView
        style={{ flex: 1, backgroundColor: theme.bg }}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={isDark ? '#fcd34d' : '#d97706'}
            colors={['#f59e0b']}
            progressBackgroundColor={isDark ? '#131a2a' : '#ffffff'}
          />
        }
      >
        {/* ══════════ GECE PAZARI SAHNESİ ══════════ */}
        <LinearGradient
          colors={HERO_STOPS}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 12 }]}
        >
          <View style={styles.heroDecorA} pointerEvents="none" />
          <View style={styles.heroDecorB} pointerEvents="none" />
          <View style={styles.heroSparkA} pointerEvents="none">
            <Sparkles size={14} color="#fcd34d" />
          </View>
          <View style={styles.heroSparkB} pointerEvents="none">
            <Star size={10} color="#fcd34d" fill="#fcd34d" />
          </View>
          <View style={styles.heroSparkC} pointerEvents="none">
            <Sparkles size={10} color="#c4b5fd" />
          </View>

          <View style={styles.heroTopBar}>
            <TouchableOpacity
              onPress={handleBack}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Geri dön"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.heroBack}
            >
              <ArrowLeft size={20} color="#ffffff" strokeWidth={2.4} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <TouchableOpacity
              onPress={() => openRewardModal()}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Yeni ödül ekle"
              style={styles.heroAddShell}
            >
              <LinearGradient
                colors={GOLD_STOPS}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroAddInner}
              >
                <Plus size={16} color={GOLD_INK} strokeWidth={2.8} />
                <Text style={styles.heroAddText}>Ödül Ekle</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <View style={styles.heroKickerRow}>
            <Sparkles size={12} color="#fcd34d" />
            <Text style={styles.heroKickerText}>AİLE ÖDÜL PAZARI</Text>
          </View>
          <Text style={styles.heroTitle}>Ödül Marketi</Text>
          <Text style={styles.heroTagline}>Yıldızlarınla ödül kazan!</Text>

          <View style={styles.walletPanel}>
            {childMembers.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.kidRail}
              >
                {childMembers.map((m) => {
                  const active = selectedChild?.id === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      activeOpacity={0.8}
                      onPress={() => setWalletMemberId(m.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`${m.name} yıldız bakiyesini gör`}
                      style={styles.kidItem}
                    >
                      <View style={[styles.kidAvatar, active ? styles.kidAvatarActive : null]}>
                        <Text style={{ fontSize: 19, opacity: active ? 1 : 0.72 }}>
                          {m.avatar || '👦'}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.kidName,
                          {
                            color: active ? '#ffffff' : 'rgba(255,255,255,0.58)',
                            fontWeight: active ? '800' : '600',
                          },
                        ]}
                      >
                        {m.name.split(' ')[0]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}

            <View style={styles.walletMain}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.walletLabel}>
                  {selectedChild
                    ? `${selectedFirstName} · YILDIZ BAKİYESİ`
                    : 'YILDIZ BAKİYESİ'}
                </Text>
                <View style={styles.walletValueRow}>
                  <Text style={styles.walletValue}>
                    {selectedChild ? walletBalance : '—'}
                  </Text>
                  {selectedChild ? (
                    <View style={styles.walletUnit}>
                      <Star size={12} color="#fde047" fill="#fde047" />
                      <Text style={styles.walletUnitText}>yıldız</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <LinearGradient
                colors={GOLD_STOPS}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.walletMedal}
              >
                <Star size={22} color="#78350f" fill="#78350f" />
              </LinearGradient>
            </View>

            <View style={styles.walletStatsRow}>
              <View style={styles.walletStatBox}>
                <Text style={styles.walletStatValue}>{affordableCount}</Text>
                <Text style={styles.walletStatLabel}>alınabilir</Text>
              </View>
              <View style={styles.walletStatBox}>
                <Text style={styles.walletStatValue}>{activeRewards.length}</Text>
                <Text style={styles.walletStatLabel}>aktif ödül</Text>
              </View>
              <View style={styles.walletStatBox}>
                <Text style={styles.walletStatValue}>{pendingClaims.length}</Text>
                <Text style={styles.walletStatLabel}>bekleyen</Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        {/* ══════════ VİTRİN TEZGAHI ══════════ */}
        <View style={[styles.sheet, { backgroundColor: theme.bg }]}>
          <View style={styles.sheetGrip} />
          <View
            style={[
              styles.sheetInner,
              { paddingBottom: Math.max(insets.bottom, 16) + 112 },
            ]}
          >
            {/* ────── MARKET ────── */}
            {activeTab === 'market' ? (
              <View style={{ gap: 14 }}>
                {activeRewards.length === 0 ? (
                  <EmptyPanel
                    icon={<ShoppingBag size={24} color={amberText} />}
                    title="Market boş"
                    description="Sağ üstteki + butonuna basarak veya Yönet sekmesinden yeni ödüller ekleyin."
                    action={
                      <GradientButton
                        title="Ödül Ekle"
                        icon={<Plus size={17} color={GOLD_INK} strokeWidth={2.8} />}
                        onPress={() => openRewardModal()}
                        style={{ paddingHorizontal: 14 }}
                      />
                    }
                  />
                ) : (
                  <>
                    <View style={styles.sectionIntro}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.kickerRow}>
                          <View style={[styles.kickerDot, { backgroundColor: AMBER }]} />
                          <Text style={[styles.kicker, { color: amberText }]}>VİTRİN</Text>
                        </View>
                        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                          Vitrindeki Ödüller
                        </Text>
                        <Text style={[styles.sectionDesc, { color: theme.textMuted }]}>
                          {selectedChild
                            ? `${selectedFirstName} için ${affordableCount} ödül alınabilir`
                            : `${activeRewards.length} ödül seni bekliyor`}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setActiveTab('manage')}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Ödülleri yönet"
                        style={[
                          styles.manageLink,
                          { backgroundColor: amberSoft, borderColor: amberBorder },
                        ]}
                      >
                        <SlidersHorizontal size={13} color={amberText} />
                        <Text style={[styles.manageLinkText, { color: amberText }]}>
                          Yönet
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={{ gap: 14 }}>
                      {activeRewards.map((reward, index) => (
                        <RewardTicket
                          key={reward.id}
                          reward={reward}
                          index={index}
                          child={selectedChild}
                          delay={Math.min(index, 6) * 45}
                          onPress={() => openClaimModal(reward)}
                        />
                      ))}
                    </View>
                  </>
                )}
              </View>
            ) : null}

            {/* ────── BEKLEYEN ────── */}
            {activeTab === 'pending' ? (
              <View style={{ gap: 16 }}>
                {pendingClaims.length === 0 ? (
                  <EmptyPanel
                    icon={<Clock size={24} color={amberText} />}
                    title="Bekleyen talep yok"
                    description="Çocuklar ödül talep ettiğinde burada onayınızı bekler."
                  />
                ) : (
                  <>
                    <View
                      style={[
                        styles.queueSummary,
                        {
                          backgroundColor: isDark ? 'rgba(245,158,11,0.08)' : '#FFF8EC',
                          borderColor: amberBorder,
                        },
                      ]}
                    >
                      <View style={[styles.queueBadge, { backgroundColor: amberSoft }]}>
                        <Hourglass size={20} color={amberText} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.queueCountRow}>
                          <Text style={[styles.queueCount, { color: amberText }]}>
                            {pendingClaims.length}
                          </Text>
                          <Text
                            style={[styles.queueTitle, { color: theme.textPrimary }]}
                            numberOfLines={1}
                          >
                            talep onayını bekliyor
                          </Text>
                        </View>
                        <Text style={[styles.queueDesc, { color: theme.textSecondary }]}>
                          Onayladığında yıldızlar çocuğun bakiyesinden düşülür.
                        </Text>
                      </View>
                    </View>

                    <View style={{ gap: 12 }}>
                      {pendingClaims.map((claim, idx) => (
                        <PendingTicket
                          key={claim.id}
                          claim={claim}
                          avatar={avatarFor(claim)}
                          delay={Math.min(idx, 6) * 50}
                          onApprove={() => {
                            void handleApprove(claim);
                          }}
                          onReject={() => {
                            void handleReject(claim);
                          }}
                        />
                      ))}
                    </View>
                  </>
                )}

                {pastClaims.length > 0 ? (
                  <View style={{ gap: 12, marginTop: 4 }}>
                    <View>
                      <View style={styles.kickerRow}>
                        <History size={12} color={theme.textMuted} />
                        <Text style={[styles.kicker, { color: theme.textMuted }]}>
                          GEÇMİŞ TALEPLER · {pastClaims.length}
                        </Text>
                      </View>
                      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                        Geçmiş Talepler
                      </Text>
                      <Text style={[styles.sectionDesc, { color: theme.textMuted }]}>
                        Son işlenen 5 talep
                      </Text>
                    </View>
                    <View>
                      {pastClaims.map((claim, idx) => (
                        <PastTimelineRow
                          key={claim.id}
                          claim={claim}
                          index={idx}
                          total={pastClaims.length}
                          delay={Math.min(idx, 4) * 40}
                        />
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* ────── YÖNET ────── */}
            {activeTab === 'manage' ? (
              <View style={{ gap: 14 }}>
                <Animated.View entering={FadeInDown.delay(20).springify()}>
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => openRewardModal()}
                    accessibilityRole="button"
                    accessibilityLabel="Yeni ödül ekle"
                  >
                    <LinearGradient
                      colors={GOLD_STOPS}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.createCard}
                    >
                      <View style={styles.createIcon}>
                        <Plus size={20} color="#fcd34d" strokeWidth={2.8} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.createTitle}>Yeni Ödül Ekle</Text>
                        <Text style={styles.createSub}>Markete yeni bir ödül ekle</Text>
                      </View>
                      <View style={styles.createArrow}>
                        <ArrowRight size={17} color={GOLD_INK} strokeWidth={2.6} />
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                </Animated.View>

                {rewardItems.length === 0 ? (
                  <EmptyPanel
                    compact
                    icon={<ShoppingBag size={24} color={amberText} />}
                    title="Henüz ödül eklenmedi"
                    description="Market için ilk ödülünüzü ekleyin."
                  />
                ) : (
                  <>
                    <View style={styles.sectionIntro}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.kickerRow}>
                          <View style={[styles.kickerDot, { backgroundColor: AMBER }]} />
                          <Text style={[styles.kicker, { color: amberText }]}>
                            KATALOG · {rewardItems.length}
                          </Text>
                        </View>
                        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                          Ödül Kataloğu
                        </Text>
                      </View>
                      <Text style={[styles.catalogMeta, { color: theme.textMuted }]}>
                        {activeRewards.length} aktif ·{' '}
                        {rewardItems.length - activeRewards.length} pasif
                      </Text>
                    </View>

                    <View
                      style={styles.grid}
                      onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
                    >
                      {rewardItems.map((reward, idx) => {
                        const inactive = reward.isActive === false;
                        const tk = ticketThemeAt(idx);
                        const tint = isDark ? tk.softDark : tk.soft;
                        const tintBorder = isDark ? tk.borderDark : tk.border;
                        return (
                          <Animated.View
                            key={reward.id}
                            entering={FadeInDown.delay(Math.min(idx, 8) * 40).springify()}
                            style={{ width: tileWidth }}
                          >
                            <View
                              style={[
                                styles.tile,
                                {
                                  backgroundColor: theme.card,
                                  borderColor: inactive
                                    ? isDark
                                      ? 'rgba(255,255,255,0.16)'
                                      : '#CBD5E1'
                                    : theme.cardBorder,
                                  borderStyle: inactive ? 'dashed' : 'solid',
                                  ...cardShadow(isDark),
                                },
                              ]}
                            >
                              <View style={styles.tileTop}>
                                <View
                                  style={[
                                    styles.tileEmoji,
                                    {
                                      backgroundColor: inactive ? theme.cardSubtle : tint,
                                      borderColor: inactive ? theme.cardBorder : tintBorder,
                                    },
                                  ]}
                                >
                                  <Text style={{ fontSize: 23, opacity: inactive ? 0.5 : 1 }}>
                                    {reward.emoji || '🎁'}
                                  </Text>
                                </View>
                                <View
                                  style={[
                                    styles.tileStatus,
                                    {
                                      backgroundColor: inactive
                                        ? isDark
                                          ? 'rgba(148,163,184,0.16)'
                                          : '#F1F5F9'
                                        : emeraldSoft,
                                    },
                                  ]}
                                >
                                  <View
                                    style={[
                                      styles.tileStatusDot,
                                      {
                                        backgroundColor: inactive
                                          ? theme.textMuted
                                          : isDark
                                            ? '#34d399'
                                            : '#059669',
                                      },
                                    ]}
                                  />
                                  <Text
                                    style={[
                                      styles.tileStatusText,
                                      { color: inactive ? theme.textMuted : emeraldText },
                                    ]}
                                  >
                                    {inactive ? 'Pasif' : 'Aktif'}
                                  </Text>
                                </View>
                              </View>

                              <Text
                                numberOfLines={2}
                                style={[
                                  styles.tileTitle,
                                  { color: inactive ? theme.textMuted : theme.textPrimary },
                                ]}
                              >
                                {reward.title}
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={[styles.tileDesc, { color: theme.textMuted }]}
                              >
                                {reward.description || 'Açıklama eklenmedi'}
                              </Text>

                              <View style={styles.tileBottom}>
                                <View
                                  style={styles.tileCost}
                                  accessibilityLabel={`${reward.starCost} yıldız`}
                                >
                                  <Star
                                    size={14}
                                    color={isDark ? '#fbbf24' : '#d97706'}
                                    fill={isDark ? '#fbbf24' : '#d97706'}
                                  />
                                  <Text
                                    style={[
                                      styles.tileCostNum,
                                      { color: inactive ? theme.textMuted : theme.textPrimary },
                                    ]}
                                  >
                                    {reward.starCost}
                                  </Text>
                                </View>
                                <View style={styles.tileActions}>
                                  <TouchableOpacity
                                    onPress={() => openRewardModal(reward)}
                                    activeOpacity={0.75}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${reward.title} ödülünü düzenle`}
                                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                                    style={[styles.tileIconBtn, { backgroundColor: amberSoft }]}
                                  >
                                    <Pencil size={14} color={amberText} />
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => handleDeleteReward(reward)}
                                    activeOpacity={0.75}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${reward.title} ödülünü sil`}
                                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                                    style={[
                                      styles.tileIconBtn,
                                      {
                                        backgroundColor: isDark
                                          ? 'rgba(239,68,68,0.16)'
                                          : '#FEE2E2',
                                      },
                                    ]}
                                  >
                                    <Trash2
                                      size={14}
                                      color={isDark ? '#fca5a5' : '#dc2626'}
                                    />
                                  </TouchableOpacity>
                                </View>
                              </View>
                            </View>
                          </Animated.View>
                        );
                      })}
                    </View>
                  </>
                )}
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>

      {/* ══════════ YÜZEN ALT DOCK ══════════ */}
      <View
        style={[
          styles.dock,
          { width: dockWidth, left: dockLeft, bottom: Math.max(insets.bottom, 12) },
        ]}
      >
        {DOCK_TABS.map(({ key, label, Icon }) => {
          const active = activeTab === key;
          const badge =
            key === 'pending' && pendingClaims.length > 0 ? pendingClaims.length : null;
          return (
            <TouchableOpacity
              key={key}
              activeOpacity={0.85}
              onPress={() => setActiveTab(key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={badge ? `${label}, ${badge} bekleyen` : label}
              style={styles.dockSlot}
            >
              {active ? (
                <LinearGradient
                  colors={GOLD_STOPS}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.dockActive}
                >
                  <Icon size={17} color={GOLD_INK} strokeWidth={2.4} />
                  <Text numberOfLines={1} style={styles.dockLabelActive}>
                    {label}
                  </Text>
                  {badge ? (
                    <View style={styles.dockBadgeActive}>
                      <Text style={styles.dockBadgeActiveText}>{badge}</Text>
                    </View>
                  ) : null}
                </LinearGradient>
              ) : (
                <View style={styles.dockIdle}>
                  <View>
                    <Icon size={18} color="rgba(255,255,255,0.62)" strokeWidth={2.1} />
                    {badge ? (
                      <View style={styles.dockBadge}>
                        <Text style={styles.dockBadgeText}>{badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text numberOfLines={1} style={styles.dockLabel}>
                    {label}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ══════════ ÖDÜL ATÖLYESİ (EKLE / DÜZENLE) ══════════ */}
      <Modal
        visible={showAddModal}
        transparent
        animationType="slide"
        onRequestClose={closeRewardModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetOverlay}
        >
          <Pressable style={{ flex: 1 }} onPress={closeRewardModal} />
          <View
            style={[
              styles.sheetPanel,
              {
                backgroundColor: theme.card,
                borderColor: theme.cardBorder,
                paddingBottom: Math.max(insets.bottom, 20) + 16,
              },
            ]}
          >
            <View
              style={[
                styles.sheetGrip,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1' },
              ]}
            />
            <View style={styles.sheetHead}>
              <LinearGradient
                colors={['#2a1350', '#4c1d95']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.sheetMark}
              >
                <SlidersHorizontal size={18} color="#fcd34d" />
              </LinearGradient>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>
                  {editingReward ? 'Ödülü Düzenle' : 'Yeni Ödül Ekle'}
                </Text>
                <Text
                  style={[styles.sheetSub, { color: theme.textMuted }]}
                  numberOfLines={1}
                >
                  Market kartında görünecek bilgiler
                </Text>
              </View>
              <TouchableOpacity
                onPress={closeRewardModal}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
                style={[styles.sheetClose, { backgroundColor: theme.cardSubtle }]}
              >
                <X size={17} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ flexShrink: 1 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 13, paddingBottom: 4 }}
            >
              <View>
                <Text style={[styles.fieldKicker, { color: theme.textMuted }]}>
                  CANLI ÖNİZLEME
                </Text>
                <View
                  style={[
                    styles.previewTicket,
                    {
                      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#FAFBFD',
                      borderColor: theme.cardBorder,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.previewEmoji,
                      {
                        backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7',
                        borderColor: isDark ? 'rgba(245,158,11,0.32)' : '#FDE68A',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 24 }}>{newEmoji || '🎁'}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.previewTitle,
                        { color: newTitle.trim() ? theme.textPrimary : theme.textMuted },
                      ]}
                    >
                      {newTitle.trim() || 'Ödül adı'}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.previewDesc, { color: theme.textMuted }]}
                    >
                      {newDesc.trim() || 'Kısa bir açıklama ekleyebilirsin'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.previewStub,
                      {
                        backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7',
                        borderColor: isDark ? 'rgba(245,158,11,0.32)' : '#FDE68A',
                      },
                    ]}
                  >
                    <Star size={12} color={amberText} fill={amberText} />
                    <Text style={[styles.previewStubText, { color: amberText }]}>
                      {newCost.trim() ? newCost.trim() : '—'}
                    </Text>
                  </View>
                </View>
              </View>

              <View>
                <Text style={[styles.fieldKicker, { color: theme.textMuted }]}>
                  EMOJİ SEÇ
                </Text>
                <View style={styles.emojiGrid}>
                  {emojiChoices.map((e) => {
                    const active = newEmoji === e;
                    return (
                      <TouchableOpacity
                        key={e}
                        onPress={() => setNewEmoji(e)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={`${e} emojisi`}
                        style={[
                          styles.emojiCell,
                          {
                            backgroundColor: active
                              ? isDark
                                ? 'rgba(245,158,11,0.18)'
                                : '#FEF3C7'
                              : theme.inputBg,
                            borderColor: active ? AMBER : theme.inputBorder,
                            borderWidth: active ? 2 : 1,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 21 }}>{e}</Text>
                        {active ? (
                          <View
                            style={[
                              styles.emojiCheck,
                              { borderColor: theme.card },
                            ]}
                          >
                            <Check size={9} color="#ffffff" strokeWidth={3.4} />
                          </View>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <TextField
                label="Ödül Adı"
                placeholder="Örn: Sinema Bileti"
                value={newTitle}
                onChangeText={setNewTitle}
                icon={<Gift size={16} color={AMBER} />}
              />

              <TextField
                label="Gereken Yıldız Sayısı"
                placeholder="Örn: 30"
                value={newCost}
                onChangeText={setNewCost}
                keyboardType="number-pad"
                icon={<Star size={16} color={AMBER} />}
              />

              <TextField
                label="Açıklama (isteğe bağlı)"
                placeholder="Ödülle ilgili kısa bir açıklama"
                value={newDesc}
                onChangeText={setNewDesc}
              />

              <View
                style={[
                  styles.switchRow,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                    borderColor: theme.cardBorder,
                  },
                ]}
              >
                <View
                  style={[
                    styles.switchIcon,
                    { backgroundColor: newIsActive ? amberSoft : theme.cardSubtle },
                  ]}
                >
                  {newIsActive ? (
                    <Eye size={17} color={amberText} />
                  ) : (
                    <EyeOff size={17} color={theme.textMuted} />
                  )}
                </View>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>
                    Markette göster
                  </Text>
                  <Text style={[styles.switchSub, { color: theme.textMuted }]}>
                    Kapalıysa çocuklar bu ödülü talep edemez.
                  </Text>
                </View>
                <Switch
                  value={newIsActive}
                  onValueChange={setNewIsActive}
                  trackColor={{
                    false: isDark ? 'rgba(255,255,255,0.15)' : '#cbd5e1',
                    true: AMBER,
                  }}
                  thumbColor="#ffffff"
                />
              </View>

              <GradientButton
                title={editingReward ? 'Değişiklikleri Kaydet' : 'Ödülü Ekle'}
                icon={<Check size={18} color={GOLD_INK} strokeWidth={2.8} />}
                onPress={handleAddReward}
                loading={saving}
                loadingTitle="Kaydediliyor..."
                size="lg"
                style={{ marginTop: 4 }}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ══════════ ÖDÜL SİPARİŞİ (TALEP) ══════════ */}
      <Modal
        visible={showClaimModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowClaimModal(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowClaimModal(false)} />
          <View
            style={[
              styles.sheetPanel,
              {
                backgroundColor: theme.card,
                borderColor: theme.cardBorder,
                paddingBottom: Math.max(insets.bottom, 20) + 16,
              },
            ]}
          >
            <View
              style={[
                styles.sheetGrip,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1' },
              ]}
            />
            {selectedReward ? (
              <ScrollView
                style={{ flexShrink: 1 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 14, paddingBottom: 4 }}
              >
                <View style={styles.receiptHead}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={styles.receiptKickerRow}>
                      <ReceiptText size={12} color={amberText} />
                      <Text style={[styles.kicker, { color: amberText }]}>
                        ÖDÜL SİPARİŞİ
                      </Text>
                    </View>
                    <Text style={[styles.receiptHeadTitle, { color: theme.textPrimary }]}>
                      Talebi tamamla
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setShowClaimModal(false)}
                    accessibilityRole="button"
                    accessibilityLabel="Kapat"
                    style={[styles.sheetClose, { backgroundColor: theme.cardSubtle }]}
                  >
                    <X size={17} color={theme.textSecondary} />
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.receipt,
                    {
                      backgroundColor: isDark ? theme.bg : '#FAFBFD',
                      borderColor: theme.cardBorder,
                    },
                  ]}
                >
                  <View style={styles.receiptTop}>
                    <View
                      style={[
                        styles.receiptEmoji,
                        {
                          backgroundColor: isDark
                            ? selectedTicketTheme.softDark
                            : selectedTicketTheme.soft,
                          borderColor: isDark
                            ? selectedTicketTheme.borderDark
                            : selectedTicketTheme.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 34 }}>
                        {selectedReward.emoji || '🎁'}
                      </Text>
                    </View>
                    <Text style={[styles.receiptTitle, { color: theme.textPrimary }]}>
                      {selectedReward.title}
                    </Text>
                    {selectedReward.description ? (
                      <Text style={[styles.receiptDesc, { color: theme.textSecondary }]}>
                        {selectedReward.description}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.receiptPerfWrap}>
                    <View style={styles.receiptPerfRow} pointerEvents="none">
                      {RECEIPT_DOTS.map((d) => (
                        <View
                          key={d}
                          style={[
                            styles.receiptPerfDot,
                            {
                              backgroundColor: isDark
                                ? 'rgba(255,255,255,0.16)'
                                : '#CBD5E1',
                            },
                          ]}
                        />
                      ))}
                    </View>
                    <View
                      pointerEvents="none"
                      style={[
                        styles.receiptNotch,
                        styles.receiptNotchLeft,
                        { backgroundColor: theme.card },
                      ]}
                    />
                    <View
                      pointerEvents="none"
                      style={[
                        styles.receiptNotch,
                        styles.receiptNotchRight,
                        { backgroundColor: theme.card },
                      ]}
                    />
                  </View>

                  <View style={styles.receiptRows}>
                    <View style={styles.receiptRow}>
                      <Text style={[styles.receiptKey, { color: theme.textSecondary }]}>
                        Gereken Yıldız
                      </Text>
                      <Text style={[styles.receiptVal, { color: theme.textPrimary }]}>
                        {selectedReward.starCost} ⭐
                      </Text>
                    </View>
                    <View style={styles.receiptRow}>
                      <Text style={[styles.receiptKey, { color: theme.textSecondary }]}>
                        {claimMember
                          ? `${claimMember.name.split(' ')[0]} Bakiyesi`
                          : 'Çocuk Bakiyesi'}
                      </Text>
                      <Text
                        style={[
                          styles.receiptVal,
                          {
                            color: claimMember
                              ? claimHasEnough
                                ? emeraldText
                                : roseText
                              : theme.textMuted,
                          },
                        ]}
                      >
                        {claimMember ? `${claimBalance} ⭐` : '—'}
                      </Text>
                    </View>
                    <View
                      style={[styles.receiptDivider, { backgroundColor: theme.divider }]}
                    />
                    <View style={styles.receiptRow}>
                      <Text style={[styles.receiptKeyStrong, { color: theme.textPrimary }]}>
                        Talep Sonrası Kalan
                      </Text>
                      <Text
                        style={[
                          styles.receiptValStrong,
                          {
                            color: claimMember
                              ? claimHasEnough
                                ? emeraldText
                                : roseText
                              : theme.textMuted,
                          },
                        ]}
                      >
                        {claimMember ? `${claimAfter} ⭐` : '—'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View>
                  <Text style={[styles.fieldKicker, { color: theme.textMuted }]}>
                    KİM İÇİN TALEP EDİYORSUNUZ?
                  </Text>
                  {childMembers.length === 0 ? (
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: theme.textMuted,
                      }}
                    >
                      Aile üyeleri yükleniyor...
                    </Text>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {childMembers.map((m) => {
                        const balance = m.starBalance ?? 0;
                        const canAfford = balance >= selectedReward.starCost;
                        const active = claimMember?.id === m.id;
                        return (
                          <TouchableOpacity
                            key={m.id}
                            onPress={() => setClaimMember(m)}
                            activeOpacity={0.82}
                            accessibilityRole="button"
                            accessibilityLabel={`${m.name} için talep et`}
                            style={[
                              styles.kidRow,
                              {
                                backgroundColor: active
                                  ? isDark
                                    ? 'rgba(245,158,11,0.12)'
                                    : '#FFFAEE'
                                  : isDark
                                    ? 'rgba(255,255,255,0.03)'
                                    : '#FAFBFD',
                                borderColor: active ? AMBER : theme.cardBorder,
                                borderWidth: active ? 1.5 : 1,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.kidRowAvatar,
                                { backgroundColor: active ? amberSoft : theme.cardSubtle },
                              ]}
                            >
                              <Text style={{ fontSize: 20 }}>{m.avatar || '👦'}</Text>
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text
                                numberOfLines={1}
                                style={[styles.kidRowName, { color: theme.textPrimary }]}
                              >
                                {m.name}
                              </Text>
                              <Text
                                style={[
                                  styles.kidRowBal,
                                  { color: canAfford ? emeraldText : roseText },
                                ]}
                              >
                                {balance} ⭐ {canAfford ? '✓ Yeterli' : '✗ Yetersiz'}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.kidPick,
                                {
                                  backgroundColor: active ? AMBER : 'transparent',
                                  borderColor: active ? AMBER : theme.inputBorder,
                                },
                              ]}
                            >
                              {active ? (
                                <Check size={13} color={GOLD_INK} strokeWidth={3.2} />
                              ) : null}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>

                <View
                  style={[
                    styles.claimNote,
                    {
                      backgroundColor: isDark ? 'rgba(245,158,11,0.10)' : '#FFF8EC',
                      borderColor: amberBorder,
                    },
                  ]}
                >
                  <Sparkles size={13} color={amberText} />
                  <Text
                    style={[
                      styles.claimNoteText,
                      { color: isDark ? '#fcd34d' : '#92400e' },
                    ]}
                  >
                    Talep ebeveyn onayına gönderilir. Onaylandığında yıldızlar
                    bakiyeden düşülür.
                  </Text>
                </View>

                <GradientButton
                  title="Talep Gönder (Onay Gerekir)"
                  icon={<Check size={18} color={GOLD_INK} strokeWidth={2.8} />}
                  loading={saving}
                  loadingTitle="Gönderiliyor..."
                  disabled={!claimMember}
                  onPress={handleClaim}
                  size="lg"
                />
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  /* ── GradientButton ── */
  gradBtnInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
  },

  /* ── Hero (gece pazarı sahnesi) ── */
  hero: {
    paddingHorizontal: 18,
    paddingBottom: 54,
    overflow: 'hidden',
  },
  heroDecorA: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(251,191,36,0.10)',
  },
  heroDecorB: {
    position: 'absolute',
    bottom: -90,
    left: -80,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(139,92,246,0.20)',
  },
  heroSparkA: {
    position: 'absolute',
    top: 92,
    right: 74,
    opacity: 0.75,
  },
  heroSparkB: {
    position: 'absolute',
    top: 46,
    right: 150,
    opacity: 0.55,
  },
  heroSparkC: {
    position: 'absolute',
    top: 118,
    left: 26,
    opacity: 0.45,
  },
  heroTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroBack: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  heroAddShell: {
    borderRadius: 999,
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  heroAddInner: {
    height: 40,
    paddingHorizontal: 13,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroAddText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.1,
    color: GOLD_INK,
  },
  heroKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 20,
  },
  heroKickerText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: '#fcd34d',
  },
  heroTitle: {
    fontSize: 29,
    lineHeight: 34,
    fontWeight: '900',
    letterSpacing: -0.9,
    color: '#ffffff',
    marginTop: 6,
  },
  heroTagline: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.68)',
    marginTop: 4,
  },

  /* ── Cüzdan paneli ── */
  walletPanel: {
    marginTop: 20,
    borderRadius: 24,
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
  },
  kidRail: {
    gap: 14,
    paddingRight: 8,
    paddingBottom: 12,
  },
  kidItem: {
    width: 56,
    alignItems: 'center',
    gap: 4,
  },
  kidAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  kidAvatarActive: {
    borderColor: '#fcd34d',
    backgroundColor: 'rgba(252,211,77,0.20)',
  },
  kidName: {
    fontSize: 10.5,
    maxWidth: 56,
    textAlign: 'center',
  },
  walletMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  walletLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: 'rgba(255,255,255,0.68)',
  },
  walletValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  walletValue: {
    fontSize: 46,
    lineHeight: 52,
    fontWeight: '900',
    letterSpacing: -1.6,
    color: '#ffffff',
  },
  walletUnit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  walletUnitText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  walletMedal: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  walletStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  walletStatBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  walletStatValue: {
    fontSize: 16.5,
    fontWeight: '900',
    letterSpacing: -0.3,
    color: '#ffffff',
  },
  walletStatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.62)',
    marginTop: 1,
  },

  /* ── Sheet (vitrin tezgahı) ── */
  sheet: {
    marginTop: -26,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 10,
    minHeight: 380,
  },
  sheetGrip: {
    alignSelf: 'center',
    width: 42,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: 'rgba(148,163,184,0.45)',
    marginBottom: 4,
  },
  sheetInner: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 16,
  },

  /* ── Yüzen alt dock ── */
  dock: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 6,
    borderRadius: 26,
    backgroundColor: DOCK_BG,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 12,
  },
  dockSlot: {
    flex: 1,
  },
  dockActive: {
    height: 50,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  dockIdle: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  dockLabelActive: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: -0.1,
    color: GOLD_INK,
  },
  dockLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.62)',
  },
  dockBadge: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f43f5e',
  },
  dockBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  dockBadgeActive: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GOLD_INK,
  },
  dockBadgeActiveText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#fde68a',
  },

  /* ── Bölüm başlıkları ── */
  sectionIntro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  kickerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  kicker: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  sectionDesc: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  manageLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  manageLinkText: {
    fontSize: 12,
    fontWeight: '800',
  },

  /* ── Market bileti (kupon) ── */
  ticketShell: {
    borderRadius: 22,
  },
  ticketCard: {
    flexDirection: 'row',
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  ticketBody: {
    flex: 1,
    minWidth: 0,
    padding: 14,
    gap: 12,
  },
  ticketTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  ticketEmoji: {
    width: 54,
    height: 54,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  ticketTitle: {
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  ticketDesc: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '600',
    marginTop: 3,
  },
  ticketProgress: {
    gap: 7,
  },
  ticketStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ticketDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  ticketStatusText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '800',
  },
  ticketRatio: {
    fontSize: 11,
    fontWeight: '800',
  },
  ticketStub: {
    width: 94,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  perfColumn: {
    position: 'absolute',
    left: -4,
    top: 0,
    bottom: 0,
    width: 8,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 14,
  },
  perfDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  stubNotch: {
    position: 'absolute',
    left: -11,
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  stubNotchTop: {
    top: -11,
  },
  stubNotchBottom: {
    bottom: -11,
  },
  stubContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  stubCost: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  stubLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  stubGo: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
  },

  /* ── Boş durum paneli ── */
  emptyPanel: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingHorizontal: 22,
  },
  emptyHalo: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 290,
  },

  /* ── Onay kuyruğu özeti ── */
  queueSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
  },
  queueBadge: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  queueCount: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '900',
    letterSpacing: -1,
  },
  queueTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  queueDesc: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
    marginTop: 3,
  },

  /* ── Bekleyen talep kartı ── */
  claimShell: {
    borderRadius: 22,
  },
  claimCard: {
    flexDirection: 'row',
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  claimSpine: {
    width: 5,
  },
  claimBody: {
    flex: 1,
    minWidth: 0,
    padding: 13,
    gap: 11,
  },
  claimTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  claimEmoji: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  claimTitle: {
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  claimCostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  claimCostText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  claimMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 9,
    paddingRight: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  claimAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  claimMember: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  claimDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  claimDate: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  claimActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  rejectBtn: {
    flex: 1,
    height: 42,
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rejectText: {
    fontSize: 12.5,
    fontWeight: '800',
  },

  /* ── Geçmiş talepler zaman tüneli ── */
  pastRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  pastRail: {
    width: 34,
    alignItems: 'center',
    position: 'relative',
  },
  pastLine: {
    position: 'absolute',
    left: 16,
    width: 2,
    borderRadius: 1,
  },
  pastDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    marginTop: 16,
    zIndex: 1,
  },
  pastCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 62,
    padding: 10,
    paddingRight: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginLeft: 2,
  },
  pastEmoji: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  pastSub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  pastPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  pastPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },

  /* ── Yönet: oluşturma kartı & katalog ızgarası ── */
  createCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
    elevation: 6,
  },
  createIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GOLD_INK,
  },
  createTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
    color: GOLD_INK,
  },
  createSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b2f06',
    marginTop: 2,
  },
  createArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(59,21,3,0.14)',
  },
  catalogMeta: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tile: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  tileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  tileEmoji: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  tileStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tileStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tileStatusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  tileTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
    minHeight: 36,
  },
  tileDesc: {
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 15,
    marginTop: -3,
  },
  tileBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 2,
  },
  tileCost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tileCostNum: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  tileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tileIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── Alt sayfa (sheet) iskeleti ── */
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(8,6,20,0.62)',
  },
  sheetPanel: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '92%',
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 14,
  },
  sheetMark: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sheetSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  sheetClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldKicker: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginLeft: 2,
    marginBottom: 8,
  },

  /* ── Ödül atölyesi: canlı önizleme, emoji ızgarası, anahtar ── */
  previewTicket: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 18,
    borderWidth: 1,
  },
  previewEmoji: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  previewTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  previewDesc: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  previewStub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  previewStubText: {
    fontSize: 13,
    fontWeight: '900',
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emojiCell: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  emojiCheck: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#047857',
    borderWidth: 1.5,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderRadius: 18,
    borderWidth: 1,
  },
  switchIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  switchSub: {
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
    marginTop: 2,
  },

  /* ── Ödül siparişi (fiş) ── */
  receiptHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  receiptKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  receiptHeadTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  receipt: {
    borderRadius: 24,
    borderWidth: 1,
    paddingTop: 18,
    paddingBottom: 14,
    overflow: 'hidden',
  },
  receiptTop: {
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  receiptEmoji: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: 10,
  },
  receiptTitle: {
    fontSize: 17.5,
    lineHeight: 22,
    fontWeight: '900',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  receiptDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 5,
  },
  receiptPerfWrap: {
    height: 18,
    justifyContent: 'center',
    marginVertical: 8,
    position: 'relative',
  },
  receiptPerfRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  receiptPerfDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  receiptNotch: {
    position: 'absolute',
    top: -1,
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  receiptNotchLeft: {
    left: -10,
  },
  receiptNotchRight: {
    right: -10,
  },
  receiptRows: {
    gap: 9,
    paddingHorizontal: 16,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  receiptKey: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  receiptVal: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  receiptKeyStrong: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  receiptValStrong: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  receiptDivider: {
    height: 1,
    marginVertical: 2,
  },

  /* ── Sipariş: çocuk seçimi & not ── */
  kidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 10,
    paddingRight: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  kidRowAvatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kidRowName: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  kidRowBal: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  kidPick: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  claimNoteText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
});
