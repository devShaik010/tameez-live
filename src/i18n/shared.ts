import messages from "./ar.json";
export type Locale = "ar" | "en";
export const DEFAULT_LOCALE: Locale = "ar";
export const LOCALE_COOKIE = "tameez-locale";
export function normalizeSearch(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, "")
    .toLowerCase()
    .trim();
}
export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}
const normalized = (value: string) =>
  value.replace(/\s+/g, " ").trim().toLowerCase();
const exactArabic = new Map(
  Object.entries(messages).map(([key, value]) => [
    key.replace(/\s+/g, " ").trim(),
    value,
  ]),
);
const arabic = new Map(
  Object.entries(messages).map(([key, value]) => [normalized(key), value]),
);
export function translate(
  locale: Locale,
  message: string | number | null | undefined,
): string {
  if (message == null) return "";
  const source = String(message);
  if (locale === "en") return source;
  const key = source.replace(/\s+/g, " ").trim();
  const found = exactArabic.get(key) ?? arabic.get(normalized(source));
  if (found !== undefined)
    return `${source.match(/^\s*/)?.[0] || ""}${found}${source.match(/\s*$/)?.[0] || ""}`;
  const tr = (value: string) => translate(locale, value);
  let match: RegExpMatchArray | null;
  if (/^[\w.[\]]+: (?:Invalid|Too small|Too big|Expected)/i.test(source)) {
    return source
      .split("; ")
      .map((part) => {
        const issue = part.match(/^([\w.[\]]+): (.+)$/);
        if (!issue) return tr(part);
        const field =
          issue[1]
            .split(".")
            .filter((segment) => !/^\d+$/.test(segment))
            .at(-1) || issue[1];
        const detail = issue[2];
        let guidance = tr("Please enter a valid value.");
        const minimum = detail.match(/string to have >=(\d+) characters/);
        const maximum = detail.match(/string to have <=(\d+) characters/);
        if (/email/i.test(detail))
          guidance = tr("Enter a valid email address.");
        else if (minimum) guidance = `استخدم ${minimum[1]} أحرف على الأقل.`;
        else if (maximum) guidance = `استخدم ${maximum[1]} أحرف كحد أقصى.`;
        else if (/URL/i.test(detail))
          guidance = tr("Enter a valid web address.");
        else if (/undefined|received null/i.test(detail))
          guidance = tr("Please fill out this field.");
        return `${tr(field)}: ${guidance}`;
      })
      .join("؛ ");
  }
  if ((match = source.match(/^([+−-]?)₹([\d,.]+)$/))) {
    const amount =
      Number(match[2].replaceAll(",", "")) *
      (match[1] === "-" || match[1] === "−" ? -1 : 1);
    return new Intl.NumberFormat("ar-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: match[2].includes(".") ? 2 : 0,
      maximumFractionDigits: match[2].includes(".") ? 2 : 0,
      signDisplay: match[1] === "+" ? "always" : "auto",
    }).format(amount);
  }
  if ((match = source.match(/^(\d+(?:\.\d+)?)\s*oz$/i)))
    return `${new Intl.NumberFormat("ar").format(Number(match[1]))} أونصة`;
  if ((match = source.match(/^(\d+(?:\.\d+)?)\s*m$/i)))
    return `${new Intl.NumberFormat("ar").format(Number(match[1]))} متر`;
  if ((match = source.match(/^Shopping bag, (\d+) items$/)))
    return `حقيبة التسوّق، ${match[1]} منتجات`;
  if ((match = source.match(/^YOUR BAG \((\d+)\)$/i)))
    return `حقيبتك (${match[1]})`;
  if ((match = source.match(/^Quick add (.+)$/)))
    return `إضافة سريعة: ${tr(match[1])}`;
  if ((match = source.match(/^(Save|Remove) (.+)$/)))
    return `${match[1] === "Save" ? "احفظ" : "أزل"} ${tr(match[2])}`;
  if ((match = source.match(/^(Decrease|Increase) (.+) quantity$/)))
    return `${match[1] === "Decrease" ? "قلّل" : "زِد"} كمية ${tr(match[2])}`;
  if ((match = source.match(/^View product image (\d+)$/)))
    return `اعرض صورة المنتج ${match[1]}`;
  if ((match = source.match(/^Choose (.+)$/))) return `اختر ${tr(match[1])}`;
  if ((match = source.match(/^Results for “(.+)”$/)))
    return `نتائج البحث عن «${match[1]}»`;
  if ((match = source.match(/^(\d+) available in this size$/)))
    return `الكمية المتوفرة بهذا المقاس: ${match[1]}`;
  if ((match = source.match(/^Search (.+)$/i)))
    return `ابحث في ${tr(match[1])}`;
  if ((match = source.match(/^(.+) training with Tameez equipment$/)))
    return `${tr(match[1])} من معدات تميّز`;
  for (const ending of [
    "will be hidden from the storefront. Existing orders and stock history are kept.",
    "will become available on the storefront.",
    "will lose access to the store account. Their order history is retained.",
    "will regain access to the store account.",
  ]) {
    if (source.endsWith(` ${ending}`))
      return `${tr(source.slice(0, -ending.length).trim())} ${tr(ending)}`;
  }
  if ((match = source.match(/^Cannot change (.+) order to (.+)$/)))
    return `لا يمكن تغيير حالة الطلب من ${tr(match[1])} إلى ${tr(match[2])}`;
  if (source.includes(" · ")) return source.split(" · ").map(tr).join(" · ");
  return source;
}
export type Translator = (
  message: string | number | null | undefined,
) => string;
