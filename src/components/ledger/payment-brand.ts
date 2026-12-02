/**
 * Card brand identity colors. `fg` is the icon color that stays legible on `color`.
 * `point: true` 인 항목은 카드가 아니라 포인트 결제수단 — 아이콘이 카드 대신 동그란 "P" 코인으로 그려진다.
 * 포인트 항목은 카드사 이름이 섞여도(예: "삼성카드 포인트") 포인트로 보이도록 맨 앞에 둔다.
 */
export const PAYMENT_BRANDS = [
  { key: "naverpoint", match: /(네이버|naver|n\s*pay).*(포인트|point)/i, label: "네이버포인트", color: "#03C75A", fg: "#ffffff", point: true },
  { key: "tosspoint", match: /(토스|toss).*(포인트|point)/i, label: "토스포인트", color: "#0064FF", fg: "#ffffff", point: true },
  { key: "point", match: /포인트|point/i, label: "포인트", color: "#F5A623", fg: "#ffffff", point: true },
  { key: "samsung", match: /삼성|samsung/i, label: "삼성카드", color: "#1428A0", fg: "#ffffff" },
  { key: "kb", match: /국민|\bkb\b|kookmin/i, label: "국민카드", color: "#FFD600", fg: "#1a1a1a" },
  { key: "bc", match: /\bbc\b|비씨/i, label: "BC카드", color: "#E30613", fg: "#ffffff" },
  { key: "clt", match: /clt|복지|cyberlogitec|사이버로지텍/i, label: "CLT 복지카드", color: "#000000", fg: "#ffffff" },
  // 현대카드(예: 대한항공 030) — 현대카드 아이덴티티: 블랙 바탕 + 레드 포인트.
  { key: "hyundai", match: /현대|hyundai|대한항공|\b030\b/i, label: "현대카드", color: "#000000", fg: "#DA0011" },
  { key: "seoulpay", match: /서울\s*페이|seoul\s*pay/i, label: "서울페이", color: "#00B5E2", fg: "#ffffff" },
] as const;

export function isPointBrand(key?: string | null): boolean {
  const def = PAYMENT_BRANDS.find((b) => b.key === key);
  return !!def && "point" in def && def.point === true;
}

/** Returns the brand key whose pattern matches the payment method name, or null. */
export function detectPaymentBrand(name?: string | null): string | null {
  const trimmed = name?.trim();
  if (!trimmed) return null;
  for (const brand of PAYMENT_BRANDS) {
    if (brand.match.test(trimmed)) return brand.key;
  }
  return null;
}

export function paymentBrandColor(name?: string | null): string | null {
  const key = detectPaymentBrand(name);
  return PAYMENT_BRANDS.find((b) => b.key === key)?.color ?? null;
}
