
"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Recipe } from "@/lib/data";
import { Textarea } from "./ui/textarea";

const formSchema = z.object({
  title: z.string().min(3, "Başlık en az 3 karakter olmalıdır."),
  category: z.string().default('Genel'),
  rating: z.coerce.number().min(1).max(5).default(4),
  instructions: z.string().optional(),
  sourceUrl: z.string().url("Geçerli bir URL giriniz.").optional().or(z.literal('')),
  imageUrlsText: z.string().optional(),
});

type NewRecipeFormProps = {
  onSubmit: (data: Omit<Recipe, 'id' | 'familyId'>) => void;
  initialData?: Recipe | null;
};

export function NewRecipeForm({ onSubmit, initialData }: NewRecipeFormProps) {
  type FormValues = z.infer<typeof formSchema>;
  const initialValues = React.useMemo<FormValues>(() => ({
    title: initialData?.title || "",
    category: initialData?.category || "Genel",
    rating: initialData?.rating ?? 4,
    instructions: initialData?.instructions || "",
    sourceUrl: initialData?.sourceUrl || "",
    imageUrlsText: (initialData?.imageUrls || []).join("\n"),
  }), [initialData]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
  });

  React.useEffect(() => {
    form.reset(initialValues);
  }, [initialValues, form]);

  const imageUrlsPreview = (form.watch("imageUrlsText") || "")
    .split(/[\n,]+/)
    .map((u) => u.trim())
    .filter(Boolean);

  function handleFormSubmit(values: FormValues) {
    const imageUrls = (values.imageUrlsText || "")
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);
    const { imageUrlsText: _ignored, ...rest } = values;
    onSubmit({ ...rest, imageUrls });
    form.reset();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tarif Adı</FormLabel>
              <FormControl><Input placeholder="Örn: Fırında Tavuk" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        
        <FormField
          control={form.control}
          name="sourceUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tarif Linki (Opsiyonel)</FormLabel>
              <FormControl>
                <Input placeholder="https://..." type="url" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="imageUrlsText"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Görsel URL'leri (Opsiyonel)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder={"https://...\nhttps://..."}
                  className="resize-y"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {imageUrlsPreview.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {imageUrlsPreview.map((url, idx) => (
              <img
                key={`${url}-${idx}`}
                src={url}
                alt={`Tarif görseli ${idx + 1}`}
                className="h-20 w-28 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
              />
            ))}
          </div>
        )}

        <FormField
          control={form.control}
          name="instructions"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Hazırlanışı (Opsiyonel)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Tarifin hazırlanışını buraya yazın..."
                  className="resize-y"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit">{initialData ? 'Tarifi Güncelle' : 'Tarifi Kaydet'}</Button>
      </form>
    </Form>
  );
}

    