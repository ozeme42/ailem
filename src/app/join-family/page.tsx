'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, KeyRound, Loader2, LogOut, Plus, User, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type Mode = 'create' | 'join';
type ParentRole = 'Anne' | 'Baba';
type MemberRole = 'Anne' | 'Baba' | 'Kız Çocuk' | 'Erkek Çocuk' | 'Bebek';

const CREATOR_ROLES: { key: ParentRole; label: string; emoji: string }[] = [
  { key: 'Anne', label: 'Anne', emoji: '👩' },
  { key: 'Baba', label: 'Baba', emoji: '👨' },
];

const JOIN_ROLES: { key: MemberRole; label: string; emoji: string }[] = [
  { key: 'Anne', label: 'Anne', emoji: '👩' },
  { key: 'Baba', label: 'Baba', emoji: '👨' },
  { key: 'Kız Çocuk', label: 'Kız Çocuk', emoji: '👧' },
  { key: 'Erkek Çocuk', label: 'Erkek Çocuk', emoji: '👦' },
  { key: 'Bebek', label: 'Bebek', emoji: '👶' },
];

function familyErrorMessage(err: any, mode: Mode): string {
  const message = err?.message || '';
  if (message.includes('Geçersiz Aile ID')) return message;
  if (message.includes('permission-denied') || err?.code === 'permission-denied') {
    return "Bu aileye katılma izniniz yok. Aile ID'sini kontrol edin.";
  }
  if (err?.code === 'unavailable' || err?.code === 'network-request-failed') {
    return 'İnternet bağlantınızı kontrol edip tekrar deneyin.';
  }
  return mode === 'create'
    ? 'Aile oluşturulamadı. Lütfen tekrar deneyin.'
    : "Aileye katılınamadı. Aile ID'sini kontrol edip tekrar deneyin.";
}

export default function JoinFamilyPage() {
  const router = useRouter();
  const { user, familyId, loading: authLoading, createFamilyAndAddMember, joinFamilyWithId, logout } = useAuth();
  const { toast } = useToast();

  const [mode, setMode] = useState<Mode>('create');
  const [creatorName, setCreatorName] = useState('');
  const [creatorRole, setCreatorRole] = useState<ParentRole | null>(null);
  const [joinerName, setJoinerName] = useState('');
  const [joinerRole, setJoinerRole] = useState<MemberRole | null>(null);
  const [familyCode, setFamilyCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.name) {
      setCreatorName((prev) => prev || user.name);
      setJoinerName((prev) => prev || user.name);
    }
    if (user?.role === 'Anne' || user?.role === 'Baba') {
      setCreatorRole((prev) => prev || user.role);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && familyId) {
      router.replace('/');
    }
  }, [authLoading, familyId, router]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = creatorName.trim();
    if (cleanName.length < 2) {
      setError('İsim en az 2 karakter olmalıdır.');
      return;
    }
    if (!creatorRole) {
      setError('Lütfen rolünüzü seçin.');
      return;
    }
    setSubmitting(true);
    try {
      await createFamilyAndAddMember(cleanName, creatorRole);
      toast({ title: 'Aile Oluşturuldu!', description: 'Aile asistanınıza hoş geldiniz!' });
      router.replace('/');
    } catch (err: any) {
      setError(familyErrorMessage(err, 'create'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanCode = familyCode.trim();
    const cleanName = joinerName.trim();
    if (!cleanCode) {
      setError("Aile ID'sini girin.");
      return;
    }
    if (cleanName.length < 2) {
      setError('İsim en az 2 karakter olmalıdır.');
      return;
    }
    if (!joinerRole) {
      setError('Lütfen rolünüzü seçin.');
      return;
    }
    setSubmitting(true);
    try {
      await joinFamilyWithId(cleanCode, cleanName, joinerRole);
      toast({ title: 'Aileye Katıldınız!', description: 'Aile asistanınıza hoş geldiniz!' });
      router.replace('/');
    } catch (err: any) {
      setError(familyErrorMessage(err, 'join'));
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 -right-24 h-80 w-80 rounded-full bg-indigo-500/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-violet-500/15 blur-3xl" />

      <div className="relative w-full max-w-lg rounded-[2rem] border border-border bg-card p-6 sm:p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] shadow-lg shadow-indigo-500/25">
            <Users className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-foreground">Ailene Katıl</h1>
          <p className="text-sm text-muted-foreground">
            Hoş geldin {user.name || user.email?.split('@')[0]}! Yeni bir aile oluştur veya aile kodunla mevcut ailene katıl.
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-secondary border border-border">
          <button
            type="button"
            onClick={() => switchMode('create')}
            className={cn(
              'flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all',
              mode === 'create'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Plus className="w-4 h-4" /> Yeni Aile
          </button>
          <button
            type="button"
            onClick={() => switchMode('join')}
            className={cn(
              'flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all',
              mode === 'join'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <KeyRound className="w-4 h-4" /> Aileye Katıl
          </button>
        </div>

        {error && (
          <Alert variant="destructive" className="rounded-2xl">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="font-medium">{error}</AlertDescription>
          </Alert>
        )}

        {mode === 'create' ? (
          <form onSubmit={handleCreate} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="creator-name" className="font-bold flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-primary" /> Adınız
              </Label>
              <Input
                id="creator-name"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="Adınızı girin"
                className="rounded-xl h-11"
              />
            </div>

            <div className="space-y-2">
              <Label className="font-bold">Rolünüz (Kurucu)</Label>
              <div className="grid grid-cols-2 gap-2.5">
                {CREATOR_ROLES.map((r) => {
                  const active = creatorRole === r.key;
                  return (
                    <button
                      type="button"
                      key={r.key}
                      onClick={() => setCreatorRole(r.key)}
                      className={cn(
                        'flex items-center justify-center gap-2 py-3 rounded-2xl border font-bold text-sm transition-all',
                        active
                          ? 'border-primary bg-indigo-50/80 dark:bg-indigo-500/15 text-primary ring-2 ring-primary/20'
                          : 'border-border bg-background hover:bg-secondary/70 text-foreground'
                      )}
                    >
                      <span className="text-lg">{r.emoji}</span> {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl font-black bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] text-white shadow-md shadow-indigo-500/20"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Aile Oluştur
            </Button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="family-code" className="font-bold flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-primary" /> Aile ID&apos;si
              </Label>
              <Input
                id="family-code"
                value={familyCode}
                onChange={(e) => setFamilyCode(e.target.value)}
                placeholder="Aile kurucusundan aldığınız kodu girin"
                className="rounded-xl h-11 font-mono"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="joiner-name" className="font-bold flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-primary" /> Adınız
              </Label>
              <Input
                id="joiner-name"
                value={joinerName}
                onChange={(e) => setJoinerName(e.target.value)}
                placeholder="Adınızı girin"
                className="rounded-xl h-11"
              />
            </div>

            <div className="space-y-2">
              <Label className="font-bold">Rolünüz</Label>
              <div className="flex flex-wrap gap-2">
                {JOIN_ROLES.map((r) => {
                  const active = joinerRole === r.key;
                  return (
                    <button
                      type="button"
                      key={r.key}
                      onClick={() => setJoinerRole(r.key)}
                      className={cn(
                        'flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-bold text-xs transition-all',
                        active
                          ? 'border-primary bg-indigo-50/80 dark:bg-indigo-500/15 text-primary ring-2 ring-primary/20'
                          : 'border-border bg-background hover:bg-secondary/70 text-foreground'
                      )}
                    >
                      <span>{r.emoji}</span> {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl font-black bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] hover:from-[#4338ca] hover:to-[#6d28d9] text-white shadow-md shadow-indigo-500/20"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Users className="h-4 w-4 mr-2" />}
              Aileye Katıl
            </Button>
          </form>
        )}

        <div className="pt-2 border-t border-border flex justify-center">
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-500 hover:text-rose-600 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Farklı hesaba geç / Çıkış yap
          </button>
        </div>
      </div>
    </div>
  );
}
