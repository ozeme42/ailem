"use client";

import * as React from "react";
import { Plus, Wallet, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, Trash2, Banknote, Landmark, CreditCard, BarChart2, ArrowUpRight, ArrowDownLeft, Calendar as CalendarIcon, ArrowLeft, ShoppingCart, Utensils, Bus, FileText, Gamepad2, HeartPulse, Shirt, GraduationCap, DollarSign, Briefcase, PlusCircle, CircleEllipsis, Printer, Check, CheckCircle2, Pencil, Settings, List, ListTree, Wifi, MoreHorizontal, Sparkles, Repeat, Zap, Droplets, Flame, Smartphone, Home, Tv, Search, PiggyBank, Layers, X, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend
} from 'recharts';
import { useAuth } from "@/components/auth-provider";
import { NewAccountForm } from "@/components/new-account-form";
import { NewTransactionForm } from "@/components/new-transaction-form";
import { NewBillForm } from "@/components/new-bill-form";
import {
  onAccountsUpdate, deleteAccount, addAccount, updateAccount, addTransaction,
  updateTransaction, deleteTransaction, onTransactionsUpdate, onBudgetCategoriesUpdate,
  onBillsUpdate, addBill, updateBill, deleteBill, onTransactionTemplatesUpdate, addTransactionTemplate
} from "@/lib/dataService";
import type { Account, Transaction, BudgetCategory, Bill, TransactionTemplate } from "@/lib/data";
import { useToast } from "@/hooks/use-toast";
import {
  format, startOfYear, endOfYear, subYears, parseISO, addYears, eachMonthOfInterval,
  subMonths, addMonths, getYear, isSameMonth
} from "date-fns";
import { tr } from "date-fns/locale";
import { cn , getEffectiveMonth, getRecurringOccurrenceDate, getTransactionsForMonth } from "@/lib/utils";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useRouter } from "next/navigation";

/** Bir tarih metninin ay anahtarı: "2026-12-05" -> "2026-12". */
function monthKeyOf(dateStr: string): string {
  return (dateStr || "").slice(0, 7);
}

/** Verilen ay anahtarının bir önceki ayı: "2027-01" -> "2026-12". */
function prevMonthKey(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  if (!year || !month) return monthKey;
  const prev = new Date(year, month - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
}

// ─── DESIGN SYSTEM TOKENS ──────────────────────────────────────────────────
const theme = {
  grad: "from-[#3B2145] via-[#7A3B57] to-[#C1653F]",
  gradSoft: "from-[#4A2E52] to-[#8A4A63]",
  assetGrad: "from-[#2F6F63] to-[#1B4038]",
  bg: "#EFEAE1",
  surface: "#F8F5EF",
  surfaceAlt: "#F1ECE2",
  surfaceRaised: "#FDFBF7",
  border: "rgba(43,36,28,0.08)",
  borderStrong: "rgba(43,36,28,0.16)",
  textPrimary: "#2B2420",
  textSecondary: "#75695C",
  textMuted: "#A79C8D",
  accent: "#3E7C74",
  income: "#3F7D53",
  incomeBg: "rgba(63,125,83,0.12)",
  expense: "#B5533A",
  expenseBg: "rgba(181,83,58,0.12)",
};

// ─── CARD COLOR PALETTE ─────────────────────────────────────────────────────
const CARD_PALETTE: { name: string; hex: string; grad: string[]; fromHex: string; toHex: string }[] = [
  { name: "Erik", hex: "#6B3A57", grad: ["#6B3A57", "#3F2038"], fromHex: "#6B3A57", toHex: "#3F2038" },
  { name: "Çam Yeşili", hex: "#2F6F63", grad: ["#2F6F63", "#1B4038"], fromHex: "#2F6F63", toHex: "#1B4038" },
  { name: "Toprak", hex: "#B5623F", grad: ["#B5623F", "#7A3E27"], fromHex: "#B5623F", toHex: "#7A3E27" },
  { name: "Indigo", hex: "#4A4A8E", grad: ["#4A4A8E", "#2B2B57"], fromHex: "#4A4A8E", toHex: "#2B2B57" },
  { name: "Zeytin", hex: "#6E6E32", grad: ["#6E6E32", "#40401C"], fromHex: "#6E6E32", toHex: "#40401C" },
  { name: "Gül Kurusu", hex: "#A14B5D", grad: ["#A14B5D", "#652E3A"], fromHex: "#A14B5D", toHex: "#652E3A" },
  { name: "Arduvaz", hex: "#3E5866", grad: ["#3E5866", "#25353E"], fromHex: "#3E5866", toHex: "#25353E" },
  { name: "Amber", hex: "#A9762E", grad: ["#A9762E", "#6B4A1B"], fromHex: "#A9762E", toHex: "#6B4A1B" },
];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function getCardPalette(acc: any): { name: string; hex: string; grad: string[]; fromHex: string; toHex: string } {
  const stored = acc?.color;
  const found = CARD_PALETTE.find((p) => p.hex === stored);
  if (found) return found;
  const idx = hashStr(acc?.id || acc?.name || "x") % CARD_PALETTE.length;
  return CARD_PALETTE[idx];
}

// ─── ICON REGISTRY ──────────────────────────────────────────────────────────
const ICON_MAP: Record<string, React.ElementType> = {
  ShoppingCart, Utensils, Bus, FileText, Gamepad2, HeartPulse, Shirt,
  GraduationCap, DollarSign, PlusCircle, CircleEllipsis, Wallet, Banknote,
  Landmark, CreditCard, Briefcase, List, Settings, Check, Pencil, ListTree,
};

const DEFAULT_CAT_COLORS: Record<string, string> = {
  Market: "#B5623F", Yemek: "#A9762E", Ulaşım: "#3E5866", Fatura: "#B5533A",
  Eğlence: "#A14B5D", Sağlık: "#3F7D53", Giyim: "#6B3A57", Eğitim: "#4A4A8E",
  Maaş: "#3F7D53", Gelir: "#3F7D53", "Ek Gelir": "#2F6F63", Diğer: "#A79C8D",
};

const categoryConfig: Record<string, { color: string; icon: any }> = {
    'Market': { color: 'bg-orange-500/10 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400', icon: ShoppingCart },
    'Yemek': { color: 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400', icon: Utensils },
    'Ulaşım': { color: 'bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400', icon: Bus },
    'Fatura': { color: 'bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400', icon: FileText },
    'Eğlence': { color: 'bg-purple-500/10 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400', icon: Gamepad2 },
    'Sağlık': { color: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400', icon: HeartPulse },
    'Giyim': { color: 'bg-pink-500/10 text-pink-600 dark:bg-pink-500/20 dark:text-pink-400', icon: Shirt },
    'Eğitim': { color: 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400', icon: GraduationCap },
    'Maaş': { color: 'bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400', icon: DollarSign },
    'Gelir': { color: 'bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400', icon: DollarSign },
    'Ek Gelir': { color: 'bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-400', icon: PlusCircle },
    'Diğer': { color: 'bg-slate-500/10 text-slate-600 dark:bg-slate-500/20 dark:text-slate-400', icon: CircleEllipsis },
};

type CatConf = {
  color: string;
  bgColor: string;
  IconComp: React.ElementType | null;
  emoji: string | null;
};

function getCategoryConfig(
  categoryName: string | undefined,
  type: "income" | "expense",
  customCategories: BudgetCategory[] = []
): CatConf {
  const catName = categoryName || "Diğer";
  const custom = customCategories.find((c) => c.name === catName);

  if (custom) {
    const color = custom.color || (type === "income" ? theme.income : theme.expense);
    const isKnownIcon = custom.icon && ICON_MAP[custom.icon];
    const isEmoji = custom.icon && !isKnownIcon;
    return {
      color,
      bgColor: color + "22",
      IconComp: isKnownIcon
        ? ICON_MAP[custom.icon]
        : isEmoji
        ? null
        : type === "income"
        ? PlusCircle
        : ShoppingCart,
      emoji: isEmoji ? custom.icon! : null,
    };
  }

  const fallbackColor = DEFAULT_CAT_COLORS[catName] || (type === "income" ? theme.income : theme.expense);
  return {
    color: fallbackColor,
    bgColor: fallbackColor + "22",
    IconComp: type === "income" ? PlusCircle : ShoppingCart,
    emoji: null,
  };
}

function CatIcon({ conf, size = 16 }: { conf: CatConf; size?: number }) {
  if (conf.emoji) {
    return <span style={{ fontSize: size }}>{conf.emoji}</span>;
  }
  const Icon = conf.IconComp || CircleEllipsis;
  return <Icon size={size} style={{ color: conf.color }} />;
}

const accountIcons: Record<string, React.ElementType> = {
  cash: Banknote,
  bank: Landmark,
  "credit-card": CreditCard,
  debt: CircleEllipsis,
  other: Wallet,
};

const accountLabels: Record<string, string> = {
  cash: "Nakit",
  bank: "Banka Hesabı",
  "credit-card": "Kredi Kartı",
  other: "Diğer Hesap",
  debt: "Borç Hesabı",
};

export function getBillCategoryInfo(bill: Bill) {
  const title = (bill.title || "").toLowerCase();
  const cat = (bill.category || "").toLowerCase();

  if (title.includes("elektrik") || cat.includes("elektrik")) {
    return { name: "Elektrik", IconComp: Zap, color: "#D97706", bgColor: "rgba(217,119,6,0.14)" };
  }
  if (title.includes("su") || cat.includes("su")) {
    return { name: "Su", IconComp: Droplets, color: "#0284C7", bgColor: "rgba(2,132,199,0.14)" };
  }
  if (title.includes("doğalgaz") || title.includes("dogalgaz") || title.includes("gaz") || cat.includes("gaz")) {
    return { name: "Doğalgaz", IconComp: Flame, color: "#EA580C", bgColor: "rgba(234,88,12,0.14)" };
  }
  if (
    title.includes("telefon") ||
    title.includes("gsm") ||
    title.includes("mobil") ||
    title.includes("turkcell") ||
    title.includes("vodafone") ||
    title.includes("telekom") ||
    title.includes("cep") ||
    title.includes("avea") ||
    cat.includes("telefon") ||
    cat.includes("gsm") ||
    cat.includes("mobil") ||
    cat.includes("cep")
  ) {
    return { name: "Telefon", IconComp: Smartphone, color: "#7C3AED", bgColor: "rgba(124,58,237,0.14)" };
  }
  if (
    title.includes("internet") ||
    title.includes("wifi") ||
    title.includes("net") ||
    title.includes("fiber") ||
    cat.includes("internet")
  ) {
    return { name: "İnternet", IconComp: Wifi, color: "#0891B2", bgColor: "rgba(8,145,178,0.14)" };
  }
  if (title.includes("kira") || cat.includes("kira")) {
    return { name: "Kira", IconComp: Home, color: "#059669", bgColor: "rgba(5,150,105,0.14)" };
  }
  if (title.includes("aidat") || cat.includes("aidat")) {
    return { name: "Aidat", IconComp: Landmark, color: "#4F46E5", bgColor: "rgba(79,70,229,0.14)" };
  }
  if (
    title.includes("netflix") ||
    title.includes("spotify") ||
    title.includes("youtube") ||
    title.includes("abonelik") ||
    title.includes("dizi") ||
    cat.includes("abonelik")
  ) {
    return { name: "Abonelik", IconComp: Tv, color: "#DB2777", bgColor: "rgba(219,39,119,0.14)" };
  }
  return {
    name: bill.category && bill.category !== "Fatura" ? bill.category : bill.title || "Diğer",
    IconComp: FileText,
    color: "#64748B",
    bgColor: "rgba(100,116,139,0.14)",
  };
}


export function BudgetClient() {
    const router = useRouter();
    const { familyId, familyMembers } = useAuth();
    const { toast } = useToast();
    
    const [currentDate, setCurrentDate] = React.useState(new Date());
    const [accounts, setAccounts] = React.useState<Account[]>([]);
    const [allTransactions, setAllTransactions] = React.useState<Transaction[]>([]);
    const [categories, setCategories] = React.useState<BudgetCategory[]>([]);
    const [bills, setBills] = React.useState<Bill[]>([]);
    const [transactionTemplates, setTransactionTemplates] = React.useState<TransactionTemplate[]>([]);
    
    const [selectedAccountDetails, setSelectedAccountDetails] = React.useState<Account | null>(null);
    const [isAccountDetailsOpen, setIsAccountDetailsOpen] = React.useState(false);
    const [accountDetailsBalanceEdit, setAccountDetailsBalanceEdit] = React.useState<string>("");
    const [isEditingAccountDetailsBalance, setIsEditingAccountDetailsBalance] = React.useState(false);

    const handleOpenAccountDetails = (acc: Account) => {
        setSelectedAccountDetails(acc);
        setAccountDetailsBalanceEdit(acc.balance.toString());
        setIsEditingAccountDetailsBalance(false);
        setIsAccountDetailsOpen(true);
    };

    const handleSaveAccountDetailsBalance = async () => {
        if (selectedAccountDetails) {
            const newBal = parseFloat(accountDetailsBalanceEdit);
            if (!isNaN(newBal)) {
                await updateAccount(selectedAccountDetails.id, { balance: newBal });
                setSelectedAccountDetails({ ...selectedAccountDetails, balance: newBal });
                setIsEditingAccountDetailsBalance(false);
                toast({ title: "Bakiye güncellendi", variant: "default" });
            }
        }
    };

    const [isAccountFormOpen, setIsAccountFormOpen] = React.useState(false);
    const [isTransactionFormOpen, setIsTransactionFormOpen] = React.useState(false);
    const [isBillFormOpen, setIsBillFormOpen] = React.useState(false);
    const [initialAccountType, setInitialAccountType] = React.useState<Account['type']>('bank');
    const [isBillArchiveOpen, setIsBillArchiveOpen] = React.useState(false);
    const [billArchiveFilter, setBillArchiveFilter] = React.useState<string>('Tümü');



  const [mainTab, setMainTab] = React.useState<"day" | "month" | "bills" | "accounts">("day");
  const [txSearchQuery, setTxSearchQuery] = React.useState("");
  const [txTypeFilter, setTxTypeFilter] = React.useState<"all" | "expense" | "income">("all");
  const [txAccountFilter, setTxAccountFilter] = React.useState<string>("all");

  // Modals
  const [isTransactionModalOpen, setIsTransactionModalOpen] = React.useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = React.useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = React.useState(false);



  const [statementAccountId, setStatementAccountId] = React.useState<string | null>(null);
  const [isEditingStatementTotal, setIsEditingStatementTotal] = React.useState(false);
  const [statementTotalEdit, setStatementTotalEdit] = React.useState("");

  const [isAdjustmentFormOpen, setIsAdjustmentFormOpen] = React.useState(false);
  const [adjType, setAdjType] = React.useState<"expense" | "income">("expense");
  const [adjAmount, setAdjAmount] = React.useState("");
  const [adjDescription, setAdjDescription] = React.useState("");
  const [adjDate, setAdjDate] = React.useState(format(new Date(), "yyyy-MM-dd"));

  const [isAccountActionsOpen, setIsAccountActionsOpen] = React.useState(false);
  const [isTransactionActionsOpen, setIsTransactionActionsOpen] = React.useState(false);
  const [isBillActionsOpen, setIsBillActionsOpen] = React.useState(false);
  const [isBudgetSettingsOpen, setIsBudgetSettingsOpen] = React.useState(false);

  const [editingAccount, setEditingAccount] = React.useState<Account | null>(null);
  const [editingTransaction, setEditingTransaction] = React.useState<Transaction | null>(null);
  const [editingVirtualRecId, setEditingVirtualRecId] = React.useState<string | null>(null);
  const editingFormInitialData = React.useMemo(() => {
    if (!editingTransaction) return null;
    if (!editingVirtualRecId) return editingTransaction;
    const monthKey = editingVirtualRecId.split("_rec_")[1];
    if (!monthKey) return editingTransaction;
    const projectedDate = getRecurringOccurrenceDate(
      editingTransaction,
      monthKey,
      accounts,
    );
    return {
      ...editingTransaction,
      date: projectedDate || editingTransaction.date,
    };
  }, [editingTransaction, editingVirtualRecId, accounts]);
  const [editingBill, setEditingBill] = React.useState<Bill | null>(null);
  const [payingBill, setPayingBill] = React.useState<Bill | null>(null);
  const [selectedMenuListAccount, setSelectedMenuListAccount] = React.useState<Account | null>(null);
  const [selectedMenuListTransaction, setSelectedMenuListTransaction] = React.useState<Transaction | null>(null);
  const [selectedMenuListBill, setSelectedMenuListBill] = React.useState<Bill | null>(null);

  // Transaction form
  const [txAmount, setTxAmount] = React.useState("");
  const [txType, setTxType] = React.useState<"income" | "expense">("expense");
  const [txCategory, setTxCategory] = React.useState("Diğer");
  const [txAccountId, setTxAccountId] = React.useState("");
  const [txDate, setTxDate] = React.useState(format(new Date(), "yyyy-MM-dd"));
  const [txDescription, setTxDescription] = React.useState("");
  const [txIsInstallment, setTxIsInstallment] = React.useState(false);
  const [txInstallmentsCount, setTxInstallmentsCount] = React.useState("3");
  const [txIsRecurring, setTxIsRecurring] = React.useState(false);
  const [txIsAppliedToAccount, setTxIsAppliedToAccount] = React.useState(true);

  // Account form
  const [accName, setAccName] = React.useState("");
  const [accType, setAccType] = React.useState<"cash" | "bank" | "credit-card" | "other" | "debt">("bank");
  const [accBalance, setAccBalance] = React.useState("");
  const [accCreditLimit, setAccCreditLimit] = React.useState("");
  const [accTargetLimit, setAccTargetLimit] = React.useState("");
  const [accStatementDate, setAccStatementDate] = React.useState("");
  const [accColor, setAccColor] = React.useState<string>(CARD_PALETTE[0].hex);

  // Bill form
  const [billTitle, setBillTitle] = React.useState("");
  const [billAmount, setBillAmount] = React.useState("");
  const [billDueDate, setBillDueDate] = React.useState(format(new Date(), "yyyy-MM-dd"));
  const [billCategory, setBillCategory] = React.useState("Fatura");
  const [billIsRecurring, setBillIsRecurring] = React.useState(false);

  const [paymentAccountId, setPaymentAccountId] = React.useState("");
  const [isPaidBillsArchiveOpen, setIsPaidBillsArchiveOpen] = React.useState(false);
  const [expandedArchiveMonth, setExpandedArchiveMonth] = React.useState<string | null>(null);
  const [expandedMonth, setExpandedMonth] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!familyId) return;
    const unsubAccounts = onAccountsUpdate(setAccounts);
    const unsubTransactions = onTransactionsUpdate(setAllTransactions, subYears(new Date(), 5), addYears(new Date(), 5));
    const unsubCategories = onBudgetCategoriesUpdate(setCategories);
    const unsubBills = onBillsUpdate((data) => {
      setBills(data);
      const cepBills = data.filter((b) => {
        const t = (b.title || "").trim().toLowerCase();
        return t === "cep" || t === "cep telefonu" || t === "cep tel" || t === "cep fatura";
      });
      if (cepBills.length > 0) {
        cepBills.forEach(async (b) => {
          try {
            await updateBill(b.id, { title: "Telefon" });
          } catch (err) {
            console.warn("Error auto-migrating cep bill:", err);
          }
        });
      }
    });
    const unsubTemplates = onTransactionTemplatesUpdate(setTransactionTemplates);
    return () => {
      unsubAccounts(); unsubTransactions(); unsubCategories(); unsubBills(); unsubTemplates();
    };
  }, [familyId]);

  const applyingPendingIdsRef = React.useRef<Set<string>>(new Set());

  // Apply pending transactions
  React.useEffect(() => {
    if (accounts.length === 0 || allTransactions.length === 0) return;
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const pendingTxs = allTransactions.filter(
      tx => tx.isApplied === false && tx.date <= todayStr && !applyingPendingIdsRef.current.has(tx.id)
    );
    if (pendingTxs.length > 0) {
      pendingTxs.forEach(tx => applyingPendingIdsRef.current.add(tx.id));
      const applyPending = async () => {
        try {
          const accountDeltas: Record<string, number> = {};
          for (const tx of pendingTxs) {
            if (tx.isAppliedToAccount === false) continue;
            const acc = accounts.find(a => a.id === tx.accountId);
            if (!acc) continue;
            const isDebtAcc = acc.type === 'credit-card' || acc.type === 'debt';
            const sign = isDebtAcc
              ? (tx.type === 'expense' ? 1 : -1)
              : (tx.type === 'income' ? 1 : -1);
            if (!accountDeltas[tx.accountId]) accountDeltas[tx.accountId] = 0;
            accountDeltas[tx.accountId] += tx.amount * sign;
          }
          for (const [accId, delta] of Object.entries(accountDeltas)) {
            const acc = accounts.find(a => a.id === accId);
            if (acc && delta !== 0) {
              await updateAccount(acc.id, { balance: acc.balance + delta });
            }
          }
          for (const tx of pendingTxs) {
            await updateTransaction(tx.id, { isApplied: true });
          }
        } catch (err) {
          console.error("Pending tx apply error:", err);
          pendingTxs.forEach(tx => applyingPendingIdsRef.current.delete(tx.id));
        }
      };
      applyPending();
    }
  }, [allTransactions, accounts]);

  const calculateNewBalance = (
    acc: Account,
    type: "income" | "expense",
    amount: number,
    isRevert = false
  ): number => {
    let multiplier = type === "income" ? 1 : -1;
    if (isRevert) multiplier *= -1;
    if (acc.type === "credit-card" || acc.type === "debt") {
      multiplier *= -1;
    }
    return acc.balance + amount * multiplier;
  };

  const handleNavDate = (direction: "prev" | "next") => {
    if (mainTab === "month") {
      setCurrentDate((prev) => (direction === "prev" ? subYears(prev, 1) : addYears(prev, 1)));
    } else {
      setCurrentDate((prev) => (direction === "prev" ? subMonths(prev, 1) : addMonths(prev, 1)));
    }
  };

  const accountStats = React.useMemo(() => {
    const assets = accounts.filter(a => a.type === "cash" || a.type === "bank" || a.type === "other");
    const debts = accounts.filter(a => a.type === "credit-card" || a.type === "debt");
    const totalAssets = assets.reduce((sum, a) => sum + a.balance, 0);
    const totalDebts = debts.reduce((sum, a) => sum + a.balance, 0);
    return {
      assets,
      debts,
      totalAssets,
      totalDebts,
      netWorth: totalAssets - totalDebts,
    };
  }, [accounts]);

  const financialCalculations = React.useMemo(() => {
    const currentMonthStr = format(currentDate, "yyyy-MM");
    const currentYearStr = format(currentDate, "yyyy");

    const monthTransactions = getTransactionsForMonth(
      allTransactions,
      currentMonthStr,
      accounts
    );

    const months = eachMonthOfInterval({
      start: startOfYear(currentDate),
      end: endOfYear(currentDate),
    });

    const monthlySummaries = months.map((mStart) => {
      const monthKey = format(mStart, "yyyy-MM");
      const txs = getTransactionsForMonth(allTransactions, monthKey, accounts);
      const inc = txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
      const exp = txs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
      return {
        monthKey,
        monthName: format(mStart, "MMMM", { locale: tr }),
        income: inc,
        expense: exp,
        net: inc - exp,
      };
    });

    const monthlyIncome = monthTransactions.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const monthlyExpense = monthTransactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    const yearlyIncome = monthlySummaries.reduce((s, m) => s + m.income, 0);
    const yearlyExpense = monthlySummaries.reduce((s, m) => s + m.expense, 0);

    const daily: Record<
      string,
      {
        dateStr: string;
        dateISO: string;
        dayIncome: number;
        dayExpense: number;
        transactions: Transaction[];
      }
    > = {};

    monthTransactions
      .forEach((t) => {
        if (!daily[t.date]) {
          daily[t.date] = {
            dateStr: format(parseISO(t.date), "d MMMM EEEE", { locale: tr }),
            dateISO: t.date,
            dayIncome: 0,
            dayExpense: 0,
            transactions: [],
          };
        }
        if (t.type === "income") daily[t.date].dayIncome += t.amount;
        else daily[t.date].dayExpense += t.amount;
        daily[t.date].transactions.push(t);
      });

    const dailyGroups = Object.values(daily).sort((a, b) => b.dateISO.localeCompare(a.dateISO));
    dailyGroups.forEach((g) => g.transactions.sort((a, b) => b.date.localeCompare(a.date)));

    const monthlyCategorySpent = categories
      .filter((c) => c.limit && c.limit > 0 && c.type === "expense")
      .map((cat) => {
        const spent = monthTransactions
          .filter((t) => t.type === "expense" && t.category === cat.name)
          .reduce((s, t) => s + t.amount, 0);
        const percent = Math.min(Math.round((spent / cat.limit!) * 100), 100);
        return { ...cat, spent, percent };
      });

    const recurringExpenses = monthTransactions.filter(
      (tx) => tx.isRecurring && tx.type === "expense"
    );
    const recurringExpensesTotal = recurringExpenses.reduce((s, t) => s + t.amount, 0);

    const creditCardStatements = accounts
      .filter((a) => a.type === "credit-card")
      .map((card) => {
        const targetYear = currentDate.getFullYear();
        const targetMonth = currentDate.getMonth();
        const stmtDay = card.statementDate || 31;

        const endDate = new Date(targetYear, targetMonth, stmtDay);
        if (endDate.getMonth() !== targetMonth) endDate.setDate(0);

        const prevMonthDate = new Date(targetYear, targetMonth - 1, stmtDay);
        if (prevMonthDate.getMonth() !== (targetMonth === 0 ? 11 : targetMonth - 1)) {
          prevMonthDate.setDate(0);
        }
        const startDate = new Date(prevMonthDate);
        startDate.setDate(startDate.getDate() + 1);

        const startStr = format(startDate, "yyyy-MM-dd");
        const endStr = format(endDate, "yyyy-MM-dd");

        const directTxs = allTransactions.filter(
          (t) => t.accountId === card.id && t.date >= startStr && t.date <= endStr
        );
        const cardTxs = [...directTxs];
        const anchors = [
          new Date(startDate.getFullYear(), startDate.getMonth(), 1),
          ...(startDate.getFullYear() !== endDate.getFullYear() || startDate.getMonth() !== endDate.getMonth()
            ? [new Date(endDate.getFullYear(), endDate.getMonth(), 1)]
            : []),
        ];
        const todayStr = format(new Date(), "yyyy-MM-dd");
        for (const rtx of allTransactions) {
          if (!rtx.isRecurring || rtx.accountId !== card.id || !rtx.date) continue;
          const origDay = parseInt(rtx.date.substring(8, 10), 10) || 1;
          const startEffMonth =
            getEffectiveMonth(rtx.date, rtx.accountId, accounts) ||
            rtx.date.substring(0, 7);
          for (const anchor of anchors) {
            const y = anchor.getFullYear();
            const m = anchor.getMonth();
            const daysInMonth = new Date(y, m + 1, 0).getDate();
            const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
            const projDate = `${monthKey}-${String(Math.min(origDay, daysInMonth)).padStart(2, "0")}`;
            if (projDate <= rtx.date || projDate < startStr || projDate > endStr) continue;
            const occurrenceMonth =
              getEffectiveMonth(projDate, rtx.accountId, accounts) || monthKey;
            if (occurrenceMonth <= startEffMonth) continue;
            if (rtx.skippedMonths?.includes(occurrenceMonth)) continue;
            if (rtx.recurringUntil && occurrenceMonth > rtx.recurringUntil) continue;
            const virtualId = `${rtx.id}_rec_${occurrenceMonth}`;
            if (!cardTxs.some((o) => o.id === virtualId || o.installmentDetails?.originalTransactionId === rtx.id)) {
              cardTxs.push({ ...rtx, id: virtualId, date: projDate, isApplied: projDate <= todayStr, isRecurring: true });
            }
          }
        }

        const expenses = cardTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
        const incomes = cardTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
        const monthSpent = expenses - incomes;

        return {
          ...card,
          monthSpent,
          statementStart: startStr,
          statementEnd: endStr,
          transactions: cardTxs.sort((a, b) => b.date.localeCompare(a.date)),
        };
      });

    return {
      monthlyIncome,
      monthlyExpense,
      yearlyIncome,
      yearlyExpense,
      dailyGroups,
      monthlySummaries,
      monthlyCategorySpent,
      recurringExpenses,
      recurringExpensesTotal,
      creditCardStatements,
    };
  }, [allTransactions, currentDate, accounts]);

  let headerIncome = 0;
  let headerExpense = 0;
  let headerTotal = 0;
  let labelIncome = 'Gelir';
  let labelExpense = 'Gider';
  let labelTotal = 'Net Durum';

  if (mainTab === 'accounts') {
      headerIncome = accountStats.totalAssets;
      headerExpense = accountStats.totalDebts;
      headerTotal = headerIncome - headerExpense; 
      labelIncome = 'Varlıklar';
      labelExpense = 'Borçlar';
      labelTotal = 'Net Varlık';
  } else if (mainTab === 'month') {
      headerIncome = financialCalculations.yearlyIncome;
      headerExpense = financialCalculations.yearlyExpense;
      headerTotal = headerIncome - headerExpense;
      labelTotal = `${format(currentDate, 'yyyy')} Net Durumu`;
  } else {
      headerIncome = financialCalculations.monthlyIncome;
      headerExpense = financialCalculations.monthlyExpense;
      headerTotal = headerIncome - headerExpense;
      labelTotal = `${format(currentDate, 'MMMM', { locale: tr })} Net Durumu`;
  }

  const handleAccountSubmit = async (data: Omit<Account, 'id' | 'familyId'>) => {
      try {
          if (editingAccount) { await updateAccount(editingAccount.id, data); toast({ title: "Hesap güncellendi" }); } 
          else { await addAccount(data); toast({ title: "Yeni hesap eklendi" }); }
          setIsAccountFormOpen(false); setEditingAccount(null);
      } catch (error) { toast({ variant: "destructive", title: "Hata oluştu" }); }
  };

    const handleTransactionSubmit = async (data: any) => {
        try {
            const todayStr = format(new Date(), 'yyyy-MM-dd');
            
            if (editingTransaction) { 
                const oldTx = editingTransaction;
                const isVirtualEdit = !!editingVirtualRecId;
                const currentMonthKey = monthKeyOf(todayStr);
                const currentEffMonth =
                    getEffectiveMonth(todayStr, oldTx.accountId, accounts) ||
                    currentMonthKey;
                const oldStartMonth =
                    getEffectiveMonth(oldTx.date, oldTx.accountId, accounts) ||
                    monthKeyOf(oldTx.date);
                const newStartMonth =
                    getEffectiveMonth(data.date, data.accountId, accounts) ||
                    monthKeyOf(data.date);
                const editedOccurrenceMonth = isVirtualEdit
                    ? editingVirtualRecId!.split('_rec_')[1] || oldStartMonth
                    : oldStartMonth;
                const effectiveRecurring = data.isInstallment ? false : !!data.isRecurring;
                const hasBaseHistory =
                    oldStartMonth < currentEffMonth || oldTx.date <= todayStr;
                // Geçmiş aylar korunur: seri düzenlenen aydan itibaren kapatılır,
                // değişiklikler yeni belgeyle o aydan (veya seçilen tarihten) başlar.
                const shouldSplit =
                    oldTx.isRecurring === true &&
                    newStartMonth > oldStartMonth &&
                    (isVirtualEdit || hasBaseHistory);

                if (shouldSplit) {
                    const closeFromMonth = isVirtualEdit
                        ? (editedOccurrenceMonth < newStartMonth ? editedOccurrenceMonth : newStartMonth)
                        : newStartMonth;
                    const prevMonth = prevMonthKey(closeFromMonth);
                    const closeBoundary =
                        !isVirtualEdit && prevMonth > currentEffMonth
                            ? currentEffMonth
                            : prevMonth;
                    const closeUntil =
                        oldTx.recurringUntil && oldTx.recurringUntil < closeBoundary
                            ? oldTx.recurringUntil
                            : closeBoundary;
                    await updateTransaction(oldTx.id, { recurringUntil: closeUntil });

                    const newDoc: any = {
                        ...data,
                        isRecurring: effectiveRecurring,
                        isApplied: data.date <= todayStr,
                    };
                    const futureSkips = (oldTx.skippedMonths || []).filter(
                        (month) => month >= newStartMonth,
                    );
                    if (futureSkips.length > 0) {
                        newDoc.skippedMonths = futureSkips;
                    }
                    if (
                        oldTx.recurringUntil &&
                        oldTx.recurringUntil >= newStartMonth
                    ) {
                        newDoc.recurringUntil = oldTx.recurringUntil;
                    }
                    if (newDoc.isApplied && newDoc.isAppliedToAccount !== false) {
                        const targetAcc = accounts.find(a => a.id === newDoc.accountId);
                        if (targetAcc) {
                            await updateAccount(targetAcc.id, {
                                balance: calculateNewBalance(targetAcc, newDoc.type, newDoc.amount, false),
                            });
                        }
                    }
                    await addTransaction(newDoc);
                    toast({ title: "İşlem güncellendi" });
                } else {
                    const targetAccount1 = accounts.find(a => a.id === oldTx.accountId);
                    const targetAccount2 = accounts.find(a => a.id === data.accountId);
                    
                    const isSameAccount = oldTx.accountId === data.accountId;
                    const newIsApplied = data.date <= todayStr;
                    data.isApplied = newIsApplied;
                    
                    if (isSameAccount && targetAccount1) {
                         let tempBalance = targetAccount1.balance;
                         if ((oldTx.isApplied || oldTx.isApplied === undefined) && oldTx.isAppliedToAccount !== false) {
                             tempBalance = calculateNewBalance({ ...targetAccount1, balance: tempBalance }, oldTx.type, oldTx.amount, true);
                         }
                         if (newIsApplied && data.isAppliedToAccount !== false) {
                             tempBalance = calculateNewBalance({ ...targetAccount1, balance: tempBalance }, data.type, data.amount, false);
                         }
                         await updateAccount(targetAccount1.id, { balance: tempBalance });
                    } else {
                         if ((oldTx.isApplied || oldTx.isApplied === undefined) && oldTx.isAppliedToAccount !== false && targetAccount1) {
                             const revertedBalance = calculateNewBalance(targetAccount1, oldTx.type, oldTx.amount, true);
                             await updateAccount(targetAccount1.id, { balance: revertedBalance });
                         }
                         if (newIsApplied && data.isAppliedToAccount !== false && targetAccount2) {
                             const newBalance = calculateNewBalance(targetAccount2, data.type, data.amount, false);
                             await updateAccount(targetAccount2.id, { balance: newBalance });
                         }
                    }
                    if (oldTx.isRecurring === true && !effectiveRecurring) {
                        // Düzenli seri kapatılıyor: bu aya kadarki tekrarlar geçmişte kalır.
                        const keepUntil =
                            oldTx.recurringUntil &&
                            oldTx.recurringUntil < currentEffMonth
                                ? oldTx.recurringUntil
                                : currentEffMonth;
                        await updateTransaction(oldTx.id, {
                            ...data,
                            isRecurring: true,
                            recurringUntil: keepUntil,
                        });
                    } else {
                        await updateTransaction(oldTx.id, data); 
                    }
                    toast({ title: "İşlem güncellendi" }); 
                }
            } 
            else { 
                if (data.isInstallment && data.installmentDetails?.total > 1) {
                    const totalCount = data.installmentDetails.total;
                    const baseInstallment = Math.floor((data.amount / totalCount) * 100) / 100;
                    const remainder = Math.round((data.amount - baseInstallment * totalCount) * 100) / 100;
                    const runningBalances: Record<string, number> = {};
                    
                    for (let i = 0; i < totalCount; i++) {
                        const date = addMonths(parseISO(data.date), i);
                        const dateStr = format(date, 'yyyy-MM-dd');
                        const isApplied = dateStr <= todayStr;
                        const installmentAmount = i === 0 ? Math.round((baseInstallment + remainder) * 100) / 100 : baseInstallment;
                        
                        const txData = {
                            ...data,
                            amount: installmentAmount,
                            date: dateStr,
                            isApplied,
                            title: `${data.category || 'Taksit'} (${i + 1}/${totalCount})`,
                            installmentDetails: { current: i + 1, total: totalCount }
                        };
                        
                        if (isApplied && txData.isAppliedToAccount !== false) {
                            const acc = accounts.find(a => a.id === txData.accountId);
                            if (acc) {
                                const currentBal = runningBalances[acc.id] !== undefined ? runningBalances[acc.id] : acc.balance;
                                const newBalance = calculateNewBalance({ ...acc, balance: currentBal }, txData.type, txData.amount, false);
                                runningBalances[acc.id] = newBalance;
                            }
                        }
                        await addTransaction(txData);
                    }
                    for (const [accId, newBalance] of Object.entries(runningBalances)) {
                        await updateAccount(accId, { balance: newBalance });
                    }
                    toast({ title: "Taksitli işlemler eklendi" });
                } else {
                    const isApplied = data.date <= todayStr;
                    data.isApplied = isApplied;
                    
                    if (isApplied && data.isAppliedToAccount !== false) {
                        const acc = accounts.find(a => a.id === data.accountId);
                        if (acc) {
                            const newBalance = calculateNewBalance(acc, data.type, data.amount, false);
                            await updateAccount(acc.id, { balance: newBalance });
                        }
                    }
                    await addTransaction(data); 
                    toast({ title: "Yeni işlem eklendi" }); 
                }
            }
            setIsTransactionFormOpen(false); setEditingTransaction(null); setEditingVirtualRecId(null);
        } catch (error) { toast({ variant: "destructive", title: "Hata oluştu" }); }
    }
    
    const handleDeleteAccount = async (id: string) => {
        try { await deleteAccount(id); toast({ title: "Hesap Silindi", variant: 'destructive'}); } 
        catch (error) { toast({ variant: "destructive", title: "Hata oluştu" }); }
    }
    
    const handleDeleteTransaction = async (id: string) => {
        try {
            if (id.includes('_rec_')) {
                const [origId, monthKey] = id.split('_rec_');
                const origTx = allTransactions.find(t => t.id === origId);
                if (origTx && monthKey) {
                    const nextSkipped = Array.from(new Set([...(origTx.skippedMonths || []), monthKey]));
                    await updateTransaction(origId, { skippedMonths: nextSkipped });
                    toast({ title: "Düzenli işlem bu ay için atlandı" });
                }
                return;
            }
            const tx = allTransactions.find(t => t.id === id);
            if (tx) {
                if ((tx.isApplied || tx.isApplied === undefined) && tx.isAppliedToAccount !== false) {
                    const acc = accounts.find(a => a.id === tx.accountId);
                    if (acc) {
                        const isDebtAcc = acc.type === 'credit-card' || acc.type === 'debt';
                        let multiplier = tx.type === 'income' ? 1 : -1;
                        if (isDebtAcc) multiplier = tx.type === 'expense' ? 1 : -1;
                        const revertedBalance = acc.balance - (tx.amount * multiplier);
                        await updateAccount(acc.id, { balance: revertedBalance });
                    }
                }
            }
            await deleteTransaction(id); 
            toast({ title: "İşlem silindi", variant: 'destructive' }); 
        } 
        catch (error: any) { console.error("İşlem silme hatası:", error); toast({ variant: "destructive", title: "Hata oluştu", description: error?.message || "Bilinmeyen hata" }); }
    }
    
    const openAccountForm = (account: Account | null, type: Account['type'] = 'bank') => { 
        setEditingAccount(account); 
        setInitialAccountType(type);
        setIsAccountFormOpen(true); 
    }
    const openTransactionForm = (transaction: Transaction | null) => {
        if (transaction && transaction.id.includes('_rec_')) {
            const origId = transaction.id.split('_rec_')[0];
            const orig = allTransactions.find(t => t.id === origId);
            setEditingVirtualRecId(transaction.id);
            setEditingTransaction(orig || transaction);
        } else {
            setEditingVirtualRecId(null);
            setEditingTransaction(transaction);
        }
        setIsTransactionFormOpen(true);
    }

    const handleBillSubmit = async (data: any) => {
        try {
            if (editingBill) {
                await updateBill(editingBill.id, data);
                toast({ title: "Fatura güncellendi" });
                const oldTitle = (editingBill.title || "").trim().toLowerCase();
                const newTitle = (data.title || "").trim();
                if (oldTitle && newTitle && oldTitle !== newTitle.toLowerCase()) {
                    const related = bills.filter(b => b.id !== editingBill.id && (b.title || "").trim().toLowerCase() === oldTitle);
                    related.forEach(async (rb) => {
                        try { await updateBill(rb.id, { title: newTitle }); } catch (e) {}
                    });
                }
            } 
            else { await addBill(data); toast({ title: "Yeni fatura eklendi" }); }
            setIsBillFormOpen(false); setEditingBill(null);
        } catch (error) { toast({ variant: "destructive", title: "Hata oluştu" }); }
    };
    
    const handleDeleteBill = async (id: string) => {
        try { await deleteBill(id); toast({ title: "Fatura silindi", variant: 'destructive'}); } 
        catch (error: any) { console.error("Fatura silme hatası:", error); toast({ variant: "destructive", title: "Hata oluştu", description: error?.message || "Bilinmeyen hata" }); }
    };
    
    const openBillForm = (bill: Bill | null) => { setEditingBill(bill); setIsBillFormOpen(true); };

    const handlePayBill = async () => {
        if (!payingBill || !paymentAccountId) return;
        try {
            const acc = accounts.find(a => a.id === paymentAccountId);
            if (acc) {
                const isDebtAcc = acc.type === 'credit-card' || acc.type === 'debt';
                const nextBal = isDebtAcc ? acc.balance + payingBill.amount : acc.balance - payingBill.amount;
                await updateAccount(acc.id, { balance: nextBal });
            }
            
            const txData = {
                amount: payingBill.amount,
                type: 'expense' as const,
                accountId: paymentAccountId,
                category: payingBill.category || 'Fatura',
                date: format(new Date(), 'yyyy-MM-dd'),
                isInstallment: false,
                isRecurring: false,
                isAppliedToAccount: true,
                isApplied: true,
                description: payingBill.title
            };
            await addTransaction(txData);
            await updateBill(payingBill.id, {
                isPaid: true,
                paidDate: new Date().toISOString(),
                paidAccountId: paymentAccountId
            });
            if (payingBill.isRecurring && payingBill.dueDate) {
                try {
                    const parsedDue = parseISO(payingBill.dueDate);
                    if (!isNaN(parsedDue.getTime())) {
                        await addBill({
                            title: payingBill.title,
                            amount: payingBill.amount,
                            dueDate: format(addMonths(parsedDue, 1), 'yyyy-MM-dd'),
                            category: payingBill.category || 'Fatura',
                            isRecurring: true,
                            isPaid: false
                        });
                    }
                } catch {}
            }
            toast({ title: "Fatura başarıyla ödendi" });
            setPayingBill(null);
            setPaymentAccountId("");
        } catch (error) {
            toast({ variant: "destructive", title: "Ödeme başarısız" });
        }
    };

    const billArchiveData = React.useMemo(() => {
        const paidBills = bills.filter(b => b.isPaid && b.paidDate);
        if (paidBills.length === 0) return [];
        
        const last6Months = Array.from({length: 6}).map((_, i) => subMonths(new Date(), 5 - i));
        
        const data = last6Months.map(monthDate => {
            const monthName = format(monthDate, 'MMM', { locale: tr });
            const monthBills = paidBills.filter(b => isSameMonth(parseISO(b.paidDate!), monthDate));
            
            const point: any = { name: monthName };
            
            if (billArchiveFilter === 'Tümü') {
                point['Toplam'] = monthBills.reduce((acc, b) => acc + b.amount, 0);
            } else {
                point[billArchiveFilter] = monthBills
                    .filter(b => b.title === billArchiveFilter)
                    .reduce((acc, b) => acc + b.amount, 0);
            }
            return point;
        });
        
        return data;
    }, [bills, billArchiveFilter]);

    const uniqueBillTitles = React.useMemo(() => {
        const titles = new Set<string>();
        bills.filter(b => b.isPaid).forEach(b => titles.add(b.title));
        return Array.from(titles);
    }, [bills]);

    const paidBillsMonthlySummary = React.useMemo(() => {
        const paidList = bills.filter(b => b.isPaid);
        if (paidList.length === 0) return [];

        const monthMap: Record<string, { monthKey: string; monthDate: Date; bills: Bill[] }> = {};

        paidList.forEach((bill) => {
            const dateStr = bill.paidDate || bill.dueDate;
            const monthKey = dateStr.substring(0, 7);
            if (!monthMap[monthKey]) {
                let parsedDate = new Date();
                try {
                    parsedDate = parseISO(dateStr.length === 7 ? `${dateStr}-01` : dateStr);
                } catch {
                    parsedDate = new Date();
                }
                monthMap[monthKey] = {
                    monthKey,
                    monthDate: parsedDate,
                    bills: [],
                };
            }
            monthMap[monthKey].bills.push(bill);
        });

        const sortedMonths = Object.values(monthMap).sort((a, b) => b.monthKey.localeCompare(a.monthKey));

        return sortedMonths.map((m, idx) => {
            const totalAmount = m.bills.reduce((sum, b) => sum + b.amount, 0);

            const catMap: Record<string, { name: string; total: number; count: number; bills: Bill[]; info: ReturnType<typeof getBillCategoryInfo> }> = {};

            m.bills.forEach((b) => {
                const info = getBillCategoryInfo(b);
                if (!catMap[info.name]) {
                    catMap[info.name] = {
                        name: info.name,
                        total: 0,
                        count: 0,
                        bills: [],
                        info,
                    };
                }
                catMap[info.name].total += b.amount;
                catMap[info.name].count += 1;
                catMap[info.name].bills.push(b);
            });

            const categories = Object.values(catMap).sort((a, b) => b.total - a.total);
            const prevMonth = sortedMonths[idx + 1];
            let diffAmount = 0;
            let diffPercent = 0;
            let hasPrevMonth = false;

            if (prevMonth) {
                hasPrevMonth = true;
                const prevTotal = prevMonth.bills.reduce((s, b) => s + b.amount, 0);
                diffAmount = totalAmount - prevTotal;
                diffPercent = prevTotal > 0 ? Math.round(((totalAmount - prevTotal) / prevTotal) * 100) : 0;
            }

            const categoriesWithDiff = categories.map((cat) => {
                let catDiffAmount = 0;
                let catDiffPercent = 0;
                let hasPrevCat = false;

                if (prevMonth) {
                    const prevCatBills = prevMonth.bills.filter(b => getBillCategoryInfo(b).name === cat.name);
                    if (prevCatBills.length > 0) {
                        hasPrevCat = true;
                        const prevCatTotal = prevCatBills.reduce((s, b) => s + b.amount, 0);
                        catDiffAmount = cat.total - prevCatTotal;
                        catDiffPercent = prevCatTotal > 0 ? Math.round(((cat.total - prevCatTotal) / prevCatTotal) * 100) : 0;
                    }
                }

                const percentOfTotal = totalAmount > 0 ? Math.round((cat.total / totalAmount) * 100) : 0;

                return {
                    ...cat,
                    percentOfTotal,
                    hasPrevCat,
                    catDiffAmount,
                    catDiffPercent,
                };
            });

            return {
                monthKey: m.monthKey,
                monthName: format(m.monthDate, "MMMM yyyy", { locale: tr }),
                shortMonth: format(m.monthDate, "MMM yy", { locale: tr }),
                totalAmount,
                billCount: m.bills.length,
                hasPrevMonth,
                diffAmount,
                diffPercent,
                categories: categoriesWithDiff,
                bills: m.bills.sort((a, b) => (b.paidDate || b.dueDate).localeCompare(a.paidDate || a.dueDate)),
            };
        });
    }, [bills]);

    // --- KATEGORİ BÜTÇE LİMİTLERİ (Aylık) ---
    const limitedCategories = React.useMemo(() => {
        const limited = categories.filter(c => c.limit && c.limit > 0 && c.type === 'expense');
        
        return limited.map(cat => {
            const spent = allTransactions.filter(tx => 
                tx.type === 'expense' && 
                tx.category === cat.name &&
                getEffectiveMonth(tx.date, tx.accountId, accounts) === format(currentDate, 'yyyy-MM')
            ).reduce((sum, tx) => sum + tx.amount, 0);
            
            return {
                ...cat,
                spent,
                percent: Math.min(Math.round((spent / cat.limit!) * 100), 100)
            };
        });
    }, [categories, allTransactions, currentDate]);
    // --- SABİT GİDERLER (Abonelikler vb.) ---
    const recurringExpenses = React.useMemo(() => {
        const viewedYear = format(currentDate, 'yyyy');
        return allTransactions.filter((tx: any) => tx.isRecurring && (!tx.date || tx.date.substring(0, 4) <= viewedYear));
    }, [allTransactions, currentDate]);
    const recurringExpensesTotal = recurringExpenses
        .filter((tx) => tx.type === 'expense')
        .reduce((sum, tx) => sum + tx.amount, 0);

    const dateDisplayFormat = mainTab === 'month' ? 'yyyy' : 'MMMM yyyy';
    const { dailyGroups, monthlySummaries, creditCardStatements } = financialCalculations;

    const filteredDailyGroups = React.useMemo(() => {
        const q = txSearchQuery.trim().toLowerCase();
        if (!q && txTypeFilter === 'all' && txAccountFilter === 'all') return dailyGroups;

        return dailyGroups
            .map((group) => {
                const filteredTxs = group.transactions.filter((tx) => {
                    if (txTypeFilter !== 'all' && tx.type !== txTypeFilter) return false;
                    if (txAccountFilter !== 'all' && tx.accountId !== txAccountFilter) return false;
                    if (q) {
                        const accName = accounts.find(a => a.id === tx.accountId)?.name || "";
                        const hay = `${tx.category} ${tx.description || ""} ${accName}`.toLowerCase();
                        if (!hay.includes(q)) return false;
                    }
                    return true;
                });
                const dayIncome = filteredTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
                const dayExpense = filteredTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
                return { ...group, transactions: filteredTxs, dayIncome, dayExpense };
            })
            .filter(g => g.transactions.length > 0);
    }, [dailyGroups, txSearchQuery, txTypeFilter, txAccountFilter, accounts]);

    const categoryBreakdown = React.useMemo(() => {
        const monthStr = format(currentDate, "yyyy-MM");
        const monthTxs = getTransactionsForMonth(allTransactions, monthStr, accounts).filter(t => t.type === 'expense');
        const totalExp = monthTxs.reduce((s, t) => s + t.amount, 0);
        if (totalExp <= 0) return [];
        const map: Record<string, number> = {};
        monthTxs.forEach(t => {
            const key = t.category || 'Diğer';
            map[key] = (map[key] || 0) + t.amount;
        });
        return Object.entries(map)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, amount]) => {
                const customCat = categories.find(c => c.name === name);
                const conf = categoryConfig[name];
                return {
                    name,
                    amount,
                    percent: Math.round((amount / totalExp) * 100),
                    color: customCat?.color || '#B5533A',
                    icon: customCat?.icon,
                    IconComp: conf?.icon || CircleEllipsis,
                };
            });
    }, [allTransactions, currentDate, accounts, categories]);

    const pendingBills = React.useMemo(() => bills.filter(b => !b.isPaid), [bills]);
    const pendingBillsTotal = React.useMemo(() => pendingBills.reduce((s, b) => s + b.amount, 0), [pendingBills]);
    const savingsRate = headerIncome > 0 && mainTab !== 'accounts'
        ? Math.max(0, Math.round(((headerIncome - headerExpense) / headerIncome) * 100))
        : 0;

    return (
        <div className="min-h-[100dvh] font-sans pb-[calc(100px+env(safe-area-inset-bottom))] md:pb-12 relative bg-[#EFEAE1]">
            
            {/* ─── DESKTOP WEB NAVIGATION BAR ─── */}
            <header className="hidden md:block sticky top-0 z-30 bg-[#FAF8F4]/90 backdrop-blur-xl border-b border-[#2B2420]/10 shadow-[0_1px_12px_rgba(43,36,28,0.04)]">
                <div className="max-w-[1440px] mx-auto px-6 h-[74px] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            onClick={() => router.back()}
                            className="w-9 h-9 rounded-xl bg-[#EFEAE1] hover:bg-[#E5DEC9] text-[#2B2420] flex items-center justify-center transition-colors shrink-0"
                            title="Geri"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#3B2145] via-[#7A3B57] to-[#C1653F] flex items-center justify-center text-white shadow-sm shrink-0">
                            <Wallet className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-base font-black text-[#2B2420] tracking-tight leading-none truncate">Aile Finansı</h1>
                            <p className="text-[11px] font-semibold text-[#75695C] mt-1 truncate">Bütçe, Kartlar & Faturalar</p>
                        </div>

                        {mainTab !== 'accounts' && mainTab !== 'bills' && (
                            <div className="hidden xl:flex items-center gap-1 ml-4 bg-[#EFEAE1] p-1 rounded-xl border border-[#2B2420]/8">
                                <button onClick={() => handleNavDate('prev')} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white text-[#3E7C74] transition-colors">
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                <span className="px-2.5 text-xs font-extrabold text-[#2B2420] capitalize min-w-[110px] text-center">
                                    {mainTab === 'month' ? `${format(currentDate, "yyyy")} Yılı` : format(currentDate, "MMMM yyyy", { locale: tr })}
                                </span>
                                <button onClick={() => handleNavDate('next')} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white text-[#3E7C74] transition-colors">
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Desktop Segmented Navigation */}
                    <nav className="bg-[#EFEAE1] p-1 rounded-2xl flex items-center gap-1 border border-[#2B2420]/8">
                        {(
                            [
                                { id: "day", label: "Günlük", icon: CalendarIcon },
                                { id: "month", label: "Aylık", icon: BarChart2 },
                                { id: "bills", label: "Faturalar", icon: FileText, count: pendingBills.length },
                                { id: "accounts", label: "Hesaplar", icon: Wallet },
                            ] as const
                        ).map((t) => {
                            const Icon = t.icon;
                            const isActive = mainTab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    onClick={() => setMainTab(t.id)}
                                    className={cn(
                                        "px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer",
                                        isActive
                                            ? "bg-[#2B2420] text-white shadow-sm"
                                            : "text-[#75695C] hover:text-[#2B2420] hover:bg-white/50"
                                    )}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{t.label}</span>
                                    {"count" in t && t.count > 0 && (
                                        <span className={cn(
                                            "px-1.5 py-0.5 text-[10px] font-black rounded-full leading-none",
                                            isActive ? "bg-white/20 text-white" : "bg-[#B5533A]/15 text-[#B5533A]"
                                        )}>
                                            {t.count}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>

                    {/* Desktop Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href="/budget/stats"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFEAE1] hover:bg-[#E5DEC9] text-[#2B2420] text-xs font-bold border border-[#2B2420]/8 transition-colors"
                        >
                            <BarChart2 className="w-3.5 h-3.5 text-[#3E7C74]" />
                            <span className="hidden lg:inline">Analiz</span>
                        </Link>
                        <button
                            onClick={() => openBillForm(null)}
                            className="hidden lg:inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-[#F1ECE2] text-[#2B2420] text-xs font-bold border border-[#2B2420]/10 shadow-xs transition-colors"
                        >
                            <Plus className="w-3.5 h-3.5 text-[#7A3B57]" /> Fatura
                        </button>
                        <button
                            onClick={() => openAccountForm(null, 'bank')}
                            className="hidden lg:inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-[#F1ECE2] text-[#2B2420] text-xs font-bold border border-[#2B2420]/10 shadow-xs transition-colors"
                        >
                            <Plus className="w-3.5 h-3.5 text-[#3E7C74]" /> Hesap
                        </button>
                        <button
                            onClick={() => {
                                if (mainTab === 'accounts') openAccountForm(null, 'bank');
                                else if (mainTab === 'bills') openBillForm(null);
                                else openTransactionForm(null);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#3B2145] via-[#7A3B57] to-[#C1653F] text-white hover:opacity-95 text-xs font-black shadow-md transition-all active:scale-95"
                        >
                            <Plus className="w-4 h-4" />
                            <span>{mainTab === 'accounts' ? 'Hesap Ekle' : mainTab === 'bills' ? 'Fatura Ekle' : 'Yeni İşlem'}</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* ─── DESKTOP WEB KPI RIBBON ─── */}
            <div className="hidden md:grid grid-cols-4 gap-5 max-w-[1440px] mx-auto px-6 pt-6">
                <div className="rounded-[24px] p-5 bg-gradient-to-br from-[#3B2145] via-[#7A3B57] to-[#C1653F] text-white shadow-lg relative overflow-hidden flex flex-col justify-between min-h-[126px]">
                    <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10 blur-xl pointer-events-none" />
                    <div className="flex items-center justify-between relative z-10">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-white/80">{labelTotal}</span>
                        <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur-sm">
                            <Sparkles className="w-4 h-4 text-white" />
                        </div>
                    </div>
                    <div className="relative z-10 mt-3">
                        <p className="text-2xl lg:text-3xl font-black tracking-tight tabular-nums">₺{headerTotal.toLocaleString('tr-TR')}</p>
                        <p className="text-[11px] font-semibold text-white/75 mt-1 capitalize">
                            {mainTab === 'accounts' ? `${accounts.length} Aktif Hesap` : mainTab === 'month' ? `${format(currentDate, 'yyyy')} Yılı Toplamı` : format(currentDate, 'MMMM yyyy', { locale: tr })}
                        </p>
                    </div>
                </div>

                <div className="rounded-[24px] p-5 bg-[#FAF8F4] border border-[#2B2420]/8 shadow-sm flex flex-col justify-between min-h-[126px]">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#75695C]">{labelIncome}</span>
                        <div className="w-9 h-9 rounded-xl bg-[#3F7D53]/12 flex items-center justify-center">
                            <ArrowDownLeft className="w-4 h-4 text-[#3F7D53]" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <p className="text-2xl font-black text-[#2B2420] tracking-tight tabular-nums">₺{headerIncome.toLocaleString('tr-TR')}</p>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3F7D53] mt-1">
                            <TrendingUp className="w-3 h-3" /> {mainTab === 'accounts' ? `${accountStats.assets.length} Varlık Hesabı` : 'Giriş Toplamı'}
                        </span>
                    </div>
                </div>

                <div className="rounded-[24px] p-5 bg-[#FAF8F4] border border-[#2B2420]/8 shadow-sm flex flex-col justify-between min-h-[126px]">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#75695C]">{labelExpense}</span>
                        <div className="w-9 h-9 rounded-xl bg-[#B5533A]/12 flex items-center justify-center">
                            <ArrowUpRight className="w-4 h-4 text-[#B5533A]" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <p className="text-2xl font-black text-[#2B2420] tracking-tight tabular-nums">₺{headerExpense.toLocaleString('tr-TR')}</p>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B5533A] mt-1">
                            <TrendingDown className="w-3 h-3" /> {mainTab === 'accounts' ? `${accountStats.debts.length} Borç / Kart` : 'Çıkış Toplamı'}
                        </span>
                    </div>
                </div>

                <div
                    onClick={() => setMainTab('bills')}
                    className="rounded-[24px] p-5 bg-[#FAF8F4] border border-[#2B2420]/8 shadow-sm flex flex-col justify-between min-h-[126px] cursor-pointer hover:border-[#3E7C74]/40 transition-colors"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-[#75695C]">
                            {mainTab === 'accounts' ? 'Bekleyen Faturalar' : 'Tasarruf & Faturalar'}
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-[#3E7C74]/12 flex items-center justify-center">
                            <PiggyBank className="w-4 h-4 text-[#3E7C74]" />
                        </div>
                    </div>
                    <div className="mt-3 space-y-2">
                        {mainTab !== 'accounts' ? (
                            <>
                                <div className="flex items-baseline justify-between">
                                    <p className="text-2xl font-black text-[#3E7C74] tabular-nums">%{savingsRate}</p>
                                    <span className="text-[11px] font-bold text-[#75695C]">
                                        {pendingBills.length > 0 ? `${pendingBills.length} Fatura (₺${pendingBillsTotal.toLocaleString('tr-TR')})` : 'Bekleyen Fatura Yok'}
                                    </span>
                                </div>
                                <div className="h-1.5 w-full bg-[#EFEAE1] rounded-full overflow-hidden">
                                    <div className="h-full bg-[#3E7C74] rounded-full transition-all" style={{ width: `${savingsRate}%` }} />
                                </div>
                            </>
                        ) : (
                            <div>
                                <p className="text-2xl font-black text-[#2B2420] tabular-nums">₺{pendingBillsTotal.toLocaleString('tr-TR')}</p>
                                <p className="text-[11px] font-bold text-[#B5533A] mt-1">{pendingBills.length} Ödenmemiş Fatura</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ─── MOBILE HEADER BANNER ─── */}
            <div className="md:hidden bg-gradient-to-br from-[#3B2145] via-[#7A3B57] to-[#C1653F] pt-[calc(env(safe-area-inset-top)+16px)] pb-10 px-4 rounded-b-[32px] relative z-10 overflow-hidden shadow-md">
                <div className="absolute top-[-30px] right-[-20px] w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                <div className="absolute bottom-[-40px] left-[-30px] w-56 h-56 rounded-full bg-black/10 blur-2xl pointer-events-none" />

                <div className="relative z-10">
                    <div className="flex justify-between items-center mb-5">
                        <button onClick={() => router.back()} className="w-9 h-9 rounded-full bg-black/20 flex items-center justify-center transition-colors hover:bg-black/30">
                            <ChevronLeft className="w-5 h-5 text-white" />
                        </button>
                        <div className="flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-white/85" />
                            <h1 className="text-white text-base font-bold tracking-wide">Bütçe Takibi</h1>
                        </div>
                        <Link href="/budget/stats" className="w-9 h-9 rounded-full bg-black/20 flex items-center justify-center transition-colors hover:bg-black/30">
                            <BarChart2 className="w-4 h-4 text-white" />
                        </Link>
                    </div>

                    <div className="text-center mb-5">
                        <p className="text-white/80 text-xs font-bold uppercase tracking-widest mb-1">{labelTotal}</p>
                        <p className="text-white text-3xl font-black tracking-tight">₺{headerTotal.toLocaleString('tr-TR')}</p>
                    </div>

                    <div className="flex gap-3">
                        <div className="flex-1 bg-white/15 rounded-2xl p-3 flex items-center gap-3 backdrop-blur-sm border border-white/10">
                            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                                <ArrowDownLeft className="w-4 h-4 text-[#EAF4E8]" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-white/80 text-[10px] font-bold uppercase tracking-wider">{labelIncome}</p>
                                <p className="text-white text-sm font-bold truncate">₺{headerIncome.toLocaleString('tr-TR')}</p>
                            </div>
                        </div>
                        <div className="flex-1 bg-white/15 rounded-2xl p-3 flex items-center gap-3 backdrop-blur-sm border border-white/10">
                            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                                <ArrowUpRight className="w-4 h-4 text-[#F7E3DA]" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-white/80 text-[10px] font-bold uppercase tracking-wider">{labelExpense}</p>
                                <p className="text-white text-sm font-bold truncate">₺{headerExpense.toLocaleString('tr-TR')}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="md:hidden px-4 -mt-6 relative z-20 max-w-3xl mx-auto">
                <div className="bg-[#F8F5EF] rounded-full p-1.5 flex shadow-md border border-[rgba(43,36,28,0.08)]">
                    <Tabs value={mainTab} onValueChange={setMainTab as any} className="w-full">
                        <TabsList className="bg-transparent w-full flex p-0 h-[44px] gap-1">
                            <TabsTrigger value="day" className={cn("flex-1 rounded-full h-full flex flex-row items-center justify-center gap-1.5 text-xs font-bold transition-all data-[state=active]:bg-[#2B2420] data-[state=active]:text-white data-[state=active]:shadow-md text-[#A79C8D] hover:bg-[#F1ECE2]")}>
                                <CalendarIcon className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Günlük</span>
                            </TabsTrigger>
                            <TabsTrigger value="month" className={cn("flex-1 rounded-full h-full flex flex-row items-center justify-center gap-1.5 text-xs font-bold transition-all data-[state=active]:bg-[#2B2420] data-[state=active]:text-white data-[state=active]:shadow-md text-[#A79C8D] hover:bg-[#F1ECE2]")}>
                                <BarChart2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Aylık</span>
                            </TabsTrigger>
                            <TabsTrigger value="bills" className={cn("flex-1 rounded-full h-full flex flex-row items-center justify-center gap-1.5 text-xs font-bold transition-all data-[state=active]:bg-[#2B2420] data-[state=active]:text-white data-[state=active]:shadow-md text-[#A79C8D] hover:bg-[#F1ECE2]")}>
                                <FileText className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Faturalar</span>
                            </TabsTrigger>
                            <TabsTrigger value="accounts" className={cn("flex-1 rounded-full h-full flex flex-row items-center justify-center gap-1.5 text-xs font-bold transition-all data-[state=active]:bg-[#2B2420] data-[state=active]:text-white data-[state=active]:shadow-md text-[#A79C8D] hover:bg-[#F1ECE2]")}>
                                <Wallet className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Hesaplar</span>
                            </TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>
            </div>

            <div className="max-w-[1440px] mx-auto px-4 md:px-6 pt-5 pb-24 space-y-6">
                
                {mainTab === 'day' && (
                    <>
                        {/* Mobile Month Nav (also visible on md-lg before xl header stepper shows) */}
                        <div className="xl:hidden flex flex-wrap justify-between items-center gap-3 bg-[#FAF8F4] rounded-2xl p-2 md:px-4 shadow-sm border border-[rgba(43,36,28,0.08)]">
                            <button onClick={() => handleNavDate('prev')} className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-[#F1ECE2] text-[#3E7C74] transition-colors"><ChevronLeft className="w-5 h-5"/></button>
                            <span className="font-bold text-[#2B2420] md:text-base capitalize">{format(currentDate, "MMMM yyyy", { locale: tr })}</span>
                            <button onClick={() => handleNavDate('next')} className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-[#F1ECE2] text-[#3E7C74] transition-colors"><ChevronRight className="w-5 h-5"/></button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                            <div className="lg:col-span-8 space-y-4">
                                {/* Web Search & Filter Toolbar */}
                                <div className="bg-[#FAF8F4] rounded-[22px] p-3.5 border border-[#2B2420]/8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="relative flex-1 min-w-0">
                                        <Search className="w-4 h-4 text-[#A79C8D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="text"
                                            value={txSearchQuery}
                                            onChange={(e) => setTxSearchQuery(e.target.value)}
                                            placeholder="İşlem, kategori veya hesap ara..."
                                            className="w-full h-9 pl-9 pr-8 rounded-xl bg-[#EFEAE1]/70 text-xs font-semibold text-[#2B2420] placeholder:text-[#A79C8D] focus:outline-none focus:ring-2 focus:ring-[#3E7C74]/30"
                                        />
                                        {txSearchQuery && (
                                            <button onClick={() => setTxSearchQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A79C8D] hover:text-[#2B2420]">
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap">
                                        <div className="flex bg-[#EFEAE1] p-1 rounded-xl">
                                            {(
                                                [
                                                    { id: "all", label: "Tümü" },
                                                    { id: "expense", label: "Gider" },
                                                    { id: "income", label: "Gelir" },
                                                ] as const
                                            ).map((ft) => (
                                                <button
                                                    key={ft.id}
                                                    onClick={() => setTxTypeFilter(ft.id)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all",
                                                        txTypeFilter === ft.id ? "bg-[#2B2420] text-white shadow-xs" : "text-[#75695C] hover:text-[#2B2420]"
                                                    )}
                                                >
                                                    {ft.label}
                                                </button>
                                            ))}
                                        </div>

                                        {accounts.length > 0 && (
                                            <select
                                                value={txAccountFilter}
                                                onChange={(e) => setTxAccountFilter(e.target.value)}
                                                className="h-8 px-2.5 rounded-xl bg-[#EFEAE1] text-[11px] font-bold text-[#2B2420] border-0 focus:outline-none focus:ring-2 focus:ring-[#3E7C74]/30 max-w-[140px]"
                                            >
                                                <option value="all">Tüm Hesaplar</option>
                                                {accounts.map(acc => (
                                                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                                                ))}
                                            </select>
                                        )}
                                    </div>
                                </div>

                                {filteredDailyGroups.length === 0 ? (
                                    <div className="bg-[#FAF8F4] rounded-[24px] p-12 flex flex-col items-center justify-center border border-[rgba(43,36,28,0.08)] shadow-sm">
                                        <Wallet className="w-9 h-9 text-[#A79C8D] mb-2" />
                                        <p className="text-sm font-bold text-[#75695C]">
                                            {dailyGroups.length === 0 ? "Bu ay işlem kaydı bulunmuyor." : "Filtreye uygun işlem bulunamadı."}
                                        </p>
                                        {dailyGroups.length > 0 && (
                                            <button
                                                onClick={() => { setTxSearchQuery(""); setTxTypeFilter("all"); setTxAccountFilter("all"); }}
                                                className="mt-3 px-4 py-1.5 rounded-full bg-[#EFEAE1] text-xs font-bold text-[#3E7C74] hover:bg-[#E5DEC9]"
                                            >
                                                Filtreleri Temizle
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    filteredDailyGroups.map((group) => (
                                        <div key={group.dateISO} className="mb-4">
                                            <div className="flex justify-between items-center mb-2 px-1.5">
                                                <span className="text-xs font-black text-[#75695C] uppercase tracking-wider">{group.dateStr}</span>
                                                <div className="flex gap-1.5">
                                                    {group.dayIncome > 0 && <span className="text-[11px] font-black text-[#3F7D53] bg-[#3F7D53]/12 px-2.5 py-0.5 rounded-full tabular-nums">+₺{group.dayIncome.toLocaleString('tr-TR')}</span>}
                                                    {group.dayExpense > 0 && <span className="text-[11px] font-black text-[#B5533A] bg-[#B5533A]/12 px-2.5 py-0.5 rounded-full tabular-nums">-₺{group.dayExpense.toLocaleString('tr-TR')}</span>}
                                                </div>
                                            </div>
                                            <div className="bg-[#FAF8F4] rounded-[22px] border border-[rgba(43,36,28,0.08)] overflow-hidden flex flex-col divide-y divide-[rgba(43,36,28,0.06)] shadow-sm">
                                                {group.transactions.map((tx) => {
                                                    const acc = accounts.find(a => a.id === tx.accountId);
                                                    let config = categoryConfig[tx.category] || (tx.type === 'income' ? {color: 'bg-[#3F7D53]/20 text-[#3F7D53]', icon: PlusCircle} : {color: 'bg-[#B5533A]/20 text-[#B5533A]', icon: CircleEllipsis});
                                                    const TxIcon = config.icon;
                                                    
                                                    const customCat = categories.find(c => c.name === tx.category);
                                                    const isIncome = tx.type === 'income';
                                                    const fallbackColor = isIncome ? '#3F7D53' : '#B5533A';
                                                    const iconColor = customCat?.color || fallbackColor;
                                                    const iconBg = `${iconColor}20`;
                                                    
                                                    return (
                                                        <div key={tx.id} onClick={() => openTransactionForm(tx)} className="flex justify-between items-center p-3.5 md:px-5 cursor-pointer hover:bg-[#F1ECE2]/65 active:bg-black/10 transition-colors group">
                                                            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                                                <div className="w-[40px] h-[40px] rounded-[13px] flex items-center justify-center shrink-0" style={{ backgroundColor: iconBg, color: iconColor }}>
                                                                    {(() => {
                                                                        if (customCat?.icon) {
                                                                            const CustomIconComponent = ICON_MAP[customCat.icon];
                                                                            if (CustomIconComponent) return <CustomIconComponent className="w-5 h-5" style={{color: iconColor}} />;
                                                                            return <span className="text-[18px]">{customCat.icon}</span>;
                                                                        }
                                                                        return <TxIcon className="w-5 h-5" style={{color: iconColor}} />;
                                                                    })()}
                                                                </div>
                                                                <div className="min-w-0 flex-1">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="text-sm font-bold text-[#2B2420] truncate">{(tx as any).title || tx.category}</span>
                                                                        {tx.isRecurring && <Repeat className="w-3 h-3 text-[#3E7C74] shrink-0" />}
                                                                        {tx.description && (
                                                                            <span className="hidden md:inline text-xs font-medium text-[#75695C] truncate">· {tx.description}</span>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                                        <span className={cn(
                                                                            "text-[10px] font-bold px-2 py-0.5 rounded-md truncate max-w-[160px] inline-flex items-center gap-1",
                                                                            acc?.type === 'credit-card'
                                                                                ? "bg-[#7A3B57]/12 text-[#7A3B57]"
                                                                                : "bg-[#EFEAE1] text-[#75695C]"
                                                                        )}>
                                                                            {acc?.type === 'credit-card' && <CreditCard className="w-2.5 h-2.5 shrink-0" />}
                                                                            {acc?.name || "Genel"}
                                                                        </span>
                                                                        {tx.description && (
                                                                            <span className="md:hidden text-[11px] font-semibold text-[#A79C8D] truncate">
                                                                                {tx.description}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-3 shrink-0 ml-2">
                                                                <span className={cn("font-black text-sm md:text-[15px] tabular-nums", tx.type === 'income' ? "text-[#3F7D53]" : "text-[#2B2420]")}>
                                                                    {tx.type === 'expense' ? '-' : '+'}₺{tx.amount.toLocaleString("tr-TR")}
                                                                </span>
                                                                <Pencil className="hidden md:block w-3.5 h-3.5 text-[#A79C8D] opacity-0 group-hover:opacity-100 transition-opacity" />
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-[92px] order-first lg:order-last">
                                {creditCardStatements.length > 0 && (
                                    <div className="bg-[#FAF8F4] rounded-[24px] p-4 border border-[#2B2420]/8 shadow-sm">
                                        <div className="flex justify-between items-center mb-3 px-1">
                                            <h3 className="text-xs font-black text-[#75695C] uppercase tracking-wider">Kredi Kartları</h3>
                                            <span className="text-[11px] font-bold text-[#A79C8D]">{creditCardStatements.length} Kart</span>
                                        </div>
                                        <div className="flex lg:grid lg:grid-cols-2 gap-3 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 snap-x">
                                            {creditCardStatements.map(acc => {
                                                const palette = getCardPalette(acc);
                                                const hasTarget = !!acc.targetLimit && acc.targetLimit > 0;
                                                const hasLimit = !!acc.creditLimit && acc.creditLimit > 0;
                                                const limitValue = hasTarget ? acc.targetLimit! : hasLimit ? acc.creditLimit! : 0;
                                                const validSpent = Math.max(0, acc.monthSpent);
                                                const pct = limitValue > 0 ? Math.min((validSpent / limitValue) * 100, 100) : 0;
                                                const isOverLimit = pct >= 90;
                                                const remaining = hasTarget ? Math.max(acc.targetLimit! - validSpent, 0) : hasLimit ? Math.max(acc.creditLimit! - acc.balance, 0) : null;
                                                const cardLastFour = (acc.id || "").replace(/\D/g, "").slice(-4) || "4821";

                                                return (
                                                    <div key={acc.id} onClick={() => handleOpenAccountDetails(acc)} className="snap-center shrink-0 w-[175px] lg:w-full h-[120px] rounded-[16px] overflow-hidden relative cursor-pointer shadow-md transform active:scale-95 hover:-translate-y-0.5 transition-all" style={{ background: `linear-gradient(to bottom right, ${palette.grad[0]}, ${palette.grad[1]})`, boxShadow: `0 4px 10px ${palette.hex}35` }}>
                                                        <div className="absolute -top-[20px] -right-[20px] w-[80px] h-[80px] rounded-full bg-white/10" />
                                                        <div className="absolute -bottom-[25px] -left-[10px] w-[90px] h-[90px] rounded-full bg-white/5" />
                                                        
                                                        <div className="p-3 h-full flex flex-col justify-between relative z-10">
                                                            <div className="flex justify-between items-center">
                                                                <div className="flex items-center gap-1 flex-1 pr-1">
                                                                    <CreditCard className="w-3 h-3 text-white/90 shrink-0" />
                                                                    <span className="text-[11px] font-black text-white tracking-wider uppercase truncate">{acc.name}</span>
                                                                </div>
                                                                <Wifi className="w-3.5 h-3.5 text-white opacity-85 rotate-90" />
                                                            </div>
                                                            <div className="flex justify-between items-center my-0.5">
                                                                <div className="w-[22px] h-[15px] rounded-[3px] bg-[#F59E0B] border border-[#FCD34D] p-[1px] flex items-center justify-center">
                                                                    <div className="w-full h-full rounded-[1.5px] border-[0.5px] border-black/20 bg-[#EAB308]" />
                                                                </div>
                                                                <span className="text-white/85 text-[10px] font-bold tracking-[1.2px]">•• {cardLastFour}</span>
                                                            </div>
                                                            <div>
                                                                <div className="flex justify-between items-end mb-[3px]">
                                                                    <div className="flex-1">
                                                                        <p className="text-[7.5px] font-bold text-white/75 uppercase">Harcama</p>
                                                                        <p className="text-[13px] font-black text-white tracking-tight truncate tabular-nums">₺{acc.monthSpent.toLocaleString("tr-TR")}</p>
                                                                    </div>
                                                                    {remaining !== null && (
                                                                        <div className="text-right">
                                                                            <p className="text-[7.5px] font-bold text-white/75 uppercase">Kalan</p>
                                                                            <p className={cn("text-[9.5px] font-extrabold truncate tabular-nums", isOverLimit ? "text-red-300" : "text-white")}>₺{remaining.toLocaleString("tr-TR")}</p>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                {limitValue > 0 && (
                                                                    <div className="h-[3px] w-full bg-white/25 rounded-full overflow-hidden">
                                                                        <div className={cn("h-full rounded-full", isOverLimit ? "bg-red-500" : "bg-white")} style={{ width: `${pct}%` }} />
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    </div>
                                )}

                                {categoryBreakdown.length > 0 && (
                                    <div className="hidden lg:block bg-[#FAF8F4] rounded-[24px] p-4 border border-[#2B2420]/8 shadow-sm space-y-3.5">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-xs font-black text-[#75695C] uppercase tracking-wider">Kategori Dağılımı</h3>
                                            <span className="text-[11px] font-bold text-[#A79C8D] capitalize">{format(currentDate, "MMM", { locale: tr })}</span>
                                        </div>
                                        <div className="space-y-3">
                                            {categoryBreakdown.map((cat) => (
                                                <div key={cat.name} className="space-y-1">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="font-bold text-[#2B2420] truncate pr-2">{cat.name}</span>
                                                        <span className="font-black text-[#2B2420] tabular-nums shrink-0">
                                                            ₺{cat.amount.toLocaleString("tr-TR")} <span className="text-[10px] font-bold text-[#A79C8D]">(%{cat.percent})</span>
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 w-full bg-[#EFEAE1] rounded-full overflow-hidden">
                                                        <div className="h-full rounded-full" style={{ width: `${cat.percent}%`, backgroundColor: cat.color }} />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {limitedCategories.length > 0 && (
                                    <div className="hidden lg:block bg-[#FAF8F4] rounded-[24px] p-4 border border-[#2B2420]/8 shadow-sm space-y-3.5">
                                        <h3 className="text-xs font-black text-[#75695C] uppercase tracking-wider">Kategori Limitleri</h3>
                                        <div className="space-y-3">
                                            {limitedCategories.map((cat) => (
                                                <div key={cat.id} className="space-y-1">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="font-bold text-[#2B2420]">{cat.name}</span>
                                                        <span className={cn("font-black tabular-nums", cat.percent >= 90 ? "text-[#B5533A]" : "text-[#3E7C74]")}>
                                                            ₺{cat.spent.toLocaleString('tr-TR')} / ₺{cat.limit?.toLocaleString('tr-TR')}
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 w-full bg-[#EFEAE1] rounded-full overflow-hidden">
                                                        <div className={cn("h-full rounded-full", cat.percent >= 90 ? "bg-[#B5533A]" : "bg-[#3E7C74]")} style={{ width: `${cat.percent}%` }} />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="hidden lg:block bg-[#FAF8F4] rounded-[24px] p-4 border border-[#2B2420]/8 shadow-sm space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-xs font-black text-[#75695C] uppercase tracking-wider">Bekleyen Faturalar</h3>
                                        <button onClick={() => setMainTab('bills')} className="text-[11px] font-bold text-[#3E7C74] hover:underline">Tümünü Gör</button>
                                    </div>
                                    {pendingBills.length === 0 ? (
                                        <p className="text-xs font-semibold text-[#A79C8D] py-2">Bekleyen fatura bulunmuyor.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {pendingBills.slice(0, 4).map(bill => (
                                                <div key={bill.id} onClick={() => openBillForm(bill)} className="flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-[#F1ECE2]/50 border border-[rgba(43,36,28,0.06)] cursor-pointer transition-colors">
                                                    <div className="min-w-0 pr-2">
                                                        <p className="text-xs font-bold text-[#2B2420] truncate">{bill.title}</p>
                                                        <p className="text-[10px] font-semibold text-[#A79C8D]">{format(parseISO(bill.dueDate), "d MMM", { locale: tr })}</p>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <span className="text-xs font-black text-[#B5533A] tabular-nums">₺{bill.amount.toLocaleString('tr-TR')}</span>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setPayingBill(bill);
                                                                setPaymentAccountId(accounts.find(a => a.type === 'bank' || a.type === 'cash')?.id || accounts[0]?.id || "");
                                                            }}
                                                            className="px-2.5 py-1 rounded-lg bg-[#3E7C74]/12 hover:bg-[#3E7C74] hover:text-white text-[#3E7C74] text-[10px] font-black transition-colors"
                                                        >
                                                            Öde
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {mainTab === 'month' && (
                    <>
                        <div className="xl:hidden flex justify-between items-center bg-[#FAF8F4] rounded-2xl p-2 md:px-4 shadow-sm border border-[rgba(43,36,28,0.08)]">
                            <button onClick={() => handleNavDate('prev')} className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-[#F1ECE2] text-[#3E7C74] transition-colors"><ChevronLeft className="w-5 h-5"/></button>
                            <span className="font-bold text-[#2B2420] md:text-base">{format(currentDate, "yyyy")} YILI</span>
                            <button onClick={() => handleNavDate('next')} className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-[#F1ECE2] text-[#3E7C74] transition-colors"><ChevronRight className="w-5 h-5"/></button>
                        </div>

                        {/* Desktop 12-Month Visual Comparison Chart */}
                        <div className="hidden md:block bg-[#FAF8F4] rounded-[24px] p-5 md:p-6 border border-[#2B2420]/8 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className="text-sm font-black text-[#2B2420] uppercase tracking-wider">{format(currentDate, "yyyy")} Yılı Nakit Akışı</h3>
                                    <p className="text-xs font-semibold text-[#75695C] mt-0.5">Aylık gelir ve gider karşılaştırması</p>
                                </div>
                                <div className="flex items-center gap-4 text-xs font-bold">
                                    <span className="flex items-center gap-1.5 text-[#3F7D53]"><span className="w-2.5 h-2.5 rounded-full bg-[#3F7D53]" /> Gelir</span>
                                    <span className="flex items-center gap-1.5 text-[#B5533A]"><span className="w-2.5 h-2.5 rounded-full bg-[#B5533A]" /> Gider</span>
                                </div>
                            </div>
                            <div className="h-[240px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={financialCalculations.monthlySummaries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(43,36,28,0.08)" />
                                        <XAxis dataKey="monthName" tickFormatter={(val) => String(val).slice(0, 3)} tick={{ fontSize: 11, fill: '#75695C', fontWeight: 700 }} axisLine={false} tickLine={false} />
                                        <YAxis tickFormatter={(val) => val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}`} tick={{ fontSize: 11, fill: '#75695C', fontWeight: 600 }} axisLine={false} tickLine={false} />
                                        <RechartsTooltip
                                            formatter={(value: any, name: any) => [`₺${Number(value).toLocaleString('tr-TR')}`, name === 'income' ? 'Gelir' : 'Gider']}
                                            contentStyle={{ backgroundColor: '#FAF8F4', borderRadius: '16px', border: '1px solid rgba(43,36,28,0.1)', boxShadow: '0 10px 25px rgba(0,0,0,0.08)', fontSize: '12px', fontWeight: 700 }}
                                        />
                                        <Bar dataKey="income" name="income" fill="#3F7D53" radius={[6, 6, 0, 0]} maxBarSize={24} />
                                        <Bar dataKey="expense" name="expense" fill="#B5533A" radius={[6, 6, 0, 0]} maxBarSize={24} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                            <div className={cn(recurringExpenses.length > 0 ? "lg:col-span-8" : "lg:col-span-12")}>
                                <h3 className="text-sm font-black text-[#75695C] uppercase tracking-wider mb-3 px-1">Aylık Özet</h3>
                                <div className="bg-[#FAF8F4] rounded-[24px] p-1.5 border border-[rgba(43,36,28,0.08)] divide-y divide-[rgba(43,36,28,0.06)] shadow-sm">
                                    {financialCalculations.monthlySummaries.map((summary) => (
                                        <Accordion type="single" collapsible key={summary.monthKey} className="w-full">
                                            <AccordionItem value={summary.monthKey} className="border-0">
                                                <AccordionTrigger className="px-4 py-3.5 hover:no-underline hover:bg-[#F1ECE2]/60 rounded-[20px] transition-colors">
                                                    <div className="flex items-center justify-between w-full pr-2">
                                                        <div className="flex items-center gap-3">
                                                            <div className={cn("w-2.5 h-2.5 rounded-full shrink-0", summary.net >= 0 ? "bg-[#3F7D53]" : "bg-[#B5533A]")} />
                                                            <div>
                                                                <p className="text-sm font-bold text-[#2B2420] text-left capitalize">{summary.monthName}</p>
                                                                <p className="text-[11px] font-semibold text-[#A79C8D] text-left tabular-nums">+₺{summary.income.toLocaleString('tr-TR')} / -₺{summary.expense.toLocaleString('tr-TR')}</p>
                                                            </div>
                                                        </div>
                                                        <span className={cn("font-black text-sm tabular-nums", summary.net >= 0 ? "text-[#3F7D53]" : "text-[#B5533A]")}>
                                                            {summary.net >= 0 ? "+" : ""}₺{summary.net.toLocaleString('tr-TR')}
                                                        </span>
                                                    </div>
                                                </AccordionTrigger>
                                                <AccordionContent className="px-4 pb-3">
                                                    <div className="bg-[#EFEAE1]/50 rounded-xl p-3 mt-1">
                                                        <div className="flex gap-3">
                                                            <div className="flex-1 text-center bg-[#3F7D53]/12 p-2.5 rounded-xl">
                                                                <p className="text-[10px] uppercase font-bold text-[#3F7D53] mb-0.5">Gelir</p>
                                                                <p className="text-sm font-black text-[#3F7D53] tabular-nums">₺{summary.income.toLocaleString('tr-TR')}</p>
                                                            </div>
                                                            <div className="flex-1 text-center bg-[#B5533A]/12 p-2.5 rounded-xl">
                                                                <p className="text-[10px] uppercase font-bold text-[#B5533A] mb-0.5">Gider</p>
                                                                <p className="text-sm font-black text-[#B5533A] tabular-nums">₺{summary.expense.toLocaleString('tr-TR')}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </AccordionContent>
                                            </AccordionItem>
                                        </Accordion>
                                    ))}
                                </div>
                            </div>

                            {recurringExpenses.length > 0 && (
                                <div className="lg:col-span-4 lg:sticky lg:top-[92px]">
                                    <div className="flex justify-between items-center mb-3 px-1">
                                        <h3 className="text-sm font-black text-[#75695C] uppercase tracking-wider">Sabit Giderler</h3>
                                        <div className="flex items-center gap-1 bg-[#3E7C74]/12 px-2.5 py-1 rounded-full">
                                            <Repeat className="w-3 h-3 text-[#3E7C74]" />
                                            <span className="text-[11px] font-bold text-[#3E7C74] tabular-nums">Toplam ₺{recurringExpensesTotal.toLocaleString('tr-TR')}</span>
                                        </div>
                                    </div>
                                    <div className="bg-[#FAF8F4] rounded-[24px] p-1.5 border border-[rgba(43,36,28,0.08)] divide-y divide-[rgba(43,36,28,0.06)] shadow-sm">
                                        {recurringExpenses.map(tx => (
                                            <div key={tx.id} onClick={() => openTransactionForm(tx)} className="flex justify-between items-center p-3 cursor-pointer hover:bg-[#F1ECE2]/50 rounded-2xl transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <div className={cn("w-[34px] h-[34px] rounded-full flex items-center justify-center", tx.type === 'income' ? "bg-[#3F7D53]/15" : "bg-[#B5533A]/15")}>
                                                        <Repeat className={cn("w-4 h-4", tx.type === 'income' ? "text-[#3F7D53]" : "text-[#B5533A]")} />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-[#2B2420]">{tx.category}</p>
                                                        <p className="text-[10px] font-semibold text-[#A79C8D]">{tx.description || (tx.type === 'income' ? "Sabit Gelir / Her Ay" : "Abonelik / Her Ay")}</p>
                                                    </div>
                                                </div>
                                                <span className={cn("font-black text-sm tabular-nums", tx.type === 'income' ? "text-[#3F7D53]" : "text-[#B5533A]")}>
                                                    {tx.type === 'income' ? '+' : '-'}₺{tx.amount.toLocaleString('tr-TR')}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {mainTab === 'accounts' && (
                    <div className="space-y-8">
                        <div>
                            <div className="flex justify-between items-center mb-3 px-1">
                                <h3 className="text-sm font-black text-[#75695C] uppercase tracking-wider">Nakit & Banka Hesapları</h3>
                                <button onClick={() => openAccountForm(null, 'bank')} className="flex items-center gap-1.5 bg-[#3E7C74]/12 px-3 py-1.5 rounded-full hover:bg-[#3E7C74]/20 transition-colors">
                                    <Plus className="w-3.5 h-3.5 text-[#3E7C74]" />
                                    <span className="text-xs font-bold text-[#3E7C74] uppercase">Hesap Ekle</span>
                                </button>
                            </div>
                            {accountStats.assets.length === 0 ? (
                                <div className="bg-[#FAF8F4] rounded-[24px] p-10 flex flex-col items-center justify-center border border-[rgba(43,36,28,0.08)]">
                                    <Wallet className="w-8 h-8 text-[#A79C8D] mb-2" />
                                    <p className="text-sm font-bold text-[#75695C]">Kayıtlı hesap bulunamadı.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                    {accountStats.assets.map((acc) => {
                                        const palette = getCardPalette(acc);
                                        const isBank = acc.type === 'bank';
                                        return (
                                            <div key={acc.id} onClick={() => handleOpenAccountDetails(acc)} className="rounded-[24px] p-5 flex flex-col justify-between h-[156px] cursor-pointer active:scale-95 hover:-translate-y-1 transition-all shadow-md relative overflow-hidden" style={{ background: `linear-gradient(to bottom right, ${palette.grad[0]}, ${palette.grad[1]})` }}>
                                                <div className="absolute -bottom-4 -right-4 opacity-10 pointer-events-none">
                                                    <Landmark className="w-24 h-24 text-white" />
                                                </div>
                                                <div className="flex justify-between items-start relative z-10 pointer-events-none">
                                                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                                                        {isBank ? <Landmark className="w-4 h-4 text-white" /> : <Banknote className="w-4 h-4 text-white" />}
                                                    </div>
                                                    <span className="text-[10px] font-bold text-white/75 uppercase tracking-wider bg-black/15 px-2.5 py-0.5 rounded-full">
                                                        {accountLabels[acc.type] || 'Hesap'}
                                                    </span>
                                                </div>
                                                <div className="relative z-10 mt-auto pointer-events-none">
                                                    <p className="text-sm font-black text-white truncate mb-1">{acc.name}</p>
                                                    <p className="text-2xl font-black text-white tracking-tight tabular-nums">₺{acc.balance.toLocaleString('tr-TR')}</p>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-3 px-1">
                                <h3 className="text-sm font-black text-[#75695C] uppercase tracking-wider">Kredi Kartları & Borçlar</h3>
                                <button onClick={() => openAccountForm(null, 'credit-card')} className="flex items-center gap-1.5 bg-[#7A3B57]/12 px-3 py-1.5 rounded-full hover:bg-[#7A3B57]/20 transition-colors">
                                    <Plus className="w-3.5 h-3.5 text-[#7A3B57]" />
                                    <span className="text-xs font-bold text-[#7A3B57] uppercase">Kart Ekle</span>
                                </button>
                            </div>
                            {accountStats.debts.length === 0 ? (
                                <div className="bg-[#FAF8F4] rounded-[24px] p-8 flex flex-col items-center justify-center border border-[rgba(43,36,28,0.08)]">
                                    <CreditCard className="w-8 h-8 text-[#A79C8D] mb-2" />
                                    <p className="text-sm font-bold text-[#75695C]">Kayıtlı kredi kartı veya borç hesabı yok.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                    {accountStats.debts.map((acc) => {
                                        const palette = getCardPalette(acc);
                                        const hasLimit = !!acc.creditLimit && acc.creditLimit > 0;
                                        const pct = hasLimit ? Math.min(Math.round((Math.max(0, acc.balance) / acc.creditLimit!) * 100), 100) : 0;
                                        return (
                                            <div key={acc.id} onClick={() => handleOpenAccountDetails(acc)} className="rounded-[24px] p-5 flex flex-col justify-between h-[156px] cursor-pointer active:scale-95 hover:-translate-y-1 transition-all shadow-md relative overflow-hidden" style={{ background: `linear-gradient(to bottom right, ${palette.grad[0]}, ${palette.grad[1]})` }}>
                                                <div className="absolute -bottom-4 -right-4 opacity-10 pointer-events-none">
                                                    <CreditCard className="w-24 h-24 text-white" />
                                                </div>
                                                <div className="flex justify-between items-start relative z-10 pointer-events-none">
                                                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                                                        <CreditCard className="w-4 h-4 text-white" />
                                                    </div>
                                                    <span className="text-[10px] font-bold text-white/75 uppercase tracking-wider bg-black/15 px-2.5 py-0.5 rounded-full">
                                                        {accountLabels[acc.type] || 'Kart'}
                                                    </span>
                                                </div>
                                                <div className="relative z-10 mt-auto pointer-events-none">
                                                    <p className="text-sm font-black text-white truncate mb-1">{acc.name}</p>
                                                    <div className="flex items-baseline justify-between gap-2">
                                                        <p className="text-2xl font-black text-white tracking-tight tabular-nums">₺{acc.balance.toLocaleString('tr-TR')}</p>
                                                        {hasLimit && (
                                                            <span className="text-[10px] font-bold text-white/75">Limit ₺{acc.creditLimit!.toLocaleString('tr-TR')}</span>
                                                        )}
                                                    </div>
                                                    {hasLimit && (
                                                        <div className="h-1 w-full bg-white/25 rounded-full overflow-hidden mt-2">
                                                            <div className="h-full bg-white rounded-full" style={{ width: `${pct}%` }} />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {mainTab === 'bills' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-5 lg:sticky lg:top-[92px]">
                            <div className="flex justify-between items-center mb-3 px-1">
                                <h3 className="text-sm font-black text-[#75695C] uppercase tracking-wider">Bekleyen Faturalar ({pendingBills.length})</h3>
                                <button onClick={() => openBillForm(null)} className="flex items-center gap-1.5 bg-[#3E7C74]/12 px-3 py-1.5 rounded-full hover:bg-[#3E7C74]/20 transition-colors">
                                    <Plus className="w-3.5 h-3.5 text-[#3E7C74]" />
                                    <span className="text-xs font-bold text-[#3E7C74] uppercase">Ekle</span>
                                </button>
                            </div>
                            {pendingBills.length === 0 ? (
                                <div className="bg-[#FAF8F4] rounded-[24px] p-8 flex flex-col items-center justify-center border border-[rgba(43,36,28,0.08)]">
                                    <CheckCircle2 className="w-8 h-8 text-[#3F7D53] mb-2" />
                                    <p className="text-sm font-bold text-[#75695C]">Ödenmemiş fatura bulunmuyor.</p>
                                </div>
                            ) : (
                                <div className="bg-[#FAF8F4] rounded-[24px] p-1.5 border border-[rgba(43,36,28,0.08)] divide-y divide-[rgba(43,36,28,0.06)] shadow-sm">
                                    {pendingBills.map(bill => {
                                        const isOverdue = new Date(bill.dueDate) < new Date();
                                        const diffDays = Math.ceil((new Date(bill.dueDate).getTime() - new Date().getTime()) / 86400000);
                                        const isNear = diffDays >= 0 && diffDays <= 3;
                                        const stripColor = isOverdue ? "#B5533A" : isNear ? "#A9762E" : "#3F7D53";
                                        return (
                                            <div key={bill.id} className="flex justify-between items-center p-3.5 cursor-pointer group relative overflow-hidden hover:bg-[#F1ECE2]/60 rounded-2xl transition-colors" onClick={() => openBillForm(bill)}>
                                                <div className="absolute left-0 top-3 bottom-3 w-[4px] rounded-r-full" style={{backgroundColor: stripColor}} />
                                                <div className="flex items-center gap-3 pl-3 min-w-0 pr-2">
                                                    <div className="w-[38px] h-[38px] rounded-[12px] flex items-center justify-center shrink-0 bg-white shadow-sm border border-[rgba(43,36,28,0.05)]">
                                                        <FileText className="w-5 h-5" style={{color: stripColor}} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-bold text-[#2B2420] truncate">{bill.title}</p>
                                                        <p className="text-[10px] font-bold" style={{color: stripColor}}>
                                                            {isOverdue ? "Gecikti" : isNear ? `${diffDays} gün kaldı` : "Bekliyor"} · {format(parseISO(bill.dueDate), "d MMM yyyy", {locale:tr})}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2.5 shrink-0">
                                                    <span className="font-black text-sm text-[#2B2420] tabular-nums">₺{bill.amount.toLocaleString('tr-TR')}</span>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setPayingBill(bill);
                                                            setPaymentAccountId(accounts.find(a => a.type === 'bank' || a.type === 'cash')?.id || accounts[0]?.id || "");
                                                        }}
                                                        className="px-3 py-1.5 rounded-xl bg-[#3E7C74] hover:bg-[#2F6F63] text-white text-[11px] font-bold shadow-xs transition-colors"
                                                    >
                                                        Öde
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                        <div className="lg:col-span-7 space-y-5">
                            {billArchiveData.length > 0 && (
                                <div className="hidden md:block bg-[#FAF8F4] rounded-[24px] p-5 border border-[#2B2420]/8 shadow-sm">
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                                        <div>
                                            <h3 className="text-xs font-black text-[#75695C] uppercase tracking-wider">Son 6 Ay Fatura Trendi</h3>
                                            <p className="text-[11px] font-semibold text-[#A79C8D]">Aylık ödenen fatura tutarları</p>
                                        </div>
                                        <select
                                            value={billArchiveFilter}
                                            onChange={(e) => setBillArchiveFilter(e.target.value)}
                                            className="h-8 px-3 rounded-xl bg-[#EFEAE1] text-xs font-bold text-[#2B2420] border-0 focus:outline-none"
                                        >
                                            <option value="Tümü">Tüm Faturalar</option>
                                            {uniqueBillTitles.map(title => (
                                                <option key={title} value={title}>{title}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="h-[190px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={billArchiveData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                                                <defs>
                                                    <linearGradient id="billTrendGrad" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="#7A3B57" stopOpacity={0.28} />
                                                        <stop offset="95%" stopColor="#7A3B57" stopOpacity={0} />
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(43,36,28,0.08)" />
                                                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#75695C', fontWeight: 700 }} axisLine={false} tickLine={false} />
                                                <YAxis tickFormatter={(val) => val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}`} tick={{ fontSize: 11, fill: '#75695C', fontWeight: 600 }} axisLine={false} tickLine={false} />
                                                <RechartsTooltip
                                                    formatter={(value: any) => [`₺${Number(value).toLocaleString('tr-TR')}`, billArchiveFilter === 'Tümü' ? 'Toplam' : billArchiveFilter]}
                                                    contentStyle={{ backgroundColor: '#FAF8F4', borderRadius: '14px', border: '1px solid rgba(43,36,28,0.1)', fontSize: '12px', fontWeight: 700 }}
                                                />
                                                <Area
                                                    type="monotone"
                                                    dataKey={billArchiveFilter === 'Tümü' ? 'Toplam' : billArchiveFilter}
                                                    stroke="#7A3B57"
                                                    strokeWidth={2.5}
                                                    fill="url(#billTrendGrad)"
                                                />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            )}

                            <div>
                                <div className="flex justify-between items-center mb-3 px-1">
                                    <div className="flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#3F7D53]" />
                                        <h3 className="text-sm font-black text-[#75695C] uppercase tracking-wider">
                                            Ödenmiş Arşiv ({bills.filter((b) => b.isPaid).length})
                                        </h3>
                                    </div>
                                    <span className="text-xs font-black text-[#3F7D53] tabular-nums">
                                        ₺{bills.filter((b) => b.isPaid).reduce((s, b) => s + b.amount, 0).toLocaleString("tr-TR")}
                                    </span>
                                </div>

                        {paidBillsMonthlySummary.length === 0 ? (
                            <div className="bg-[#F8F5EF] rounded-[20px] p-6 flex flex-col items-center justify-center border border-[rgba(43,36,28,0.08)]">
                                <CheckCircle2 className="w-8 h-8 text-[#3F7D53] mb-2 opacity-50" />
                                <p className="text-xs font-bold text-[#75695C]">Henüz ödenmiş fatura kaydı bulunmuyor.</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {paidBillsMonthlySummary.map((m) => {
                                    const isExpanded = expandedArchiveMonth === m.monthKey || (expandedArchiveMonth === null && m === paidBillsMonthlySummary[0]);
                                    return (
                                        <div key={m.monthKey} className="bg-[#F8F5EF] rounded-[20px] border border-[rgba(43,36,28,0.08)] overflow-hidden shadow-sm">
                                            <div 
                                                onClick={() => setExpandedArchiveMonth(isExpanded ? "" : m.monthKey)}
                                                className="flex items-center justify-between p-3.5 cursor-pointer hover:bg-black/[0.02] transition-colors"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-xl bg-[#3E7C74]/10 flex items-center justify-center text-[#3E7C74]">
                                                        <CalendarIcon className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-black text-[#2B2420]">{m.monthName}</h4>
                                                        <p className="text-[10px] font-bold text-[#75695C]">{m.billCount} Fatura · {m.categories.length} Kategori</p>
                                                    </div>
                                                </div>

                                                <div className="text-right">
                                                    <p className="text-sm font-black text-[#2B2420]">₺{m.totalAmount.toLocaleString("tr-TR")}</p>
                                                    {m.hasPrevMonth ? (
                                                        <span className={cn(
                                                            "inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md",
                                                            m.diffAmount > 0 ? "bg-rose-100 text-rose-700" : m.diffAmount < 0 ? "bg-emerald-100 text-emerald-700" : "bg-stone-100 text-stone-600"
                                                        )}>
                                                            {m.diffAmount > 0 ? <TrendingUp className="w-2.5 h-2.5" /> : m.diffAmount < 0 ? <TrendingDown className="w-2.5 h-2.5" /> : null}
                                                            {m.diffAmount > 0
                                                                ? `+₺${m.diffAmount.toLocaleString("tr-TR")} (+%${m.diffPercent})`
                                                                : m.diffAmount < 0
                                                                ? `-₺${Math.abs(m.diffAmount).toLocaleString("tr-TR")} (-%${Math.abs(m.diffPercent)})`
                                                                : "Önceki ayla aynı"}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[9px] font-bold text-[#A79C8D]">İlk Kayıt</span>
                                                    )}
                                                </div>
                                            </div>

                                            {isExpanded && (
                                                <div className="p-3.5 pt-1 border-t border-[rgba(43,36,28,0.06)] space-y-3">
                                                    <div>
                                                        <div className="flex justify-between items-center mb-2">
                                                            <span className="text-[10px] font-black uppercase text-[#75695C] tracking-wider">Kategori Dağılımı & Karşılaştırma</span>
                                                            <span className="text-[10px] font-bold text-[#A79C8D]">Toplamın Payı</span>
                                                        </div>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                            {m.categories.map((cat) => {
                                                                const CatIconComp = cat.info.IconComp;
                                                                return (
                                                                    <div key={cat.name} className="bg-white/80 rounded-xl p-2.5 border border-[rgba(43,36,28,0.06)]">
                                                                        <div className="flex items-center justify-between mb-1.5">
                                                                            <div className="flex items-center gap-2">
                                                                                <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ backgroundColor: cat.info.bgColor }}>
                                                                                    <CatIconComp className="w-3.5 h-3.5" style={{ color: cat.info.color }} />
                                                                                </div>
                                                                                <div>
                                                                                    <span className="text-xs font-black text-[#2B2420]">{cat.name}</span>
                                                                                    <span className="text-[9px] font-semibold text-[#75695C] ml-1.5">({cat.count})</span>
                                                                                </div>
                                                                            </div>
                                                                            <div className="text-right">
                                                                                <span className="text-xs font-black text-[#2B2420]">₺{cat.total.toLocaleString("tr-TR")}</span>
                                                                                {cat.hasPrevCat && (
                                                                                    <p className={cn("text-[9px] font-bold", cat.catDiffAmount > 0 ? "text-rose-600" : cat.catDiffAmount < 0 ? "text-emerald-600" : "text-stone-500")}>
                                                                                        {cat.catDiffAmount > 0
                                                                                            ? `+₺${cat.catDiffAmount.toLocaleString("tr-TR")} (+%${cat.catDiffPercent})`
                                                                                            : cat.catDiffAmount < 0
                                                                                            ? `-₺${Math.abs(cat.catDiffAmount).toLocaleString("tr-TR")} (-%${Math.abs(cat.catDiffPercent)})`
                                                                                            : "Önceki ayla aynı"}
                                                                                    </p>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                        <div className="w-full h-1 bg-black/5 rounded-full overflow-hidden">
                                                                            <div className="h-full rounded-full" style={{ width: `${cat.percentOfTotal}%`, backgroundColor: cat.info.color }} />
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <span className="text-[10px] font-black uppercase text-[#75695C] tracking-wider block mb-2">Ödenen Faturalar ({m.bills.length})</span>
                                                        <div className="bg-white/80 rounded-xl divide-y divide-[rgba(43,36,28,0.06)] border border-[rgba(43,36,28,0.06)]">
                                                            {m.bills.map((bill) => {
                                                                const acc = accounts.find(a => a.id === bill.paidAccountId);
                                                                const catInfo = getBillCategoryInfo(bill);
                                                                const BillIcon = catInfo.IconComp;
                                                                return (
                                                                    <div key={bill.id} className="flex justify-between items-center p-2.5 cursor-pointer hover:bg-black/[0.02]" onClick={() => openBillForm(bill)}>
                                                                        <div className="flex items-center gap-2.5">
                                                                            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: catInfo.bgColor }}>
                                                                                <BillIcon className="w-3.5 h-3.5" style={{ color: catInfo.color }} />
                                                                            </div>
                                                                            <div>
                                                                                <p className="text-xs font-bold text-[#2B2420]">{bill.title}</p>
                                                                                <p className="text-[9px] font-semibold text-[#A79C8D]">
                                                                                    {acc?.name ? `${acc.name} · ` : ''}
                                                                                    {bill.paidDate ? format(parseISO(bill.paidDate), 'd MMMM yyyy', { locale: tr }) : bill.dueDate ? format(parseISO(bill.dueDate), 'd MMMM yyyy', { locale: tr }) : '-'}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                        <span className="font-black text-xs text-[#2B2420]">₺{bill.amount.toLocaleString("tr-TR")}</span>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <div className="fixed bottom-[110px] right-5 z-40 print:hidden md:hidden">
                <button 
                    className="w-[54px] h-[54px] rounded-[22px] bg-[#3E7C74] text-white flex items-center justify-center shadow-lg hover:bg-[#2F6F63] active:scale-90 transition-all"
                    onClick={() => {
                        if (mainTab === 'accounts') openAccountForm(null, 'bank');
                        else if (mainTab === 'bills') openBillForm(null);
                        else openTransactionForm(null);
                    }}
                >
                    <Plus className="w-6 h-6" />
                </button>
            </div>

            <Dialog open={isAccountFormOpen} onOpenChange={(open) => { if (!open) setEditingAccount(null); setIsAccountFormOpen(open); }}>
                <DialogContent className="sm:max-w-md rounded-[32px] bg-[#F8F5EF] border border-[rgba(43,36,28,0.08)] shadow-2xl p-0 overflow-hidden text-[#2B2420]">
                    <DialogTitle className="sr-only">Hesap Formu</DialogTitle>
                    <div className="p-6">
                        <NewAccountForm 
                            familyMembers={familyMembers} 
                            onSubmit={handleAccountSubmit} 
                            initialData={editingAccount} 
                            initialType={initialAccountType}
                        />
                        {editingAccount && (
                            <Button variant="destructive" className="w-full mt-4 rounded-2xl h-12 font-bold bg-[#B5533A] text-white hover:bg-[#8A4A63]" onClick={() => {handleDeleteAccount(editingAccount.id); setIsAccountFormOpen(false);}}>
                                Hesabı Sil
                            </Button>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
            {/* HESAP DETAYLARI MODALI */}
            <Dialog open={isAccountDetailsOpen} onOpenChange={setIsAccountDetailsOpen}>
                <DialogContent className="max-w-[420px] p-0 overflow-hidden bg-[#F8F5EF] rounded-[24px] border-0" showCloseButton={false}>
                    <DialogTitle className="sr-only">Hesap Detayları</DialogTitle>
                    {selectedAccountDetails && (() => {
                        const isCreditCard = selectedAccountDetails.type === 'credit-card' || selectedAccountDetails.type === 'debt';
                        const palette = getCardPalette(selectedAccountDetails);
                        const bannerGrad = isCreditCard || (selectedAccountDetails as any).color ? palette.grad : theme.assetGrad;
                        
                        // Kredi kartı ise seçili ayın harcamasını göster
                        const creditStatement = isCreditCard 
                            ? creditCardStatements.find((s: any) => s.id === selectedAccountDetails.id)
                            : null;
                        const displayBalance = creditStatement ? creditStatement.monthSpent : selectedAccountDetails.balance;

                        const baseAccountTxs = allTransactions.filter((t: any) => t.accountId === selectedAccountDetails.id);
                        const virtualCardTxs = (isCreditCard && creditStatement
                            ? creditStatement.transactions.filter((t: any) => t.id.includes('_rec_') && !baseAccountTxs.some((b: any) => b.id === t.id))
                            : []);
                        const accountTxs = [...baseAccountTxs, ...virtualCardTxs].sort((a: any, b: any) => b.date.localeCompare(a.date));
                        
                        const grouped: Record<string, typeof accountTxs> = {};
                        accountTxs.forEach((tx: any) => {
                            const month = tx.date.substring(0, 7);
                            if (!grouped[month]) grouped[month] = [];
                            grouped[month].push(tx);
                        });

                        return (
                            <div className="flex flex-col h-[85vh] max-h-[800px]">
                                {/* Banner */}
                                <div className="p-5 flex flex-col justify-between shrink-0 rounded-b-[24px] shadow-sm relative overflow-hidden" style={{ background: `linear-gradient(to bottom right, ${bannerGrad[0]}, ${bannerGrad[1]})` }}>
                                    <div className="flex justify-between items-center mb-4 relative z-10">
                                        <button onClick={() => setIsAccountDetailsOpen(false)} className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center text-white hover:bg-black/30 transition-colors">
                                            <ChevronLeft className="w-5 h-5" />
                                        </button>
                                        <button onClick={() => {
                                            setIsAccountDetailsOpen(false);
                                            setEditingAccount(selectedAccountDetails);
                                            setIsAccountFormOpen(true);
                                        }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 transition-colors text-white text-xs font-bold">
                                            <MoreHorizontal className="w-4 h-4" />
                                            <span>Düzenle</span>
                                        </button>
                                    </div>
                                    <div className="relative z-10">
                                        <p className="text-white/80 text-xs font-black uppercase tracking-wider mb-1">{selectedAccountDetails.name}</p>
                                        {isEditingAccountDetailsBalance ? (
                                            <div className="flex items-center gap-3 mt-1">
                                                <input 
                                                    type="number" 
                                                    className="bg-transparent border-b-2 border-white/40 text-white text-3xl font-black focus:outline-none focus:border-white w-32" 
                                                    value={accountDetailsBalanceEdit}
                                                    onChange={(e) => setAccountDetailsBalanceEdit(e.target.value)}
                                                    autoFocus
                                                />
                                                <button onClick={handleSaveAccountDetailsBalance} className="bg-white/20 text-white px-3 py-1.5 rounded-full text-xs font-black hover:bg-white/30 transition-colors">
                                                    Kaydet
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-end gap-2 mt-1 group">
                                                <p className="text-white text-3xl font-black">₺{displayBalance.toLocaleString('tr-TR')}</p>
                                                {!isCreditCard && (
                                                    <button onClick={() => setIsEditingAccountDetailsBalance(true)} className="mb-2 opacity-50 hover:opacity-100 transition-opacity">
                                                        <Pencil className="w-4 h-4 text-white" />
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                        <p className="text-white/70 text-[10px] font-bold mt-1">
                                            {isCreditCard ? `${format(currentDate, 'MMMM yyyy', { locale: tr })} Harcaması` : "Güncel Bakiye"}
                                        </p>
                                    </div>
                                </div>

                                {/* Transactions */}
                                <div className="flex-1 p-5 overflow-y-auto pb-8">
                                    <h3 className="text-sm font-black text-[#75695C] uppercase tracking-wider mb-4">Hesap Hareketleri</h3>
                                    
                                    {accountTxs.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-10 opacity-50">
                                            <Wallet className="w-12 h-12 text-[#A79C8D] mb-3" />
                                            <p className="text-sm font-bold text-[#75695C]">Henüz işlem yok</p>
                                        </div>
                                    ) : (
                                        Object.entries(grouped).map(([month, txs]) => {
                                            const monthTotal = txs.reduce((s: number, tx: any) => s + (tx.type === 'income' ? tx.amount : -tx.amount), 0);
                                            return (
                                                <div key={month} className="mb-6">
                                                    <div className="flex justify-between items-center mb-3">
                                                        <span className="text-xs font-bold text-[#A79C8D] capitalize">
                                                            {format(parseISO(month + '-01'), 'MMMM yyyy', { locale: tr })}
                                                        </span>
                                                        <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", monthTotal >= 0 ? "bg-[#3E7C74]/10 text-[#3E7C74]" : "bg-red-100 text-red-600")}>
                                                            {monthTotal >= 0 ? "+" : ""}₺{Math.abs(monthTotal).toLocaleString('tr-TR')}
                                                        </span>
                                                    </div>
                                                    <div className="bg-white rounded-[20px] p-2 border border-[rgba(43,36,28,0.06)] shadow-sm divide-y divide-[rgba(43,36,28,0.04)]">
                                                        {txs.map((tx: any) => {
                                                            const customCat = categories.find(c => c.name === tx.category);
                                                            const iconColor = customCat?.color || categoryConfig[tx.category]?.color || '#94a3b8';
                                                            const iconBg = `${iconColor}15`;
                                                            const TxIcon = categoryConfig[tx.category]?.icon || CircleEllipsis;
                                                            return (
                                                                <div key={tx.id} onClick={() => {
                                                                    setIsAccountDetailsOpen(false);
                                                                    openTransactionForm(tx);
                                                                }} className="flex items-center gap-3 p-2 hover:bg-black/5 rounded-[12px] cursor-pointer transition-colors group">
                                                                    <div className="w-[36px] h-[36px] rounded-[12px] flex items-center justify-center shrink-0" style={{ backgroundColor: iconBg, color: iconColor }}>
                                                                        {(() => {
                                                                            if (customCat?.icon) {
                                                                                const CustomIconComponent = ICON_MAP[customCat.icon];
                                                                                if (CustomIconComponent) return <CustomIconComponent className="w-4 h-4" style={{color: iconColor}} />;
                                                                                return <span className="text-[16px]">{customCat.icon}</span>;
                                                                            }
                                                                            return <TxIcon className="w-4 h-4" style={{color: iconColor}} />;
                                                                        })()}
                                                                    </div>
                                                                    <div className="flex-1 min-w-0">
                                                                        <p className="text-[13px] font-black text-[#2B241C] truncate">{tx.title || tx.category}</p>
                                                                        <p className="text-[10px] font-bold text-[#A79C8D] truncate">{format(parseISO(tx.date), 'd MMMM yyyy', { locale: tr })}{tx.description ? ` · ${tx.description}` : ''}</p>
                                                                    </div>
                                                                    <div className="text-right">
                                                                        <p className={cn("text-[13px] font-black", tx.type === 'income' ? 'text-[#3E7C74]' : 'text-[#2B241C]')}>
                                                                            {tx.type === 'income' ? '+' : '-'}₺{tx.amount.toLocaleString('tr-TR')}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </DialogContent>
            </Dialog>
            
            <Dialog open={isTransactionFormOpen} onOpenChange={(open) => { if (!open) { setEditingTransaction(null); setEditingVirtualRecId(null); } setIsTransactionFormOpen(open); }}>
                <DialogContent className="w-[96vw] max-w-md max-h-[92dvh] h-auto rounded-[32px] bg-[#F8F5EF] border border-[rgba(43,36,28,0.08)] shadow-2xl p-0 flex flex-col overflow-hidden focus:outline-none">
                    <DialogTitle className="sr-only">İşlem Formu</DialogTitle>
                    <div className="flex-1 min-h-0 flex flex-col h-full w-full">
                        {editingVirtualRecId && (
                            <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold flex items-center justify-between gap-2 shrink-0">
                                <span>Tekrarlı işlem düzenleniyor</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleDeleteTransaction(editingVirtualRecId);
                                        setIsTransactionFormOpen(false);
                                        setEditingTransaction(null);
                                        setEditingVirtualRecId(null);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-amber-600 text-white hover:bg-amber-700 text-[10px] font-black shrink-0"
                                >
                                    Bu Ayı Atla
                                </button>
                            </div>
                        )}
                        <div className="flex-1 min-h-0 overflow-hidden">
                            <NewTransactionForm 
                                accounts={accounts} 
                                familyMembers={familyMembers} 
                                onSubmit={handleTransactionSubmit} 
                                initialData={editingFormInitialData} 
                                transactionTemplates={transactionTemplates}
                                onSaveTemplate={async (data) => {
                                    try {
                                        await addTransactionTemplate(data);
                                    } catch (error) {
                                        console.error("Error saving template:", error);
                                    }
                                }}
                                onAddNewAccount={() => { setIsTransactionFormOpen(false); setIsAccountFormOpen(true); }} 
                            />
                        </div>
                        {editingTransaction && (
                            <div className="px-4 pb-4 pt-2 shrink-0">
                                <Button variant="destructive" className="w-full rounded-2xl h-11 font-bold bg-[#B5533A] text-white hover:bg-[#8A4A63]" onClick={() => { handleDeleteTransaction(editingTransaction.id); setIsTransactionFormOpen(false); setEditingTransaction(null); setEditingVirtualRecId(null); }}>
                                    {editingTransaction.isRecurring ? "Tüm Tekrarlı Seriyi Sil" : "İşlemi Sil"}
                                </Button>
                            </div>
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isBillFormOpen} onOpenChange={(open) => { if (!open) setEditingBill(null); setIsBillFormOpen(open); }}>
                <DialogContent className="sm:max-w-md rounded-[32px] bg-[#F8F5EF] border border-[rgba(43,36,28,0.08)] shadow-2xl p-0 overflow-hidden text-[#2B2420]">
                    <DialogTitle className="sr-only">Fatura Formu</DialogTitle>
                    <div className="p-6">
                        <NewBillForm onSubmit={handleBillSubmit} initialData={editingBill} />
                        {editingBill && (
                            <Button variant="destructive" className="w-full mt-4 rounded-2xl h-12 font-bold bg-[#B5533A] text-white hover:bg-[#8A4A63]" onClick={() => {handleDeleteBill(editingBill.id); setIsBillFormOpen(false);}}>
                                Faturayı Sil
                            </Button>
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            {/* FATURA ÖDEME MODALI */}
            <Dialog open={!!payingBill} onOpenChange={(open) => { if (!open) { setPayingBill(null); setPaymentAccountId(""); } }}>
                <DialogContent className="sm:max-w-md rounded-[28px] bg-[#FAF8F4] border border-[rgba(43,36,28,0.1)] shadow-2xl p-6 text-[#2B2420]">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black">Faturayı Öde</DialogTitle>
                    </DialogHeader>
                    {payingBill && (
                        <div className="space-y-4 mt-2">
                            <div className="bg-[#EFEAE1] rounded-2xl p-4 flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-black text-[#2B2420]">{payingBill.title}</p>
                                    <p className="text-xs font-semibold text-[#75695C]">Son Tarih: {format(parseISO(payingBill.dueDate), "d MMMM yyyy", { locale: tr })}</p>
                                </div>
                                <span className="text-lg font-black text-[#B5533A] tabular-nums">₺{payingBill.amount.toLocaleString('tr-TR')}</span>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-black uppercase tracking-wider text-[#75695C]">Ödenecek Hesap</label>
                                <select
                                    value={paymentAccountId}
                                    onChange={(e) => setPaymentAccountId(e.target.value)}
                                    className="w-full h-11 px-3 rounded-xl bg-white border border-[#2B2420]/15 text-sm font-bold text-[#2B2420]"
                                >
                                    <option value="">Hesap seçin...</option>
                                    {accounts.map(acc => (
                                        <option key={acc.id} value={acc.id}>
                                            {acc.name} (₺{acc.balance.toLocaleString('tr-TR')})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <Button
                                onClick={handlePayBill}
                                disabled={!paymentAccountId}
                                className="w-full h-12 rounded-2xl bg-[#3E7C74] hover:bg-[#2F6F63] text-white font-black text-sm"
                            >
                                Ödemeyi Tamamla
                            </Button>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
