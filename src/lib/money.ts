/**
 * Money is always integer cents. Never use floats for currency math.
 */
export type Money = { cents: number; currency: "USD" };

export const money = (cents: number): Money => ({
  cents: Math.round(cents),
  currency: "USD",
});

export const dollars = (amount: number): Money => money(Math.round(amount * 100));

export const add = (...vals: Money[]): Money =>
  money(vals.reduce((sum, v) => sum + v.cents, 0));

export const sub = (a: Money, b: Money): Money => money(a.cents - b.cents);

export const mul = (a: Money, factor: number): Money => money(a.cents * factor);

/** Percentage of a base amount (e.g. pct(subtotal, 0.15) = 15%). */
export const pct = (base: Money, fraction: number): Money =>
  money(base.cents * fraction);

export const isZero = (a: Money): boolean => a.cents === 0;
export const lt = (a: Money, b: Money): boolean => a.cents < b.cents;
export const max = (a: Money, b: Money): Money => (a.cents >= b.cents ? a : b);

/** Clamp a discount so it never exceeds what it's applied against. */
export const clampDiscount = (discount: Money, cap: Money): Money =>
  money(Math.min(discount.cents, cap.cents));

export const format = (m: Money): string => {
  const sign = m.cents < 0 ? "-" : "";
  const abs = Math.abs(m.cents);
  return `${sign}$${(abs / 100).toFixed(2)}`;
};
