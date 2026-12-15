"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Check, ChevronLeft, Flame, Plus, Target, Trash2 } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Task } from "@/lib/data";
import { addTask, deleteTask, onTasksUpdate, updateHabitCompletion } from "@/lib/dataService";
import { cn } from "@/lib/utils";

export default function HabitsPage() {
  const { familyMembers, familyId } = useAuth();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPoints, setNewPoints] = useState("10");

  const todayStr = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (familyMembers.length > 0 && !selectedMemberId) {
      setSelectedMemberId(familyMembers[0].id);
    }
  }, [familyMembers, selectedMemberId]);

  useEffect(() => {
    const unsub = onTasksUpdate((data) => {
      setTasks(data || []);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const habits = useMemo(
    () =>
      tasks.filter(
        (t) => t.isRecurring && (!selectedMemberId || t.assigneeId === selectedMemberId)
      ),
    [tasks, selectedMemberId]
  );

  const completedCount = habits.filter((h) => h.completedDates?.includes(todayStr)).length;
  const progressPct = habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;

  const handleToggle = async (habit: Task) => {
    const done = habit.completedDates?.includes(todayStr) || false;
    try {
      await updateHabitCompletion(habit.id, new Date(), !done);
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !selectedMemberId || !familyId) return;
    try {
      await addTask({
        title: newTitle.trim(),
        completed: false,
        dueDate: todayStr,
        assigneeId: selectedMemberId,
        points: Number(newPoints) || 10,
        category: "Kişisel",
        isRecurring: true,
        recurrenceType: "daily",
        completedDates: [],
        streak: 0,
      });
      setNewTitle("");
      setNewPoints("10");
      setModalOpen(false);
      toast({ title: "Alışkanlık eklendi" });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-violet-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-24">
      <div className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            </Link>
            <h1 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-orange-500" /> Alışkanlıklar
            </h1>
          </div>
          <Button onClick={() => setModalOpen(true)} className="rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold gap-1.5">
            <Plus className="w-4 h-4" /> Yeni Alışkanlık
          </Button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-6 space-y-6">
        {familyMembers.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {familyMembers.map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMemberId(m.id)}
                className={cn(
                  "px-4 py-2 rounded-full text-xs font-bold border whitespace-nowrap transition-all",
                  selectedMemberId === m.id
                    ? "bg-violet-600 text-white border-violet-600 shadow-sm"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                )}
              >
                {m.name}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <div className="bg-gradient-to-br from-violet-600 to-indigo-600 rounded-3xl p-6 text-white shadow-lg flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-violet-200">Bugünkü İlerleme</p>
                <p className="text-3xl font-black mt-1">
                  {completedCount} / {habits.length}
                </p>
              </div>
              <div className="w-16 h-16 rounded-full bg-white/20 border-4 border-white/30 flex items-center justify-center font-black text-lg">
                %{progressPct}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            {habits.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-200 dark:border-slate-800">
                <Target className="w-10 h-10 text-violet-400 mx-auto mb-3" />
                <p className="text-slate-500 font-medium">Henüz alışkanlık eklenmemiş.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {habits.map((h) => {
                  const done = h.completedDates?.includes(todayStr) || false;
                  return (
                    <div
                      key={h.id}
                      onClick={() => handleToggle(h)}
                      className={cn(
                        "flex items-center justify-between p-4 rounded-3xl border cursor-pointer transition-all hover:shadow-sm",
                        done
                          ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <div
                          className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center border-2 shrink-0",
                            done ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-300 dark:border-slate-600"
                          )}
                        >
                          {done && <Check className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className={cn("font-bold truncate", done ? "line-through text-slate-400" : "text-slate-900 dark:text-white")}>
                            {h.title}
                          </p>
                          <p className="text-xs text-orange-500 font-bold flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5" /> {h.streak || 0} gün seri · +{h.points || 10} XP
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTask(h.id);
                        }}
                        className="text-slate-400 hover:text-rose-500 p-2 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle>Yeni Alışkanlık</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddHabit} className="space-y-4">
            <Input placeholder="Alışkanlık adı (ör. Günde 20 sayfa kitap)" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
            <Input type="number" placeholder="XP Puanı (ör. 10)" value={newPoints} onChange={(e) => setNewPoints(e.target.value)} />
            <DialogFooter>
              <Button type="submit" className="w-full bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl">
                Kaydet
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
