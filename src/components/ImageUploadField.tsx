"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Trash2, Edit3, Check, X, RefreshCw } from "lucide-react";

export function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("تعذر قراءة الصورة"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("صيغة الصورة غير مدعومة"));
      img.onload = () => {
        const maxSide = 360;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function ImageUploadField({
  label = "صورة (اختياري)",
  value,
  onChange,
  capture,
}: {
  label?: string;
  value?: string;
  onChange: (val: string) => void;
  capture?: "environment" | "user";
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChange(dataUrl);
    } catch {
      // ignore invalid file
    }
    e.target.value = "";
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-slate-600">{label}</label>
      <div className="flex items-center gap-3">
        {value ? (
          <img
            src={value}
            alt={label}
            className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400 shrink-0">
            <ImagePlus className="w-5 h-5" />
          </div>
        )}

        <div className="flex-1 flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture={capture}
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
          >
            <ImagePlus className="w-3.5 h-3.5 text-emerald-600" />
            {value ? "تغيير الصورة" : "رفع صورة"}
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              حذف
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Multi-Image Editor for Meal Preparation Methods:
 * Supports adding 1 or multiple images per preparation method,
 * replacing/editing any image, deleting any image, and renaming/deleting the method itself.
 */
export function PreparationOptionsWithImages({
  options,
  optionImages,
  onChangeOptions,
  onChangeOptionImages,
}: {
  options: string[];
  optionImages: Record<string, string[]>;
  onChangeOptions: (next: string[]) => void;
  onChangeOptionImages: (next: Record<string, string[]>) => void;
}) {
  const [editingOpt, setEditingOpt] = useState<string | null>(null);
  const [editingVal, setEditingVal] = useState("");
  const addInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<{ opt: string; idx: number } | null>(null);

  if (options.length === 0) return null;

  const handleAddFiles = async (opt: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: string[] = [];
    for (const file of Array.from(files)) {
      try {
        const dataUrl = await compressImageToDataUrl(file);
        added.push(dataUrl);
      } catch {
        // skip unsupported file
      }
    }
    if (added.length === 0) return;
    const prevList = optionImages[opt] ?? [];
    onChangeOptionImages({
      ...optionImages,
      [opt]: [...prevList, ...added],
    });
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !replaceTarget) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const { opt, idx } = replaceTarget;
      const list = [...(optionImages[opt] ?? [])];
      list[idx] = dataUrl;
      onChangeOptionImages({ ...optionImages, [opt]: list });
    } catch {
      // ignore invalid file
    } finally {
      setReplaceTarget(null);
    }
  };

  const handleDeleteImage = (opt: string, idx: number) => {
    const list = (optionImages[opt] ?? []).filter((_, i) => i !== idx);
    const next = { ...optionImages };
    if (list.length > 0) next[opt] = list;
    else delete next[opt];
    onChangeOptionImages(next);
  };

  const handleDeleteOption = (opt: string) => {
    onChangeOptions(options.filter((x) => x !== opt));
    if (optionImages[opt]) {
      const next = { ...optionImages };
      delete next[opt];
      onChangeOptionImages(next);
    }
  };

  const handleSaveRename = (oldOpt: string) => {
    const trimmed = editingVal.trim();
    setEditingOpt(null);
    if (!trimmed || trimmed === oldOpt) return;
    if (options.includes(trimmed)) return;
    onChangeOptions(options.map((o) => (o === oldOpt ? trimmed : o)));
    if (optionImages[oldOpt]) {
      const next = { ...optionImages };
      next[trimmed] = next[oldOpt];
      delete next[oldOpt];
      onChangeOptionImages(next);
    }
  };

  return (
    <div className="space-y-2 pt-1.5">
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        onChange={handleReplaceFile}
        className="hidden"
      />
      {options.map((opt) => {
        const imgs = optionImages[opt] ?? [];
        const isEditing = editingOpt === opt;
        return (
          <div
            key={opt}
            className="rounded-xl border border-emerald-200 bg-white p-2.5 space-y-2 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              {isEditing ? (
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    type="text"
                    value={editingVal}
                    onChange={(e) => setEditingVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveRename(opt);
                      }
                    }}
                    className="flex-1 px-2 py-1 rounded-lg border border-emerald-400 text-xs bg-white"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveRename(opt)}
                    className="p-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    title="حفظ الاسم"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingOpt(null)}
                    className="p-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
                    title="إلغاء"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                    {opt}
                  </span>
                  {imgs.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-500">
                      ({imgs.length} {imgs.length === 1 ? "صورة" : "صور"})
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1">
                <input
                  ref={(el) => {
                    addInputRefs.current[opt] = el;
                  }}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    handleAddFiles(opt, e.target.files);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => addInputRefs.current[opt]?.click()}
                  className="px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1"
                  title="إضافة صورة أو عدة صور لهذه الطريقة"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {imgs.length > 0 ? "+ صورة إضافية" : "+ إضافة صورة"}
                </button>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOpt(opt);
                      setEditingVal(opt);
                    }}
                    className="p-1 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
                    title="تعديل اسم الطريقة"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteOption(opt)}
                  className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="حذف الطريقة"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {imgs.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {imgs.map((src, idx) => (
                  <div
                    key={`${opt}-img-${idx}`}
                    className="relative group w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                  >
                    <img
                      src={src}
                      alt={`${opt} ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-slate-900/75 flex items-center justify-around py-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setReplaceTarget({ opt, idx });
                          replaceInputRef.current?.click();
                        }}
                        className="p-0.5 text-white hover:text-emerald-300"
                        title="تغيير / تعديل هذه الصورة"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteImage(opt, idx)}
                        className="p-0.5 text-white hover:text-rose-300"
                        title="حذف هذه الصورة"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
