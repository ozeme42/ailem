"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FamilyMember, Account } from "@/lib/data";
import { DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "./ui/dialog";
import { Switch } from "./ui/switch";

const formSchema = z.object({
  name: z.string().min(2, "Hesap adı en az 2 karakter olmalıdır."),
  type: z.enum(['cash', 'bank', 'credit-card', 'other', 'debt']),
  ownerId: z.string({ required_error: "Lütfen bir sorumlu seçin." }),
  balance: z.coerce.number().default(0),
  creditLimit: z.coerce.number().optional(),
  statementDate: z.coerce.number().min(1).max(31).optional(),
  dueDate: z.coerce.number().min(1).max(31).optional(),
  targetLimit: z.coerce.number().optional(),
  color: z.string().optional(),
});

type NewAccountFormProps = {
  familyMembers: FamilyMember[];
  onSubmit: (data: Omit<Account, 'id' | 'familyId'>) => void;
  initialData?: Account | null;
  initialType?: Account['type'];
};

export function NewAccountForm({ familyMembers, onSubmit, initialData, initialType }: NewAccountFormProps) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: initialData?.name || "",
      type: initialData?.type || initialType || "bank",
      ownerId: initialData?.ownerId || undefined,
      balance: initialData?.balance || 0,
      creditLimit: initialData?.creditLimit || undefined,
      statementDate: initialData?.statementDate || undefined,
      dueDate: initialData?.dueDate || undefined,
      targetLimit: initialData?.targetLimit || undefined,
      color: (initialData as any)?.color || "#6B3A57",
    },
  });

  const accountType = form.watch("type");
  
  React.useEffect(() => {
    form.reset({
      name: initialData?.name || "",
      type: initialData?.type || initialType || "bank",
      ownerId: initialData?.ownerId || (familyMembers.length === 1 ? familyMembers[0].id : undefined),
      balance: initialData?.balance ?? 0,
      creditLimit: initialData?.creditLimit,
      statementDate: initialData?.statementDate,
      dueDate: initialData?.dueDate,
      targetLimit: initialData?.targetLimit,
      color: (initialData as any)?.color || "#6B3A57",
    });
  }, [initialData, initialType, familyMembers, form]);

  function handleFormSubmit(values: z.infer<typeof formSchema>) {
    const cleanValues: any = { ...values };
    (['creditLimit', 'statementDate', 'dueDate', 'targetLimit'] as const).forEach((k) => {
      if (cleanValues[k] === undefined || cleanValues[k] === null || cleanValues[k] === '' || Number.isNaN(Number(cleanValues[k]))) {
        delete cleanValues[k];
      } else {
        cleanValues[k] = Number(cleanValues[k]);
      }
    });
    onSubmit(cleanValues as Omit<Account, 'id' | 'familyId'>);
    form.reset();
  }

  return (
    <Form {...form}>
      <DialogHeader>
        <DialogTitle>{initialData ? "Hesabı Düzenle" : "Yeni Hesap Ekle"}</DialogTitle>
        <DialogDescription>
          Nakit, banka hesabı veya kredi kartı gibi yeni bir hesap oluşturun.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4 pt-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Hesap Adı</FormLabel>
              <FormControl><Input placeholder="Örn: Maaş Hesabım" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField control={form.control} name="type" render={({ field }) => (
            <FormItem>
              <FormLabel>Hesap Türü</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="bank">Banka Hesabı</SelectItem>
                  <SelectItem value="credit-card">Kredi Kartı</SelectItem>
                  <SelectItem value="cash">Nakit</SelectItem>
                  <SelectItem value="debt">Borç</SelectItem>
                  <SelectItem value="other">Diğer</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
        )} />
        <FormField
            control={form.control}
            name="ownerId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Hesap Sahibi</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl><SelectTrigger><SelectValue placeholder="Birini seçin" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {familyMembers.map((member) => (
                      <SelectItem key={member.id} value={member.id}>{member.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        <FormField
          control={form.control}
          name="balance"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{accountType === 'credit-card' ? 'Güncel Kredi Kartı Borcu' : accountType === 'debt' ? 'Mevcut Borç Tutarı' : 'Güncel Bakiye'}</FormLabel>
              <FormControl><Input type="number" step="any" placeholder="0.00" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {accountType === 'credit-card' && (
            <div className="p-4 border rounded-lg space-y-4 bg-slate-50 dark:bg-slate-900/50">
                 <div className="grid grid-cols-2 gap-3">
                     <FormField control={form.control} name="creditLimit" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Kart Limiti (₺)</FormLabel>
                            <FormControl><Input type="number" step="any" placeholder="Örn: 50000" {...field} value={field.value ?? ''} /></FormControl>
                            <FormMessage />
                        </FormItem>
                    )}/>
                     <FormField control={form.control} name="targetLimit" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Aylık Hedef (₺)</FormLabel>
                            <FormControl><Input type="number" step="any" placeholder="Örn: 15000" {...field} value={field.value ?? ''} /></FormControl>
                            <FormMessage />
                        </FormItem>
                    )}/>
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                     <FormField control={form.control} name="statementDate" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Hesap Kesim Günü</FormLabel>
                            <FormControl><Input type="number" min={1} max={31} placeholder="Örn: 27" {...field} value={field.value ?? ''} /></FormControl>
                        </FormItem>
                    )}/>
                     <FormField control={form.control} name="dueDate" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Son Ödeme Günü</FormLabel>
                            <FormControl><Input type="number" min={1} max={31} placeholder="Örn: 7" {...field} value={field.value ?? ''} /></FormControl>
                        </FormItem>
                    )}/>
                </div>
            </div>
        )}

        <FormField
          control={form.control}
          name="color"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Kart / Hesap Rengi</FormLabel>
              <div className="flex items-center gap-2.5 pt-1">
                {[
                  { hex: "#6B3A57", name: "Erik" },
                  { hex: "#2F6F63", name: "Çam" },
                  { hex: "#B5623F", name: "Toprak" },
                  { hex: "#4A4A8E", name: "İndigo" },
                  { hex: "#334155", name: "Antrasit" },
                  { hex: "#B45309", name: "Kehribar" },
                ].map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => field.onChange(c.hex)}
                    className={`w-8 h-8 rounded-full transition-transform ${field.value === c.hex ? "ring-2 ring-offset-2 ring-slate-900 scale-110" : "opacity-80 hover:opacity-100"}`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </FormItem>
          )}
        />

        <DialogFooter>
          <Button type="submit" className="w-full">{initialData ? 'Değişiklikleri Kaydet' : 'Hesabı Oluştur'}</Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
