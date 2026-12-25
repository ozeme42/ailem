"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  ArrowLeft, Star, Plus, Minus, Settings, Gift, Printer, 
  Trash2, Edit3, RotateCcw, Target, Award, Sparkles, CheckCircle2, 
  AlertCircle, History, ShoppingBag, ChevronRight, X, Store, Search, ArrowUp, ArrowDown
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { 
  FamilyMember, BehaviorRecord, FamilyRewardSettings, DEFAULT_REWARD_SETTINGS, 
  DEFAULT_POSITIVE_BEHAVIORS, DEFAULT_NEGATIVE_BEHAVIORS, BehaviorOption, getLevelInfo,
  RewardItem, RewardClaim, StickerRecord, DEFAULT_STICKER_SHOP_CATALOG,
  getShopStickerPrice, ShopSticker, EarnedSticker
} from '@/lib/data';
import { 
  addBehaviorRecord, onBehaviorRecordsUpdate, onRewardSettingsUpdate, 
  saveFamilyRewardSettings, awardSticker, awardBigReward, removeSticker, 
  addOrUpdateBehaviorOption, deleteBehaviorOption, saveMemberRewardTarget, deleteBehaviorRecord,
  onRewardItemsUpdate, addRewardItem, updateRewardItem, deleteRewardItem,
  onRewardClaimsUpdate, claimReward, approveRewardClaim, rejectRewardClaim,
  onStickerRecordsUpdate, addOrUpdateCustomShopSticker, deleteCustomShopSticker
} from '@/lib/dataService';
import { printRewardChartOnWeb } from '@/lib/printRewardChart';
import { PageHeader } from '@/components/page-header';
import { cn } from '@/lib/utils';

const MEMBER_GRADIENTS = [
  'from-pink-500 to-rose-500',
  'from-teal-400 to-emerald-500',
  'from-purple-500 to-indigo-500',
  'from-amber-400 to-orange-500',
  'from-blue-400 to-cyan-500',
  'from-fuchsia-500 to-purple-600',
];

const SHOP_CATEGORIES: { id: 'all' | ShopSticker['category']; label: string; emoji: string }[] = [
  { id: 'all', label: 'Tümü', emoji: '✨' },
  { id: 'islamic', label: 'İslami Değerler', emoji: '🕌' },
  { id: 'animals', label: 'Hayvanlar', emoji: '🦁' },
  { id: 'space', label: 'Uzay & Doğa', emoji: '🚀' },
  { id: 'heroes', label: 'Kahraman & Spor', emoji: '🏆' },
  { id: 'games', label: 'Oyun & Hobi', emoji: '🎮' },
  { id: 'treats', label: 'Tatlı & İkram', emoji: '🍦' },
  { id: 'custom', label: 'Özel Etiketler', emoji: '🎨' },
];

function StickerGrid({ count, max, emoji, collection }: { count: number; max: number; emoji: string; collection?: EarnedSticker[] }) {
  const displaySlots = Math.min(Math.max(max, count, 1), 20);
  return (
    <div className="flex flex-wrap gap-1.5 py-2">
      {Array.from({ length: displaySlots }).map((_, i) => {
        const isEarned = i < count;
        const earnedItem = isEarned ? collection?.[i] : undefined;
        return (
          <div
            key={i}
            title={earnedItem ? `${earnedItem.emoji} ${earnedItem.name}` : isEarned ? 'Etiket' : `Slot ${i + 1}`}
            className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold transition-all border",
              isEarned
                ? "bg-amber-100 dark:bg-amber-500/20 border-amber-300 dark:border-amber-500/40 text-amber-600 dark:text-amber-300 shadow-sm scale-105"
                : "bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 text-xs"
            )}
          >
            {isEarned ? (earnedItem?.emoji || emoji) : i + 1}
          </div>
        );
      })}
    </div>
  );
}

export default function RewardsPage() {
  const { user, familyId, familyMembers } = useAuth();
  const { toast } = useToast();

  const [settings, setSettings] = useState<FamilyRewardSettings>(DEFAULT_REWARD_SETTINGS);
  const [behaviorRecords, setBehaviorRecords] = useState<BehaviorRecord[]>([]);
  const [stickerRecords, setStickerRecords] = useState<StickerRecord[]>([]);
  const [rewardItems, setRewardItems] = useState<RewardItem[]>([]);
  const [claims, setClaims] = useState<RewardClaim[]>([]);
  const [activeTab, setActiveTab] = useState<'board' | 'shop' | 'market' | 'pending'>('board');
  const [historyTab, setHistoryTab] = useState<'stars' | 'stickers'>('stars');

  // Sticker Shop States
  const [shopMemberId, setShopMemberId] = useState<string>('');
  const [shopPurchaseMode, setShopPurchaseMode] = useState<'stars' | 'gift'>('stars');
  const [shopCategory, setShopCategory] = useState<'all' | ShopSticker['category']>('all');
  const [shopSearch, setShopSearch] = useState('');
  const [showAddCustomStickerModal, setShowAddCustomStickerModal] = useState(false);
  const [customStickerEmoji, setCustomStickerEmoji] = useState('🦄');
  const [customStickerName, setCustomStickerName] = useState('');
  const [customStickerCost, setCustomStickerCost] = useState('20');
  const [isBuyingStickerId, setIsBuyingStickerId] = useState<string | null>(null);

  // Modals
  const [showSettings, setShowSettings] = useState(false);
  const [showAddBehavior, setShowAddBehavior] = useState(false);
  const [showMemberTarget, setShowMemberTarget] = useState(false);
  const [showManageBehaviors, setShowManageBehaviors] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showRemoveStickerModal, setShowRemoveStickerModal] = useState(false);
  const [removingStickerMember, setRemovingStickerMember] = useState<FamilyMember | null>(null);
  const [removeStickerCount, setRemoveStickerCount] = useState(1);
  const [refundStarsOnRemove, setRefundStarsOnRemove] = useState(false);
  const [removeStickerNote, setRemoveStickerNote] = useState('');
  const [showAddReward, setShowAddReward] = useState(false);
  const [editingReward, setEditingReward] = useState<RewardItem | null>(null);
  const [rewardTitleInput, setRewardTitleInput] = useState('');
  const [rewardCostInput, setRewardCostInput] = useState('10');
  const [rewardEmojiInput, setRewardEmojiInput] = useState('🎁');
  const [rewardDescInput, setRewardDescInput] = useState('');
  const [rewardActiveInput, setRewardActiveInput] = useState(true);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimingReward, setClaimingReward] = useState<RewardItem | null>(null);
  const [claimingMemberId, setClaimingMemberId] = useState('');

  // Selected State
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [behaviorType, setBehaviorType] = useState<'positive' | 'negative'>('positive');

  // Form Inputs
  const [customTitle, setCustomTitle] = useState('');
  const [customStars, setCustomStars] = useState('2');
  const [customEmoji, setCustomEmoji] = useState('⭐');

  // Member Target Form
  const [targetTitle, setTargetTitle] = useState('');
  const [targetEmoji, setTargetEmoji] = useState('🎁');
  const [targetStickers, setTargetStickers] = useState('10');

  // Preset Form
  const [presetTitle, setPresetTitle] = useState('');
  const [presetEmoji, setPresetEmoji] = useState('🌟');
  const [presetStars, setPresetStars] = useState('2');
  const [presetType, setPresetType] = useState<'positive' | 'negative'>('positive');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [managePresetTab, setManagePresetTab] = useState<'all' | 'positive' | 'negative'>('all');

  // Settings Form
  const [starsPerStickerInput, setStarsPerStickerInput] = useState('20');
  const [stickersPerBigRewardInput, setStickersPerBigRewardInput] = useState('10');
  const [stickerEmojiInput, setStickerEmojiInput] = useState('🌟');
  const [bigRewardTitleInput, setBigRewardTitleInput] = useState('Özel Hedef / Oyuncak');

  useEffect(() => {
    if (!familyId) return;
    const unsubSettings = onRewardSettingsUpdate(familyId, (newSettings) => {
      setSettings(newSettings);
      setStarsPerStickerInput(String(newSettings.starsPerSticker || 20));
      setStickersPerBigRewardInput(String(newSettings.stickersPerBigReward || 10));
      setStickerEmojiInput(newSettings.stickerEmoji || '🌟');
      setBigRewardTitleInput(newSettings.bigRewardTitle || 'Özel Hedef');
    });

    const unsubRecords = onBehaviorRecordsUpdate(familyId, setBehaviorRecords);
    const unsubStickers = onStickerRecordsUpdate(familyId, setStickerRecords);
    const unsubItems = onRewardItemsUpdate(familyId, setRewardItems);
    const unsubClaims = onRewardClaimsUpdate(familyId, setClaims);
    return () => {
      unsubSettings();
      unsubRecords();
      unsubStickers();
      unsubItems();
      unsubClaims();
    };
  }, [familyId]);

  const pendingClaims = useMemo(() => claims.filter((c) => c.status === 'pending'), [claims]);

  const openAddRewardModal = (item?: RewardItem) => {
    if (item) {
      setEditingReward(item);
      setRewardTitleInput(item.title);
      setRewardCostInput(String(item.starCost));
      setRewardEmojiInput(item.emoji);
      setRewardDescInput(item.description || '');
      setRewardActiveInput(item.isActive !== false);
    } else {
      setEditingReward(null);
      setRewardTitleInput('');
      setRewardCostInput('10');
      setRewardEmojiInput('🎁');
      setRewardDescInput('');
      setRewardActiveInput(true);
    }
    setShowAddReward(true);
  };

  const handleSaveRewardItem = async () => {
    if (!familyId || !rewardTitleInput.trim()) return;
    try {
      const payload = {
        familyId,
        title: rewardTitleInput.trim(),
        starCost: Math.max(1, parseInt(rewardCostInput) || 10),
        emoji: rewardEmojiInput.trim() || '🎁',
        description: rewardDescInput.trim() || undefined,
        isActive: rewardActiveInput,
      };
      if (editingReward) {
        await updateRewardItem(editingReward.id, payload);
        toast({ title: 'Ödül güncellendi ✅' });
      } else {
        await addRewardItem(payload);
        toast({ title: 'Ödül markete eklendi! 🛍️' });
      }
      setShowAddReward(false);
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const handleClaimSubmit = async () => {
    if (!familyId || !claimingReward) return;
    const member = childMembers.find((m) => m.id === claimingMemberId) || childMembers[0];
    if (!member) return;
    const balance = member.starBalance ?? 0;
    if (balance < claimingReward.starCost) {
      toast({ title: 'Yetersiz Yıldız ⭐', description: `${member.name} için ${claimingReward.starCost} ⭐ gerekiyor (Mevcut: ${balance} ⭐).`, variant: 'destructive' });
      return;
    }
    try {
      await claimReward(familyId, member.id, member.name, claimingReward);
      setShowClaimModal(false);
      toast({ title: '🎉 Talep Gönderildi!', description: `${member.name} için "${claimingReward.title}" talebi ebeveyn onayına sunuldu.` });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const childMembers = useMemo(() => {
    const children = familyMembers.filter((m) => m.role.includes('Çocuk'));
    return children.length > 0 ? children : familyMembers;
  }, [familyMembers]);

  const allPresets = useMemo(() => {
    if (settings.customBehaviors && settings.customBehaviors.length > 0) {
      return settings.customBehaviors;
    }
    return [
      ...DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({ id: `pos_${i}`, ...b, type: 'positive' as const })),
      ...DEFAULT_NEGATIVE_BEHAVIORS.map((b, i) => ({ id: `neg_${i}`, ...b, type: 'negative' as const })),
    ];
  }, [settings.customBehaviors]);

  const openAddBehaviorModal = (member: FamilyMember, type: 'positive' | 'negative') => {
    setSelectedMember(member);
    setBehaviorType(type);
    setCustomTitle('');
    setCustomStars(type === 'positive' ? '2' : '1');
    setCustomEmoji(type === 'positive' ? '⭐' : '⚠️');
    setShowAddBehavior(true);
  };

  const openMemberTargetModal = (member: FamilyMember) => {
    setSelectedMember(member);
    const existing = settings.memberTargets?.[member.id];
    setTargetTitle(existing?.bigRewardTitle || settings.bigRewardTitle || 'Büyük Ödül');
    setTargetEmoji(existing?.bigRewardEmoji || settings.bigRewardEmoji || '🎁');
    setTargetStickers(String(existing?.stickersPerBigReward || settings.stickersPerBigReward || 10));
    setShowMemberTarget(true);
  };

  const handleSaveMemberTarget = async () => {
    if (!familyId || !selectedMember) return;
    try {
      await saveMemberRewardTarget(familyId, selectedMember.id, {
        bigRewardTitle: targetTitle.trim() || 'Büyük Ödül',
        bigRewardEmoji: targetEmoji.trim() || '🎁',
        stickersPerBigReward: parseInt(targetStickers) || 10,
      });
      setShowMemberTarget(false);
      toast({ title: 'Hedef Kaydedildi', description: `${selectedMember.name} için özel hedef güncellendi.` });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const handleRecordBehavior = async (title: string, emoji: string, stars: number) => {
    if (!familyId || !selectedMember) return;
    try {
      await addBehaviorRecord(familyId, {
        familyId,
        memberId: selectedMember.id,
        memberName: selectedMember.name,
        title,
        emoji,
        stars,
        type: behaviorType,
        createdBy: user?.name || 'Ebeveyn',
      });
      setShowAddBehavior(false);
      toast({
        title: behaviorType === 'positive' ? `+${stars} Yıldız Kazandırıldı! ⭐` : `-${stars} Yıldız Düşüldü!`,
        description: `${selectedMember.name} için "${title}" davranışı kaydedildi.`,
      });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const handleAwardStickerDirect = async (member: FamilyMember, deductStars: boolean = true, picked?: { emoji: string; name: string }, customCost?: number) => {
    if (!familyId) return;
    const cost = customCost ?? Math.max(1, Number(settings.starsPerSticker) || 20);
    try {
      await awardSticker(familyId, member.id, member.name, cost, 1, user?.name || 'Ebeveyn', undefined, deductStars, picked);
      const label = picked ? `${picked.emoji} ${picked.name}` : '1 etiket';
      toast({
        title: `Etiket Eklendi! ${picked?.emoji || '🌟'}`,
        description: deductStars
          ? `${member.name}, ${cost} yıldızla ${label} aldı!`
          : `${member.name} koleksiyonuna ${label} eklendi!`,
      });
    } catch (err: any) {
      toast({ title: 'İşlem Başarısız', description: err?.message, variant: 'destructive' });
    }
  };

  const openStickerShopForMember = (member: FamilyMember, mode: 'stars' | 'gift' = 'stars') => {
    setShopMemberId(member.id);
    setShopPurchaseMode(mode);
    setActiveTab('shop');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const allShopStickers = useMemo(() => {
    const customList = settings.customShopStickers || [];
    return [...customList, ...DEFAULT_STICKER_SHOP_CATALOG];
  }, [settings.customShopStickers]);

  const filteredShopStickers = useMemo(() => {
    const q = shopSearch.trim().toLowerCase();
    return allShopStickers.filter((s) => {
      if (shopCategory !== 'all' && s.category !== shopCategory) return false;
      if (q && !`${s.name} ${s.emoji}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allShopStickers, shopCategory, shopSearch]);

  const selectedShopMember = useMemo(() => {
    return childMembers.find((m) => m.id === shopMemberId) || childMembers[0] || null;
  }, [childMembers, shopMemberId]);

  const handleBuyShopSticker = async (sticker: ShopSticker) => {
    if (!familyId || !selectedShopMember || isBuyingStickerId) return;
    const cost = getShopStickerPrice(sticker, settings.starsPerSticker);
    const deductStars = shopPurchaseMode === 'stars';
    setIsBuyingStickerId(sticker.id);
    try {
      await handleAwardStickerDirect(
        selectedShopMember,
        deductStars,
        { emoji: sticker.emoji, name: sticker.name },
        cost
      );
    } finally {
      setIsBuyingStickerId(null);
    }
  };

  const handleSaveCustomShopSticker = async () => {
    if (!familyId || !customStickerName.trim()) return;
    try {
      await addOrUpdateCustomShopSticker(familyId, {
        id: `custom_st_${Date.now()}`,
        emoji: customStickerEmoji.trim() || '🌟',
        name: customStickerName.trim(),
        category: 'custom',
        starCost: Math.max(1, parseInt(customStickerCost, 10) || 20),
      });
      setCustomStickerName('');
      setCustomStickerEmoji('🦄');
      setCustomStickerCost('20');
      setShowAddCustomStickerModal(false);
      setShopCategory('all');
      toast({ title: 'Özel Etiket Dükkana Eklendi! ✨' });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const openRemoveStickerModal = (member: FamilyMember) => {
    if ((member.stickerBalance ?? 0) <= 0) {
      toast({ title: 'Etiket Yok', description: `${member.name} için geri alınacak etiket bulunmuyor.`, variant: 'destructive' });
      return;
    }
    setRemovingStickerMember(member);
    setRemoveStickerCount(1);
    setRefundStarsOnRemove(false);
    setRemoveStickerNote('');
    setShowRemoveStickerModal(true);
  };

  const handleConfirmRemoveSticker = async () => {
    if (!familyId || !removingStickerMember) return;
    const count = Math.max(1, Math.min(removeStickerCount, removingStickerMember.stickerBalance ?? 1));
    const refundStars = refundStarsOnRemove ? count * Math.max(1, Number(settings.starsPerSticker) || 20) : 0;
    try {
      await removeSticker(
        familyId,
        removingStickerMember.id,
        removingStickerMember.name,
        count,
        user?.name || 'Ebeveyn',
        refundStars,
        removeStickerNote.trim() || undefined
      );
      setShowRemoveStickerModal(false);
      toast({
        title: 'Etiket Geri Alındı',
        description: refundStars > 0
          ? `${removingStickerMember.name} için ${count} etiket geri alındı (+${refundStars} ⭐ iade edildi).`
          : `${removingStickerMember.name} için ${count} etiket geri alındı.`,
      });
    } catch (err: any) {
      toast({ title: 'İşlem Başarısız', description: err?.message, variant: 'destructive' });
    }
  };

  const handleAwardBigReward = async (member: FamilyMember) => {
    if (!familyId) return;
    const target = settings.memberTargets?.[member.id];
    const stickersNeeded = target?.stickersPerBigReward || settings.stickersPerBigReward;
    const rewardTitle = target?.bigRewardTitle || settings.bigRewardTitle;

    try {
      await awardBigReward(familyId, member.id, member.name, stickersNeeded, user?.name || 'Ebeveyn', rewardTitle);
      toast({ title: '🎉 TEBRİKLER! BÜYÜK ÖDÜL!', description: `${member.name} "${rewardTitle}" ödülünü kazandı!` });
    } catch (err: any) {
      toast({ title: 'İşlem Başarısız', description: err?.message, variant: 'destructive' });
    }
  };

  const handlePrintChart = (member: FamilyMember) => {
    printRewardChartOnWeb(member, settings, allPresets);
  };

  const handleSaveSettings = async () => {
    if (!familyId) return;
    try {
      await saveFamilyRewardSettings(familyId, {
        starsPerSticker: parseInt(starsPerStickerInput) || 20,
        stickersPerBigReward: parseInt(stickersPerBigRewardInput) || 10,
        stickerEmoji: stickerEmojiInput.trim() || '🌟',
        bigRewardTitle: bigRewardTitleInput.trim() || 'Büyük Ödül',
      });
      setShowSettings(false);
      toast({ title: 'Ayarlar Güncellendi', description: 'Ödül sistemi ayarları başarıyla kaydedildi.' });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const handleSavePreset = async () => {
    if (!familyId || !presetTitle.trim()) return;
    try {
      const option: BehaviorOption = {
        id: editingPresetId || `custom_${Date.now()}`,
        title: presetTitle.trim(),
        emoji: presetEmoji.trim() || (presetType === 'positive' ? '⭐' : '😤'),
        stars: Math.max(1, parseInt(presetStars) || 1),
        type: presetType,
      };
      await addOrUpdateBehaviorOption(familyId, option);
      const wasEditing = !!editingPresetId;
      setEditingPresetId(null);
      setPresetTitle('');
      setPresetEmoji('🌟');
      setPresetStars('2');
      toast({ title: wasEditing ? `"${option.title}" güncellendi` : 'Hazır Davranış Eklendi' });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const handleEditPreset = (preset: BehaviorOption) => {
    setEditingPresetId(preset.id);
    setPresetTitle(preset.title);
    setPresetEmoji(preset.emoji);
    setPresetStars(String(preset.stars));
    setPresetType(preset.type);
    setManagePresetTab(preset.type);
  };

  const handleCancelEditPreset = () => {
    setEditingPresetId(null);
    setPresetTitle('');
    setPresetEmoji('🌟');
    setPresetStars('2');
  };

  const handleReorderPreset = async (presetId: string, direction: 'up' | 'down') => {
    if (!familyId) return;
    const index = allPresets.findIndex((p) => p.id === presetId);
    if (index < 0) return;
    const next = [...allPresets];
    if (direction === 'up' && index > 0) {
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
    } else if (direction === 'down' && index < next.length - 1) {
      [next[index + 1], next[index]] = [next[index], next[index + 1]];
    } else {
      return;
    }
    try {
      await saveFamilyRewardSettings(familyId, { customBehaviors: next });
    } catch (err: any) {
      toast({ title: 'Sıralama güncellenemedi', description: err?.message, variant: 'destructive' });
    }
  };

  const handleResetPresetsToDefault = async () => {
    if (!familyId) return;
    if (!window.confirm('Hazır davranış listesi varsayılana sıfırlansın mı?')) return;
    const defaults: BehaviorOption[] = [
      ...DEFAULT_POSITIVE_BEHAVIORS.map((b, i) => ({ id: `pos_${i}`, ...b, type: 'positive' as const })),
      ...DEFAULT_NEGATIVE_BEHAVIORS.map((b, i) => ({ id: `neg_${i}`, ...b, type: 'negative' as const })),
    ];
    try {
      await saveFamilyRewardSettings(familyId, { customBehaviors: defaults });
      handleCancelEditPreset();
      toast({ title: 'Varsayılan şablonlar yüklendi' });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const handleDeletePreset = async (optionId: string) => {
    if (!familyId) return;
    try {
      await deleteBehaviorOption(familyId, optionId);
      if (editingPresetId === optionId) handleCancelEditPreset();
      toast({ title: 'Davranış Silindi' });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const handleQuickAddBehavior = async (member: FamilyMember, opt: BehaviorOption) => {
    if (!familyId) return;
    try {
      await addBehaviorRecord(familyId, {
        familyId,
        memberId: member.id,
        memberName: member.name,
        title: opt.title,
        emoji: opt.emoji,
        stars: opt.stars,
        type: opt.type,
        createdBy: user?.name || 'Ebeveyn',
      });
      toast({
        title: opt.type === 'positive' ? `+${opt.stars} Yıldız Verildi` : `-${opt.stars} Yıldız Düşüldü`,
        description: `${member.name} · ${opt.emoji} ${opt.title}`,
      });
    } catch (err: any) {
      toast({ title: 'Hata', description: err?.message, variant: 'destructive' });
    }
  };

  const totalFamilyStars = childMembers.reduce((sum, m) => sum + (m.starBalance ?? 0), 0);
  const totalFamilyStickers = childMembers.reduce((sum, m) => sum + (m.stickerBalance ?? 0), 0);
  const totalFamilyBigRewards = childMembers.reduce((sum, m) => sum + (m.totalBigRewardsEarned ?? 0), 0);
  const positivePresets = allPresets.filter((p) => p.type === 'positive').slice(0, 4);

  const ACCENT_BARS = [
    'from-indigo-500 via-violet-500 to-fuchsia-500',
    'from-emerald-500 via-teal-500 to-cyan-500',
    'from-amber-500 via-orange-500 to-rose-500',
    'from-sky-500 via-blue-500 to-indigo-500',
    'from-pink-500 via-rose-500 to-orange-400',
  ];

  const AVATAR_TONES = [
    'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200 border-indigo-200/70 dark:border-indigo-500/30',
    'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200 border-emerald-200/70 dark:border-emerald-500/30',
    'bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200 border-amber-200/70 dark:border-amber-500/30',
    'bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200 border-sky-200/70 dark:border-sky-500/30',
    'bg-pink-500/12 text-pink-700 dark:bg-pink-500/20 dark:text-pink-200 border-pink-200/70 dark:border-pink-500/30',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 pt-4 md:pt-6 pb-28 md:pb-16 space-y-6 font-sans">
      {/* ── CLEAN MODERN HERO ── */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#090d16] via-[#1b1947] to-[#4f46e5] p-6 sm:p-8 text-white shadow-xl border border-white/10">
        <div className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-violet-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-60 w-60 rounded-full bg-amber-400/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-indigo-100">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {Math.max(1, Number(settings.starsPerSticker) || 20)}⭐ → 1 {settings.stickerEmoji || '🌟'} → {settings.stickersPerBigReward} {settings.stickerEmoji || '🌟'} → {settings.bigRewardTitle}
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              Davranış &amp; Ödül Merkezi
            </h1>
            <p className="text-sm text-indigo-100/80 max-w-xl font-medium">
              Güzel davranışları tek tıkla ödüllendir, etiket albümünü doldur ve büyük hedefleri takip et.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              onClick={() => openAddRewardModal()}
              className="rounded-xl bg-white text-slate-900 hover:bg-indigo-50 font-black h-10 px-4 shadow-md"
            >
              <Plus className="w-4 h-4 mr-1.5 text-indigo-600" /> Ödül Ekle
            </Button>
            <Button
              onClick={() => setShowManageBehaviors(true)}
              className="rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/15 font-bold h-10 px-3.5 backdrop-blur-md"
            >
              <Edit3 className="w-4 h-4 mr-1.5" /> Şablonlar
            </Button>
            <Button
              onClick={() => setShowHistory(true)}
              className="rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/15 font-bold h-10 px-3.5 backdrop-blur-md"
            >
              <History className="w-4 h-4 mr-1.5" /> Geçmiş
            </Button>
            <Button
              onClick={() => setShowSettings(true)}
              size="icon"
              title="Ödül Ayarları"
              className="rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/15 h-10 w-10 backdrop-blur-md"
            >
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* ── KPI PULSE STRIP ── */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/12 text-amber-500 flex items-center justify-center shrink-0">
            <Star className="w-5 h-5 fill-amber-400" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Toplam Yıldız</p>
            <p className="text-2xl font-black text-foreground leading-tight mt-0.5">{totalFamilyStars}</p>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/12 text-primary flex items-center justify-center shrink-0 text-xl">
            {settings.stickerEmoji || '🌟'}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Koleksiyon</p>
            <p className="text-2xl font-black text-foreground leading-tight mt-0.5">{totalFamilyStickers}</p>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Büyük Ödül</p>
            <p className="text-2xl font-black text-foreground leading-tight mt-0.5">{totalFamilyBigRewards}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={cn(
            'rounded-3xl border p-4 sm:p-5 shadow-sm flex items-center gap-3.5 text-left transition-all hover:border-primary/40',
            pendingClaims.length > 0
              ? 'border-rose-300/70 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10'
              : 'border-border bg-card'
          )}
        >
          <div className={cn('w-11 h-11 rounded-2xl flex items-center justify-center shrink-0', pendingClaims.length > 0 ? 'bg-rose-500/15 text-rose-500' : 'bg-secondary text-muted-foreground')}>
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Onay Bekleyen</p>
            <p className={cn('text-2xl font-black leading-tight mt-0.5', pendingClaims.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground')}>
              {pendingClaims.length}
            </p>
          </div>
        </button>
      </section>

      {/* ── FLOATING SEGMENTED TAB BAR ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-card border border-border shadow-sm">
          {([
            { id: 'board', label: 'Yıldız Panosu', icon: Star, count: childMembers.length },
            { id: 'shop', label: 'Etiket Dükkanı', icon: Store, count: allShopStickers.length },
            { id: 'market', label: 'Ödül Marketi', icon: ShoppingBag, count: rewardItems.length },
            { id: 'pending', label: 'Talepler', icon: CheckCircle2, count: pendingClaims.length, highlight: pendingClaims.length > 0 },
          ] as const).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'shop' && !shopMemberId && childMembers[0]) setShopMemberId(childMembers[0].id);
                  setActiveTab(tab.id);
                }}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all',
                  isActive
                    ? 'bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white shadow-md shadow-indigo-500/20'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                )}
              >
                <tab.icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
                <span className={cn('text-[10px] font-black px-1.5 py-0.5 rounded-md leading-none', isActive ? 'bg-white/20 text-white' : (tab as any).highlight ? 'bg-rose-500 text-white' : 'bg-secondary text-muted-foreground')}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <Link href="/" className="text-xs font-bold text-muted-foreground hover:text-primary inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Ana Sayfa
        </Link>
      </div>
      {/* ── TAB 1: YILDIZ & ETİKET PANOSU ── */}
      {activeTab === 'board' && (
        <div className={cn('grid gap-6', childMembers.length === 1 ? 'grid-cols-1 max-w-2xl' : 'grid-cols-1 lg:grid-cols-2')}>
          {childMembers.map((member, index) => {
            const starBalance = member.starBalance ?? 0;
            const stickerBalance = member.stickerBalance ?? 0;
            const totalBigRewards = member.totalBigRewardsEarned ?? 0;

            const memberTarget = settings.memberTargets?.[member.id];
            const memberBigRewardTitle = memberTarget?.bigRewardTitle || settings.bigRewardTitle || 'Büyük Ödül';
            const memberBigRewardEmoji = memberTarget?.bigRewardEmoji || settings.bigRewardEmoji || '🎁';
            const memberStickersNeeded = memberTarget?.stickersPerBigReward || settings.stickersPerBigReward || 10;

            const levelInfo = getLevelInfo(member.totalStarsEarned || 0);
            const starsPerStickerValue = Math.max(1, Number(settings.starsPerSticker) || 20);
            const progressToSticker = Math.min(100, Math.round((starBalance / starsPerStickerValue) * 100));
            const progressToBigReward = Math.min(100, Math.round((stickerBalance / memberStickersNeeded) * 100));
            const canClaimSticker = starBalance >= starsPerStickerValue;
            const canClaimBigReward = stickerBalance >= memberStickersNeeded;

            const accentBar = ACCENT_BARS[index % ACCENT_BARS.length];
            const avatarTone = AVATAR_TONES[index % AVATAR_TONES.length];

            return (
              <div
                key={member.id}
                className="rounded-[2rem] border border-border bg-card shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
              >
                <div className={cn('h-1.5 w-full bg-gradient-to-r', accentBar)} />

                <div className="p-5 sm:p-6 space-y-5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={cn('w-14 h-14 rounded-2xl border flex items-center justify-center text-3xl shrink-0', avatarTone)}>
                        {member.avatar || (member.role === 'Kız Çocuk' ? '👧' : '👦')}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-xl font-black text-foreground tracking-tight truncate">{member.name}</h2>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-secondary text-foreground border border-border">
                            <span>{levelInfo.emoji}</span> {levelInfo.label}
                          </span>
                          {totalBigRewards > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-500/25">
                              🏆 {totalBigRewards}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handlePrintChart(member)}
                      className="rounded-xl text-xs font-bold h-9 shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5 mr-1.5" /> Yazdır
                    </Button>
                  </div>

                  <button
                    type="button"
                    onClick={() => openMemberTargetModal(member)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-secondary/60 hover:bg-secondary border border-border text-left transition-colors group"
                  >
                    <span className="flex items-center gap-2 text-xs font-bold text-foreground min-w-0">
                      <Target className="w-4 h-4 text-primary shrink-0" />
                      <span className="truncate">
                        Hedef: <strong className="font-black">{memberBigRewardEmoji} {memberBigRewardTitle}</strong> ({memberStickersNeeded} {settings.stickerEmoji || '🌟'})
                      </span>
                    </span>
                    <Edit3 className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
                  </button>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div className="rounded-2xl border border-amber-200/70 dark:border-amber-500/25 bg-amber-50/55 dark:bg-amber-500/10 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-amber-800/80 dark:text-amber-300">Yıldız Bakiyesi</span>
                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      </div>
                      <p className="text-2xl font-black text-amber-950 dark:text-amber-100 leading-none">
                        {starBalance}
                        <span className="text-xs font-bold text-amber-700/70 dark:text-amber-300/70 ml-1">/ {starsPerStickerValue}</span>
                      </p>
                      <div className="h-2 rounded-full bg-amber-200/70 dark:bg-amber-500/20 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500" style={{ width: `${progressToSticker}%` }} />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-500/25 bg-indigo-50/55 dark:bg-indigo-500/10 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-indigo-800/80 dark:text-indigo-300">Etiket Albümü</span>
                        <span className="text-sm leading-none">{settings.stickerEmoji || '🌟'}</span>
                      </div>
                      <p className="text-2xl font-black text-indigo-950 dark:text-indigo-100 leading-none">
                        {stickerBalance}
                        <span className="text-xs font-bold text-indigo-700/70 dark:text-indigo-300/70 ml-1">/ {memberStickersNeeded}</span>
                      </p>
                      <div className="h-2 rounded-full bg-indigo-200/70 dark:bg-indigo-500/20 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] transition-all duration-500" style={{ width: `${progressToBigReward}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-background/60 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                        Koleksiyon ({stickerBalance}/{memberStickersNeeded})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openStickerShopForMember(member, 'gift')}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/12 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors inline-flex items-center gap-1 text-[11px] font-bold"
                        >
                          <Store className="w-3 h-3" /> Dükkandan Seç
                        </button>
                        <button
                          type="button"
                          onClick={() => openRemoveStickerModal(member)}
                          disabled={stickerBalance <= 0}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-35 transition-colors inline-flex items-center gap-1 text-[11px] font-bold"
                        >
                          <RotateCcw className="w-3 h-3" /> Geri Al
                        </button>
                      </div>
                    </div>
                    <StickerGrid count={stickerBalance} max={memberStickersNeeded} emoji={settings.stickerEmoji || '🌟'} collection={member.stickerCollection} />
                  </div>

                  {positivePresets.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Hızlı Ödüllendir</span>
                      <div className="flex flex-wrap gap-1.5">
                        {positivePresets.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleQuickAddBehavior(member, opt)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-200/70 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/10 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20 text-xs font-bold text-emerald-800 dark:text-emerald-200 transition-all active:scale-95"
                          >
                            <span>{opt.emoji}</span>
                            <span className="truncate max-w-[130px]">{opt.title}</span>
                            <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-300">+{opt.stars}⭐</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-1 mt-auto">
                    <Button
                      onClick={() => openAddBehaviorModal(member, 'positive')}
                      className="rounded-xl h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm"
                    >
                      <Plus className="w-4 h-4 mr-1" /> Yıldız Ver
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => openAddBehaviorModal(member, 'negative')}
                      className="rounded-xl h-11 border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 font-bold text-xs"
                    >
                      <Minus className="w-4 h-4 mr-1" /> Yıldız Düş
                    </Button>
                  </div>

                  {(canClaimSticker || canClaimBigReward) && (
                    <div className="space-y-2 pt-2 border-t border-border">
                      {canClaimSticker && (
                        <Button
                          onClick={() => openStickerShopForMember(member, 'stars')}
                          className="w-full h-11 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs shadow-md shadow-amber-500/20"
                        >
                          <Store className="w-4 h-4 mr-2" /> Yıldızlarınla Etiket Seç ({starBalance} ⭐)
                        </Button>
                      )}
                      {canClaimBigReward && (
                        <Button
                          onClick={() => handleAwardBigReward(member)}
                          className="w-full h-11 rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] text-white font-black text-xs shadow-md shadow-indigo-500/20"
                        >
                          <Gift className="w-4 h-4 mr-2" /> {memberBigRewardEmoji} &ldquo;{memberBigRewardTitle}&rdquo; Ödülünü Al
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {/* ── TAB 2: ETİKET DÜKKANI ── */}
      {activeTab === 'shop' && (
        <div className="space-y-6">
          <div className="rounded-[2rem] border border-border bg-card p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-foreground flex items-center gap-2">
                  <Store className="w-5 h-5 text-amber-500" /> Etiket Dükkanı
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground font-medium mt-0.5">
                  Beğendiğin çıkartmayı seçip çocuğun koleksiyonuna hemen ekle.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex bg-secondary p-1 rounded-xl border border-border">
                  <button type="button" onClick={() => setShopPurchaseMode('stars')} className={cn('px-3 py-1.5 rounded-lg text-xs font-bold transition-all', shopPurchaseMode === 'stars' ? 'bg-amber-500 text-white shadow-sm' : 'text-muted-foreground')}>
                    ⭐ Yıldızla Al
                  </button>
                  <button type="button" onClick={() => setShopPurchaseMode('gift')} className={cn('px-3 py-1.5 rounded-lg text-xs font-bold transition-all', shopPurchaseMode === 'gift' ? 'bg-emerald-600 text-white shadow-sm' : 'text-muted-foreground')}>
                    🎁 Hediye Et
                  </button>
                </div>
                <Button type="button" onClick={() => { setCustomStickerCost('20'); setShowAddCustomStickerModal(true); }} variant="outline" className="rounded-xl font-bold text-xs h-9">
                  <Plus className="w-3.5 h-3.5 mr-1" /> Özel Etiket
                </Button>
              </div>
            </div>

            {childMembers.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {childMembers.map((m) => {
                  const isSelected = selectedShopMember?.id === m.id;
                  const targetCount = settings.memberTargets?.[m.id]?.stickersPerBigReward || settings.stickersPerBigReward || 10;
                  return (
                    <button key={m.id} type="button" onClick={() => setShopMemberId(m.id)} className={cn('p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all', isSelected ? 'border-primary bg-indigo-50/70 dark:bg-indigo-500/15 ring-2 ring-primary/20' : 'border-border bg-background/60 hover:bg-secondary/70')}>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-card border border-border flex items-center justify-center text-2xl shrink-0">{m.avatar || '🌟'}</div>
                        <div className="min-w-0">
                          <p className="font-black text-sm text-foreground truncate">{m.name}</p>
                          <p className="text-[11px] font-bold text-muted-foreground">Albüm: {m.stickerBalance ?? 0}/{targetCount}</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 font-black text-xs shrink-0">{m.starBalance ?? 0} ⭐</span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedShopMember && (
              <div className="rounded-2xl bg-secondary/50 border border-border p-3.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-foreground">
                    {selectedShopMember.name} — Güncel Albüm ({selectedShopMember.stickerBalance ?? 0}/{settings.memberTargets?.[selectedShopMember.id]?.stickersPerBigReward || settings.stickersPerBigReward || 10})
                  </span>
                  <button type="button" onClick={() => openRemoveStickerModal(selectedShopMember)} disabled={(selectedShopMember.stickerBalance ?? 0) <= 0} className="text-[11px] font-bold text-rose-500 disabled:opacity-40 hover:underline inline-flex items-center gap-1">
                    <RotateCcw className="w-3 h-3" /> Son Etiketi Geri Al
                  </button>
                </div>
                <StickerGrid count={selectedShopMember.stickerBalance ?? 0} max={settings.memberTargets?.[selectedShopMember.id]?.stickersPerBigReward || settings.stickersPerBigReward || 10} emoji={settings.stickerEmoji || '🌟'} collection={selectedShopMember.stickerCollection} />
              </div>
            )}

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {SHOP_CATEGORIES.map((cat) => (
                  <button key={cat.id} type="button" onClick={() => setShopCategory(cat.id)} className={cn('px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border', shopCategory === cat.id ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-sm' : 'bg-background text-muted-foreground border-border hover:bg-secondary/70 hover:text-foreground')}>
                    {cat.emoji} {cat.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full md:w-64 shrink-0">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input value={shopSearch} onChange={(e) => setShopSearch(e.target.value)} placeholder="Etiket ara..." className="pl-9 h-9 rounded-xl text-xs" />
              </div>
            </div>
          </div>

          {filteredShopStickers.length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-border bg-card p-12 text-center">
              <p className="font-bold text-muted-foreground">Bu filtrede etiket bulunamadı.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {filteredShopStickers.map((sticker) => {
                const price = getShopStickerPrice(sticker, settings.starsPerSticker);
                const memberStars = selectedShopMember?.starBalance ?? 0;
                const canAfford = shopPurchaseMode === 'gift' || memberStars >= price;
                const isCustom = sticker.category === 'custom';
                const tierLabel = isCustom ? 'Özel' : sticker.tier === 'legendary' ? 'Efsane' : sticker.tier === 'rare' ? 'Nadir' : 'Standart';
                const tierStyle = isCustom ? 'bg-violet-500/12 text-violet-700 dark:text-violet-300' : sticker.tier === 'legendary' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : sticker.tier === 'rare' ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300' : 'bg-secondary text-muted-foreground';
                const ownedCount = (selectedShopMember?.stickerCollection || []).filter((s) => s.emoji === sticker.emoji).length;

                return (
                  <div key={sticker.id} className="rounded-3xl border border-border bg-card p-4 flex flex-col items-center justify-between text-center gap-3 shadow-sm hover:shadow-md hover:border-primary/35 transition-all group">
                    <div className="w-full flex items-center justify-between">
                      <span className={cn('text-[10px] font-black px-2 py-0.5 rounded-full', tierStyle)}>{tierLabel}</span>
                      <div className="flex items-center gap-1">
                        {ownedCount > 0 && <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">×{ownedCount}</span>}
                        {isCustom && familyId && (
                          <button type="button" onClick={() => deleteCustomShopSticker(familyId, sticker.id)} className="text-muted-foreground hover:text-rose-500 p-0.5" title="Özel etiketi sil">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="w-16 h-16 rounded-2xl bg-secondary/70 border border-border flex items-center justify-center text-4xl group-hover:scale-110 transition-transform">{sticker.emoji}</div>
                    <div>
                      <p className="font-black text-sm text-foreground leading-tight">{sticker.name}</p>
                      <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-1">{shopPurchaseMode === 'gift' ? 'Ücretsiz Hediye' : `${price} ⭐`}</p>
                    </div>
                    <Button type="button" size="sm" disabled={!selectedShopMember || !canAfford || isBuyingStickerId === sticker.id} onClick={() => handleBuyShopSticker(sticker)} className={cn('w-full rounded-xl font-bold text-xs h-9', shopPurchaseMode === 'gift' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : canAfford ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white' : 'bg-secondary text-muted-foreground')}>
                      {shopPurchaseMode === 'gift' ? 'Koleksiyona Ekle' : canAfford ? `${price} ⭐ ile Al` : `${price - memberStars} ⭐ Eksik`}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: ÖDÜL MARKETİ ── */}
      {activeTab === 'market' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-foreground">Ödül Marketi</h2>
              <p className="text-xs sm:text-sm text-muted-foreground font-medium">Biriktirilen yıldızlarla talep edilebilecek aile ödülleri.</p>
            </div>
            <Button onClick={() => openAddRewardModal()} className="rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] text-white font-bold shadow-md shadow-indigo-500/20">
              <Plus className="w-4 h-4 mr-1.5" /> Yeni Ödül Ekle
            </Button>
          </div>

          {rewardItems.length === 0 ? (
            <div className="rounded-[2rem] border-2 border-dashed border-border bg-card p-12 text-center space-y-3">
              <ShoppingBag className="w-12 h-12 text-muted-foreground/40 mx-auto" />
              <p className="font-black text-foreground">Markette henüz ödül bulunmuyor</p>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">Sinema, dondurma veya oyun süresi gibi motive edici ödüller ekleyebilirsiniz.</p>
              <Button onClick={() => openAddRewardModal()} className="rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white font-bold mt-2">İlk Ödülü Ekle</Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {rewardItems.map((item, idx) => {
                const isActiveReward = item.isActive !== false;
                const tone = AVATAR_TONES[idx % AVATAR_TONES.length];
                return (
                  <div key={item.id} className={cn('rounded-[2rem] border border-border bg-card p-5 shadow-sm hover:shadow-md hover:border-primary/35 transition-all flex flex-col gap-4', !isActiveReward && 'opacity-60')}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={cn('w-14 h-14 rounded-2xl border flex items-center justify-center text-3xl shrink-0', tone)}>{item.emoji}</div>
                        <div className="min-w-0">
                          <h3 className="font-black text-base text-foreground truncate">{item.title}</h3>
                          <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 text-xs font-black">{item.starCost} ⭐</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" onClick={() => openAddRewardModal(item)} className="p-2 rounded-xl text-muted-foreground hover:text-primary hover:bg-secondary transition-colors" title="Düzenle"><Edit3 className="w-4 h-4" /></button>
                        <button type="button" onClick={() => deleteRewardItem(item.id)} className="p-2 rounded-xl text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors" title="Sil"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed flex-1">{item.description || 'Bu ödülü almak için yıldızlarını biriktir!'}</p>
                    <Button disabled={!isActiveReward} onClick={() => { setClaimingReward(item); setClaimingMemberId(childMembers[0]?.id || ''); setShowClaimModal(true); }} className="w-full h-11 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold shadow-sm disabled:opacity-50">
                      {isActiveReward ? `🎁 Talep Et (${item.starCost} ⭐)` : '⏸ Pasif — Gizli'}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 4: ONAY BEKLEYEN TALEPLER ── */}
      {activeTab === 'pending' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-black text-foreground">Ödül Talepleri &amp; Geçmiş</h2>
            <p className="text-xs sm:text-sm text-muted-foreground font-medium">Çocukların gönderdiği ödül taleplerini onayla veya reddet.</p>
          </div>
          {claims.length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-border bg-card p-12 text-center">
              <CheckCircle2 className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
              <p className="font-bold text-muted-foreground">Henüz ödül talebi yok.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {claims.map((claim) => (
                <div key={claim.id} className="rounded-3xl border border-border bg-card p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/12 border border-amber-200/70 dark:border-amber-500/25 flex items-center justify-center text-2xl shrink-0">{claim.rewardEmoji}</div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm text-foreground truncate">{claim.rewardTitle}</span>
                        <Badge variant={claim.status === 'approved' ? 'default' : claim.status === 'rejected' ? 'destructive' : 'secondary'} className="text-[10px]">
                          {claim.status === 'approved' ? 'Onaylandı' : claim.status === 'rejected' ? 'Reddedildi' : 'Bekliyor'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground font-medium mt-0.5">{claim.memberName} · {claim.starCost} ⭐ · {new Date(claim.claimedAt).toLocaleDateString('tr-TR')}</p>
                    </div>
                  </div>
                  {claim.status === 'pending' && familyId && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button size="sm" onClick={() => approveRewardClaim(familyId, claim.id, claim.memberId, claim.starCost, user?.name || 'Ebeveyn')} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                        <CheckCircle2 className="w-4 h-4 mr-1" /> Onayla
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => rejectRewardClaim(claim.id, user?.name || 'Ebeveyn')} className="rounded-xl border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 font-bold">
                        <X className="w-4 h-4 mr-1" /> Reddet
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add Behavior Modal */}
      <Dialog open={showAddBehavior} onOpenChange={setShowAddBehavior}>
        <DialogContent className="max-w-2xl w-[95vw] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <span>{behaviorType === 'positive' ? '⭐ Olumlu Davranış Ekle' : '⚠️ Olumsuz Davranış'}</span>
            </DialogTitle>
            <DialogDescription>
              {selectedMember?.name} için davranış seçin veya yeni bir not girin.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Presets Grid */}
            <div className="grid grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
              {allPresets
                .filter((p) => p.type === behaviorType)
                .map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => handleRecordBehavior(preset.title, preset.emoji, preset.stars)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                      behaviorType === 'positive'
                        ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                        : 'border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <span className="text-xl flex-shrink-0">{preset.emoji}</span>
                      <span className="text-xs font-bold truncate">{preset.title}</span>
                    </div>
                    <span className="text-xs font-extrabold ml-1 flex-shrink-0">
                      {behaviorType === 'positive' ? `+${preset.stars}` : `-${preset.stars}`}⭐
                    </span>
                  </button>
                ))}
            </div>

            {/* Custom Input */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
              <span className="text-xs font-bold text-slate-500">Özel Davranış Gir:</span>
              <div className="flex gap-2">
                <Input
                  placeholder="Emoji"
                  value={customEmoji}
                  onChange={(e) => setCustomEmoji(e.target.value)}
                  className="w-16 text-center"
                />
                <Input
                  placeholder="Davranış başlığı..."
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="flex-1"
                />
                <Input
                  type="number"
                  placeholder="Yıldız"
                  value={customStars}
                  onChange={(e) => setCustomStars(e.target.value)}
                  className="w-20 text-center"
                />
              </div>
              <Button
                disabled={!customTitle.trim()}
                onClick={() => handleRecordBehavior(customTitle.trim(), customEmoji.trim() || '⭐', parseInt(customStars) || 1)}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl"
              >
                Özel Davranışı Kaydet
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Member Target Modal */}
      <Dialog open={showMemberTarget} onOpenChange={setShowMemberTarget}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>🎯 Kişisel Büyük Ödül Hedefi</DialogTitle>
            <DialogDescription>
              {selectedMember?.name} için özel hedef ve etiket gereksinimini belirleyin.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Hedef Ödül Başlığı</label>
              <Input
                placeholder="Örn: Bisiklet, Oyuncak Seti"
                value={targetTitle}
                onChange={(e) => setTargetTitle(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Emoji Simge</label>
                <Input
                  placeholder="Örn: 🚲, 🎮"
                  value={targetEmoji}
                  onChange={(e) => setTargetEmoji(e.target.value)}
                  className="mt-1 text-center"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Gerekli Etiket Sayısı</label>
                <Input
                  type="number"
                  placeholder="10"
                  value={targetStickers}
                  onChange={(e) => setTargetStickers(e.target.value)}
                  className="mt-1 text-center"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={handleSaveMemberTarget} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl">
              Hedefi Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Settings Modal */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>⚙️ Ödül Sistemi Genel Ayarları</DialogTitle>
            <DialogDescription>
              Tüm aile üyeleri için varsayılan etiket ve ödül kuralları.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400">1 Etiket İçin Yıldız Sayısı</label>
              <Input
                type="number"
                value={starsPerStickerInput}
                onChange={(e) => setStarsPerStickerInput(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400">1 Büyük Ödül İçin Etiket Sayısı</label>
              <Input
                type="number"
                value={stickersPerBigRewardInput}
                onChange={(e) => setStickersPerBigRewardInput(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Etiket Emojisi</label>
              <Input
                value={stickerEmojiInput}
                onChange={(e) => setStickerEmojiInput(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Varsayılan Büyük Ödül Adı</label>
              <Input
                value={bigRewardTitleInput}
                onChange={(e) => setBigRewardTitleInput(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button onClick={handleSaveSettings} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl">
              Ayarları Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Behavior Presets Modal */}
      <Dialog open={showManageBehaviors} onOpenChange={setShowManageBehaviors}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>✏️ Hazır Davranış Şablonları</DialogTitle>
            <DialogDescription>
              Tek tıkla yıldız vermek için kullanılan hazır davranışları yönetin.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Add / Edit Preset Form */}
            <div className="bg-secondary/60 p-3.5 rounded-2xl border border-border space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-foreground">
                  {editingPresetId ? '✏️ Şablonu Düzenle' : '➕ Yeni Şablon Ekle'}
                </span>
                {editingPresetId && (
                  <button
                    type="button"
                    onClick={handleCancelEditPreset}
                    className="text-[11px] font-bold text-muted-foreground hover:text-foreground"
                  >
                    İptal
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                <Input
                  placeholder="Emoji"
                  value={presetEmoji}
                  onChange={(e) => setPresetEmoji(e.target.value)}
                  className="text-center rounded-xl"
                />
                <Input
                  placeholder="Başlık..."
                  value={presetTitle}
                  onChange={(e) => setPresetTitle(e.target.value)}
                  className="col-span-2 rounded-xl"
                />
                <Input
                  type="number"
                  min={1}
                  placeholder="Puan"
                  value={presetStars}
                  onChange={(e) => setPresetStars(e.target.value)}
                  className="text-center rounded-xl"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={presetType}
                  onChange={(e) => setPresetType(e.target.value as any)}
                  className="text-xs font-bold p-2 rounded-xl border border-input bg-card flex-1"
                >
                  <option value="positive">🟢 Olumlu (+ Yıldız)</option>
                  <option value="negative">🔴 Olumsuz (- Yıldız)</option>
                </select>
                <Button
                  onClick={handleSavePreset}
                  disabled={!presetTitle.trim()}
                  className="bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white font-bold text-xs rounded-xl px-4"
                >
                  {editingPresetId ? 'Güncelle' : 'Ekle'}
                </Button>
              </div>
            </div>

            {/* Filter tabs & reset */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-secondary border border-border">
                {([
                  { id: 'all', label: `Tümü (${allPresets.length})` },
                  { id: 'positive', label: '🟢 Olumlu' },
                  { id: 'negative', label: '🔴 Olumsuz' },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setManagePresetTab(tab.id)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all',
                      managePresetTab === tab.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetPresetsToDefault}
                className="rounded-xl text-[11px] font-bold h-8"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1" /> Sıfırla
              </Button>
            </div>

            {/* Presets List */}
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {allPresets
                .filter((p) => managePresetTab === 'all' || p.type === managePresetTab)
                .map((preset) => {
                  const realIdx = allPresets.findIndex((x) => x.id === preset.id);
                  return (
                    <div
                      key={preset.id}
                      className={cn(
                        'flex items-center justify-between gap-2 p-2.5 rounded-2xl border bg-card transition-all',
                        editingPresetId === preset.id ? 'border-primary ring-2 ring-primary/20' : 'border-border'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex flex-col shrink-0">
                          <button
                            type="button"
                            disabled={realIdx <= 0}
                            onClick={() => handleReorderPreset(preset.id, 'up')}
                            className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-25"
                            title="Yukarı taşı"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={realIdx >= allPresets.length - 1}
                            onClick={() => handleReorderPreset(preset.id, 'down')}
                            className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-25"
                            title="Aşağı taşı"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-lg shrink-0">{preset.emoji}</span>
                        <span className="text-xs font-bold truncate">{preset.title}</span>
                        <Badge variant={preset.type === 'positive' ? 'default' : 'destructive'} className="text-[10px] shrink-0">
                          {preset.type === 'positive' ? `+${preset.stars}` : `-${preset.stars}`} ⭐
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEditPreset(preset)}
                          className="text-primary hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-lg p-1.5 h-auto"
                          title="Düzenle"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeletePreset(preset.id)}
                          className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg p-1.5 h-auto"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* History Modal */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>📜 Davranış ve Etiket Geçmişi</DialogTitle>
            <DialogDescription>
              Son eklenen yıldız, davranış ve etiket kayıtları.
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setHistoryTab('stars')}
              className={cn(
                'flex-1 py-1.5 rounded-lg text-xs font-bold transition-all',
                historyTab === 'stars'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              )}
            >
              ⭐ Yıldız Geçmişi ({behaviorRecords.length})
            </button>
            <button
              onClick={() => setHistoryTab('stickers')}
              className={cn(
                'flex-1 py-1.5 rounded-lg text-xs font-bold transition-all',
                historyTab === 'stickers'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              )}
            >
              {settings.stickerEmoji || '🌟'} Etiket Geçmişi ({stickerRecords.length})
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2 pr-1 py-2">
            {historyTab === 'stars' ? (
              behaviorRecords.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs font-medium">
                  Henüz yıldız kaydı bulunmuyor.
                </div>
              ) : (
                behaviorRecords.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{record.emoji}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{record.memberName}</span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {new Date(record.createdAt).toLocaleDateString('tr-TR')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">{record.title}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant={record.type === 'positive' ? 'default' : 'destructive'} className="font-bold">
                        {record.type === 'positive' ? `+${record.stars}` : `-${record.stars}`} ⭐
                      </Badge>
                      {familyId && record.id && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteBehaviorRecord(familyId, record.id!, record.memberId, record.stars, record.type)}
                          className="text-slate-400 hover:text-rose-500 rounded-lg p-1.5 h-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )
            ) : stickerRecords.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs font-medium">
                Henüz etiket kaydı bulunmuyor.
              </div>
            ) : (
              stickerRecords.map((rec) => {
                const isRemoved = rec.type === 'sticker_removed';
                const isBigReward = rec.type === 'big_reward_awarded';
                const targetMember = familyMembers.find((m) => m.id === rec.memberId);
                const canUndo =
                  rec.type === 'sticker_awarded' &&
                  targetMember &&
                  (targetMember.stickerBalance ?? 0) >= rec.count;
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">
                        {isBigReward ? (settings.bigRewardEmoji || '🎁') : isRemoved ? '↩️' : (settings.stickerEmoji || '🌟')}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{rec.memberName}</span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {new Date(rec.createdAt).toLocaleDateString('tr-TR')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                          {rec.note || (isRemoved ? `${rec.count} etiket geri alındı` : isBigReward ? 'Büyük ödül verildi' : `${rec.count} etiket verildi`)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant={isRemoved ? 'destructive' : isBigReward ? 'secondary' : 'default'}
                        className="font-bold"
                      >
                        {isRemoved ? `-${rec.count}` : isBigReward ? `🏆 -${rec.count}` : `+${rec.count}`} {settings.stickerEmoji || '🌟'}
                      </Badge>
                      {canUndo && targetMember && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setShowHistory(false);
                            setRemovingStickerMember(targetMember);
                            setRemoveStickerCount(rec.count);
                            setRefundStarsOnRemove((rec.starsSpent ?? 0) > 0);
                            setRemoveStickerNote('Geçmişten geri alındı');
                            setShowRemoveStickerModal(true);
                          }}
                          className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg px-2 py-1 h-auto text-[11px] font-bold"
                        >
                          <RotateCcw className="w-3 h-3 mr-1" /> Geri Al
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Remove / Undo Sticker Modal */}
      <Dialog open={showRemoveStickerModal} onOpenChange={setShowRemoveStickerModal}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-rose-500" /> Etiket Geri Al
            </DialogTitle>
            <DialogDescription>
              {removingStickerMember?.name} için mevcut etiket bakiyesi: <strong>{removingStickerMember?.stickerBalance ?? 0} {settings.stickerEmoji}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400 block mb-1.5">Geri Alınacak Etiket Adedi</label>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="rounded-xl"
                  disabled={removeStickerCount <= 1}
                  onClick={() => setRemoveStickerCount((c) => Math.max(1, c - 1))}
                >
                  <Minus className="w-4 h-4" />
                </Button>
                <span className="text-xl font-black w-12 text-center">{removeStickerCount}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="rounded-xl"
                  disabled={removeStickerCount >= (removingStickerMember?.stickerBalance ?? 1)}
                  onClick={() => setRemoveStickerCount((c) => Math.min(removingStickerMember?.stickerBalance ?? 1, c + 1))}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400 block">Geri Alma Şekli</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setRefundStarsOnRemove(false)}
                  className={cn(
                    "p-3 rounded-xl border text-left transition-all",
                    !refundStarsOnRemove
                      ? "border-rose-500 bg-rose-50 dark:bg-rose-950/30"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900"
                  )}
                >
                  <div className="font-bold text-xs text-slate-900 dark:text-white">Sadece Etiketi Geri Al</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Yıldız bakiyesi değişmez, sadece {removeStickerCount} etiket düşülür.</div>
                </button>
                <button
                  type="button"
                  onClick={() => setRefundStarsOnRemove(true)}
                  className={cn(
                    "p-3 rounded-xl border text-left transition-all",
                    refundStarsOnRemove
                      ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900"
                  )}
                >
                  <div className="font-bold text-xs text-slate-900 dark:text-white">
                    Etiketi Geri Al ve Yıldızları İade Et (+{removeStickerCount * Math.max(1, Number(settings.starsPerSticker) || 20)} ⭐)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Yanlışlıkla dönüştürülen yıldızları çocuğun hesabına geri ekler.</div>
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400 block mb-1">Not (Opsiyonel)</label>
              <Input
                value={removeStickerNote}
                onChange={(e) => setRemoveStickerNote(e.target.value)}
                placeholder="Örn: Yanlışlıkla eklendi..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRemoveStickerModal(false)}>İptal</Button>
            <Button onClick={handleConfirmRemoveSticker} className="bg-rose-600 hover:bg-rose-700 text-white font-bold">
              <RotateCcw className="w-4 h-4 mr-1.5" /> Etiketi Geri Al
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Market Reward Modal */}
      <Dialog open={showAddReward} onOpenChange={setShowAddReward}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingReward ? 'Ödülü Düzenle' : '🛍️ Markete Yeni Ödül Ekle'}</DialogTitle>
            <DialogDescription>Çocukların yıldız karşılığı alabileceği ödül tanımlayın.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold block mb-1">Ödül Adı</label>
              <Input value={rewardTitleInput} onChange={(e) => setRewardTitleInput(e.target.value)} placeholder="Örn: Sinema Gecesi" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold block mb-1">Emoji</label>
                <Input value={rewardEmojiInput} onChange={(e) => setRewardEmojiInput(e.target.value)} className="text-center text-lg" />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Gereken Yıldız ⭐</label>
                <Input type="number" value={rewardCostInput} onChange={(e) => setRewardCostInput(e.target.value)} min={1} />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Açıklama (Opsiyonel)</label>
              <Input value={rewardDescInput} onChange={(e) => setRewardDescInput(e.target.value)} placeholder="Örn: Hafta sonu seçeceğin bir film" />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rewardActiveInput}
                onChange={(e) => setRewardActiveInput(e.target.checked)}
                className="w-4 h-4 accent-purple-600"
              />
              Markette göster (çocuklar talep edebilsin)
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddReward(false)}>İptal</Button>
            <Button onClick={handleSaveRewardItem} className="bg-purple-600 hover:bg-purple-700 text-white font-bold">Kaydet</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Claim Reward Modal */}
      <Dialog open={showClaimModal} onOpenChange={setShowClaimModal}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>{claimingReward?.emoji} {claimingReward?.title}</DialogTitle>
            <DialogDescription>Bu ödül için {claimingReward?.starCost} ⭐ gerekir. Kim için talep edilsin?</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {childMembers.map((m) => {
              const balance = m.starBalance ?? 0;
              const canAfford = claimingReward ? balance >= claimingReward.starCost : false;
              return (
                <button
                  key={m.id}
                  onClick={() => setClaimingMemberId(m.id)}
                  className={cn(
                    'w-full p-3 rounded-xl border flex items-center justify-between transition-all',
                    claimingMemberId === m.id
                      ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{m.avatar || '🌟'}</span>
                    <span className="font-bold text-sm">{m.name}</span>
                  </div>
                  <span className={cn('text-xs font-extrabold', canAfford ? 'text-emerald-600' : 'text-rose-500')}>
                    {balance} ⭐
                  </span>
                </button>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowClaimModal(false)}>Vazgeç</Button>
            <Button onClick={handleClaimSubmit} className="bg-amber-500 hover:bg-amber-600 text-white font-bold">Talebi Gönder</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Custom Sticker Modal */}
      <Dialog open={showAddCustomStickerModal} onOpenChange={setShowAddCustomStickerModal}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>✨ Dükkana Özel Etiket Ekle</DialogTitle>
            <DialogDescription>Ailenize özel yeni bir koleksiyon etiketi oluşturun.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold block mb-1">Etiket Adı</label>
              <Input value={customStickerName} onChange={(e) => setCustomStickerName(e.target.value)} placeholder="Örn: Altın Ejderha" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold block mb-1">Emoji</label>
                <Input value={customStickerEmoji} onChange={(e) => setCustomStickerEmoji(e.target.value)} className="text-center text-2xl" />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Yıldız Fiyatı ⭐</label>
                <Input type="number" min={1} value={customStickerCost} onChange={(e) => setCustomStickerCost(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddCustomStickerModal(false)}>İptal</Button>
            <Button onClick={handleSaveCustomShopSticker} className="bg-purple-600 hover:bg-purple-700 text-white font-bold">Dükkana Ekle</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
