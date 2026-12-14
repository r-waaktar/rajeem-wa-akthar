export function sanitizeText(value: unknown, maxLen = 200): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

/**
 * Normalizes Saudi mobile numbers to 05XXXXXXXX when possible.
 * Accepts 05XXXXXXXX, 9665XXXXXXXX, +9665XXXXXXXX, 5XXXXXXXX.
 */
export function normalizeSaudiPhone(value: unknown): string {
  if (typeof value !== "string") return "";
  const digits = value.replace(/[^\d]/g, "");
  if (/^05\d{8}$/.test(digits)) return digits;
  if (/^9665\d{8}$/.test(digits)) return `0${digits.slice(3)}`;
  if (/^009665\d{8}$/.test(digits)) return `0${digits.slice(5)}`;
  if (/^5\d{8}$/.test(digits)) return `0${digits}`;
  return digits;
}

export function validateSaudiPhone(value: unknown): { ok: boolean; normalized: string; error?: string } {
  const normalized = normalizeSaudiPhone(value);
  if (!normalized) {
    return { ok: false, normalized: "", error: "يرجى إدخال رقم الجوال." };
  }
  if (!/^05\d{8}$/.test(normalized)) {
    return {
      ok: false,
      normalized,
      error: "يرجى إدخال رقم جوال سعودي صحيح مكون من 10 أرقام ويبدأ بـ 05 (مثال: 0551234567).",
    };
  }
  return { ok: true, normalized };
}

export function validateNationalId(
  value: unknown,
  required = false
): { ok: boolean; normalized: string; error?: string } {
  const digits = typeof value === "string" ? value.replace(/[^\d]/g, "") : "";
  if (!digits) {
    if (required) {
      return { ok: false, normalized: "", error: "يرجى إدخال رقم الهوية الوطنية أو الإقامة." };
    }
    return { ok: true, normalized: "" };
  }
  if (!/^[12]\d{9}$/.test(digits)) {
    return {
      ok: false,
      normalized: digits,
      error: "يجب أن يتكون رقم الهوية/الإقامة من 10 أرقام ويبدأ بـ 1 أو 2.",
    };
  }
  return { ok: true, normalized: digits };
}

export function validateDateRange(
  startDate: unknown,
  endDate: unknown
): { ok: boolean; error?: string } {
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  if (typeof startDate !== "string" || !isoPattern.test(startDate)) {
    return { ok: false, error: "تاريخ البداية غير صالح." };
  }
  if (typeof endDate !== "string" || !isoPattern.test(endDate)) {
    return { ok: false, error: "تاريخ النهاية غير صالح." };
  }
  if (endDate < startDate) {
    return { ok: false, error: "تاريخ الانتهاء يجب أن يكون مساوياً أو بعد تاريخ البداية." };
  }
  return { ok: true };
}

export function maskPhone(phone?: string): string {
  if (!phone) return "—";
  const clean = phone.trim();
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 2)}XXXX${clean.slice(-4)}`;
}

export function maskNationalId(nationalId?: string): string {
  if (!nationalId) return "—";
  const clean = nationalId.trim();
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 2)}XXXX${clean.slice(-4)}`;
}

export const COMMON_ALLERGENS = [
  "الأسماك",
  "القشريات (روبيان)",
  "الغلوتين / القمح",
  "الألبان",
  "البيض",
  "السمسم",
  "المكسرات",
  "الصويا",
] as const;
