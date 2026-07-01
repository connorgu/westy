import { motion } from "framer-motion";
import { Star } from "lucide-react";
import type { ReactNode } from "react";
import type { PlatformBrand } from "../types";

export function Logo({
  brand,
  size = 40,
}: {
  brand: PlatformBrand;
  size?: number;
}) {
  return (
    <span
      className="logo"
      style={{
        background: brand.color,
        width: size,
        height: size,
        fontSize: size * 0.36,
        borderRadius: size * 0.28,
      }}
    >
      {brand.short}
    </span>
  );
}

export function Stars({ rating, reviews }: { rating: number; reviews?: number }) {
  return (
    <span className="row gap1 caption" style={{ color: "var(--text-dim)" }}>
      <Star size={13} fill="var(--warning)" color="var(--warning)" />
      <span style={{ fontWeight: 700, color: "var(--text)" }}>{rating.toFixed(1)}</span>
      {reviews != null && <span>({reviews.toLocaleString()})</span>}
    </span>
  );
}

export function Skeleton({
  w = "100%",
  h = 16,
  r = 8,
  style,
}: {
  w?: number | string;
  h?: number | string;
  r?: number;
  style?: React.CSSProperties;
}) {
  return <div className="skel" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const idx = options.findIndex((o) => o.value === value);
  const pct = 100 / options.length;
  return (
    <div className="segmented">
      <motion.div
        className="seg-thumb"
        animate={{ left: `calc(${idx * pct}% + 4px)` }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        style={{ width: `calc(${pct}% - 8px)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          className={value === o.value ? "active" : ""}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  emoji,
  title,
  subtitle,
  action,
}: {
  emoji: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div
      className="col"
      style={{ alignItems: "center", textAlign: "center", padding: "48px 24px", gap: 8 }}
    >
      <div style={{ fontSize: 52, marginBottom: 4 }}>{emoji}</div>
      <div className="h2">{title}</div>
      {subtitle && <div className="body dim" style={{ maxWidth: 260 }}>{subtitle}</div>}
      {action && <div style={{ marginTop: 12 }}>{action}</div>}
    </div>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="col gap3" style={{ marginTop: 24 }}>
      <div className="row between">
        <div className="h2">{title}</div>
        {action}
      </div>
      {children}
    </div>
  );
}

export const pressable = {
  whileTap: { scale: 0.97 },
  transition: { type: "spring" as const, stiffness: 500, damping: 30 },
};
