import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { pressable } from "../components/ui";
import { haptic } from "../lib/ui";
import { useStore } from "../store/store";

const SLIDES = [
  {
    emoji: "🥡",
    title: "One search,\nevery app",
    body: "Search once. Westy checks DoorDash, Uber Eats, Grubhub & Postmates at the same time.",
  },
  {
    emoji: "🧮",
    title: "See the real\ntotal price",
    body: "Items, delivery, service fees, surge, taxes and promos — fully itemized, side by side.",
  },
  {
    emoji: "💸",
    title: "Always order\nfor less",
    body: "We highlight the cheapest option and hand you off to check out. Same food, lower bill.",
  },
];

export function Onboarding() {
  const signIn = useStore((s) => s.signIn);
  const [i, setI] = useState(0);

  // No accounts/passwords — go straight to connecting your delivery apps.
  const start = () => { haptic(); signIn(false); };
  const last = i === SLIDES.length - 1;

  return (
    <div className="screen-pad col" style={{ flex: 1, paddingTop: 8 }}>
      <div className="row between" style={{ height: 40 }}>
        <Wordmark />
        <button className="btn btn-ghost btn-sm dim" onClick={start}>
          Skip
        </button>
      </div>

      <div className="col grow" style={{ justifyContent: "center", alignItems: "center" }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="col"
            style={{ alignItems: "center", textAlign: "center", gap: 20 }}
          >
            <motion.div
              initial={{ scale: 0.6, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              style={{
                fontSize: 96,
                width: 168,
                height: 168,
                borderRadius: 48,
                background: "var(--surface)",
                boxShadow: "var(--shadow-md)",
                display: "grid",
                placeItems: "center",
              }}
            >
              {SLIDES[i].emoji}
            </motion.div>
            <div className="display" style={{ whiteSpace: "pre-line" }}>
              {SLIDES[i].title}
            </div>
            <div className="body dim" style={{ maxWidth: 290 }}>
              {SLIDES[i].body}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="row gap2" style={{ justifyContent: "center", marginBottom: 24 }}>
        {SLIDES.map((_, idx) => (
          <motion.div
            key={idx}
            animate={{
              width: idx === i ? 22 : 7,
              backgroundColor: idx === i ? "var(--primary)" : "var(--border-strong)",
            }}
            style={{ height: 7, borderRadius: 99 }}
          />
        ))}
      </div>

      <motion.button
        {...pressable}
        className="btn btn-primary btn-block"
        onClick={() => {
          if (last) start();
          else { haptic(); setI((v) => v + 1); }
        }}
      >
        {last ? "Get started" : "Next"}
        <ArrowRight size={18} />
      </motion.button>
    </div>
  );
}

export function Wordmark() {
  return (
    <div className="row gap2" style={{ alignItems: "center" }}>
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          background: "var(--primary)",
          color: "#fff",
          display: "grid",
          placeItems: "center",
          fontWeight: 800,
          fontSize: 18,
        }}
      >
        W
      </div>
      <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: "-0.02em" }}>westy</span>
    </div>
  );
}
