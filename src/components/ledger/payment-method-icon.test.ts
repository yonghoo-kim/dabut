import { describe, expect, it } from "vitest";
import { detectPaymentBrand } from "./payment-method-icon";

describe("detectPaymentBrand", () => {
  it.each([
    ["삼성카드", "samsung"],
    ["Samsung Card", "samsung"],
    ["국민카드", "kb"],
    ["KB 국민", "kb"],
    ["BC카드", "bc"],
    ["비씨카드", "bc"],
    ["CLT 복지카드", "clt"],
    ["복지카드", "clt"],
    ["서울페이", "seoulpay"],
    ["서울 페이", "seoulpay"],
    ["Seoul Pay", "seoulpay"],
    ["대한항공 030", "hyundai"],
    ["현대카드", "hyundai"],
    ["네이버포인트", "naverpoint"],
    ["네이버 포인트", "naverpoint"],
    ["네이버페이 포인트", "naverpoint"],
    ["토스포인트", "tosspoint"],
    ["토스 포인트", "tosspoint"],
    ["삼성카드 포인트", "point"],
    ["L.POINT", "point"],
  ])("%s -> %s", (name, key) => {
    expect(detectPaymentBrand(name)).toBe(key);
  });

  it("returns null for unknown, empty, or missing names", () => {
    expect(detectPaymentBrand("현금")).toBeNull();
    expect(detectPaymentBrand("토스뱅크 체크카드")).toBeNull();
    expect(detectPaymentBrand("")).toBeNull();
    expect(detectPaymentBrand(null)).toBeNull();
    expect(detectPaymentBrand(undefined)).toBeNull();
  });
});
