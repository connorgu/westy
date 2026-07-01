import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Lock } from "lucide-react";
import { useState } from "react";
import { Logo, pressable } from "../components/ui";
import { ALL_PLATFORMS } from "../platform-adapters/brands";
import { haptic } from "../lib/ui";
import { useStore } from "../store/store";
import type { PlatformId } from "../types";

export function ConnectAccounts() {
  const connections = useStore((s) => s.connections);
  const registry = useStore((s) => s.registry);
  const connectedCount = useStore((s) => s.connectedCount());
  const resetTo = useStore((s) => s.resetTo);
  const [pending, setPending] = useState<PlatformId | null>(null);

  const connect = async (id: PlatformId) => {
    if (connections[id] || pending) return;
    setPending(id);
    haptic();
    await registry[id].connect();
    haptic([10, 40, 10]);
    setPending(null);
  };

  return (
    <div className="screen-pad col" style={{ flex: 1, paddingTop: 16 }}>
      <div className="col gap2">
        <div className="display">Connect your{"\n"}delivery apps</div>
        <div className="body dim">
          Link the apps you already use. Westy only compares prices across the ones you connect.
        </div>
      </div>

      <div
        className="col gap3"
        style={{ marginTop: 28, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
      >
        {ALL_PLATFORMS.map((id) => {
          const brand = registry[id].brand;
          const isConnected = connections[id];
          const isPending = pending === id;
          return (
            <motion.button
              key={id}
              {...pressable}
              onClick={() => connect(id)}
              className="card col gap3"
              style={{
                padding: 16,
                alignItems: "flex-start",
                borderColor: isConnected ? "var(--success)" : "var(--border)",
                background: isConnected ? "var(--success-tint)" : "var(--surface)",
                minHeight: 132,
                justifyContent: "space-between",
              }}
            >
              <Logo brand={brand} size={44} />
              <div className="col gap1" style={{ alignItems: "flex-start" }}>
                <div className="label strong">{brand.displayName}</div>
                <AnimatePresence mode="wait">
                  {isConnected ? (
                    <motion.span
                      key="c"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="badge badge-success"
                    >
                      <Check size={12} /> Connected
                    </motion.span>
                  ) : isPending ? (
                    <motion.span key="p" className="caption row gap1">
                      <Loader2 size={13} className="spin" />
                      Connecting…
                    </motion.span>
                  ) : (
                    <motion.span key="t" className="caption">
                      Tap to connect
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </motion.button>
          );
        })}
      </div>

      <div
        className="row gap2 caption"
        style={{ marginTop: 20, alignItems: "flex-start", color: "var(--text-dim)" }}
      >
        <Lock size={14} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          Westy never sees your passwords. These demo connections are simulated — no real accounts
          are accessed.
        </span>
      </div>

      <div className="grow" />

      <div className="col gap2">
        <motion.button
          {...pressable}
          className="btn btn-primary btn-block"
          disabled={connectedCount < 2}
          onClick={() => resetTo("home")}
        >
          {connectedCount < 2
            ? `Connect ${2 - connectedCount} more to start`
            : `Continue with ${connectedCount} apps`}
        </motion.button>
        <button className="btn btn-ghost btn-block dim" onClick={() => resetTo("home")}>
          Browse first
        </button>
      </div>

      <style>{`.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
