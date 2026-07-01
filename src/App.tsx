import { AnimatePresence, motion } from "framer-motion";
import { PiggyBank, Receipt, Search, User } from "lucide-react";
import { useEffect } from "react";
import { useToast } from "./lib/ui";
import { Alerts } from "./screens/Alerts";
import { Checkout } from "./screens/Checkout";
import { Compare } from "./screens/Compare";
import { ConnectAccounts } from "./screens/ConnectAccounts";
import { DishCompare } from "./screens/DishCompare";
import { Handoff } from "./screens/Handoff";
import { Home } from "./screens/Home";
import { Onboarding } from "./screens/Onboarding";
import { Orders } from "./screens/Orders";
import { Profile } from "./screens/Profile";
import { Restaurant } from "./screens/Restaurant";
import { Savings } from "./screens/Savings";
import { SearchResults } from "./screens/SearchResults";
import { currentRoute, useStore, type ScreenName } from "./store/store";
import type { PlatformId as PID } from "./types";

const TABS: { name: ScreenName; label: string; icon: typeof Search }[] = [
  { name: "home", label: "Search", icon: Search },
  { name: "orders", label: "Orders", icon: Receipt },
  { name: "savings", label: "Savings", icon: PiggyBank },
  { name: "profile", label: "Profile", icon: User },
];

function useTheme() {
  const theme = useStore((s) => s.theme);
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const resolved =
        theme === "system"
          ? window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : theme;
      root.setAttribute("data-theme", resolved);
    };
    apply();
    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [theme]);
}

function ScreenRouter() {
  const route = useStore(currentRoute);
  const p = route.params ?? {};
  switch (route.name) {
    case "onboarding":
      return <Onboarding />;
    case "connect":
      return <ConnectAccounts />;
    case "home":
      return <Home />;
    case "searchResults":
      return <SearchResults q={(p.q as string) ?? ""} />;
    case "restaurant":
      return <Restaurant id={p.id as string} highlight={p.highlight as string | undefined} />;
    case "compare":
      return <Compare />;
    case "dishCompare":
      return <DishCompare name={p.name as string} emoji={p.emoji as string | undefined} />;
    case "handoff":
      return <Handoff platformId={p.platformId as PID} />;
    case "checkout":
      return <Checkout platformId={p.platformId as PID} />;
    case "alerts":
      return <Alerts />;
    case "orders":
      return <Orders />;
    case "savings":
      return <Savings />;
    case "profile":
      return <Profile />;
    default:
      return <Home />;
  }
}

function TabBar() {
  const route = useStore(currentRoute);
  const resetTo = useStore((s) => s.resetTo);
  return (
    <div className="tabbar">
      {TABS.map((t) => {
        const Icon = t.icon;
        const active = route.name === t.name;
        return (
          <button key={t.name} className={active ? "active" : ""} onClick={() => resetTo(t.name)}>
            <Icon size={22} strokeWidth={active ? 2.4 : 2} />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

function StatusBar() {
  return (
    <div className="statusbar">
      <span>9:41</span>
      <div className="dots">
        <span>􀙇</span>
        <svg width="20" height="12" viewBox="0 0 20 12" fill="none">
          <rect x="0.5" y="0.5" width="16" height="11" rx="3" stroke="currentColor" opacity="0.5" />
          <rect x="2" y="2" width="13" height="8" rx="1.5" fill="currentColor" />
          <rect x="17.5" y="4" width="1.5" height="4" rx="0.75" fill="currentColor" opacity="0.5" />
        </svg>
      </div>
    </div>
  );
}

function Toast() {
  const message = useToast((s) => s.message);
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          className="toast"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function App() {
  useTheme();
  const route = useStore(currentRoute);
  const showTabs = ["home", "orders", "savings", "profile"].includes(route.name);
  const showStatus = route.name !== "onboarding";

  return (
    <div className="stage">
      <div className="device">
        {showStatus && <StatusBar />}
        <Toast />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={route.name + JSON.stringify(route.params ?? {})}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
            >
              <ScreenRouter />
            </motion.div>
          </AnimatePresence>
        </div>
        {showTabs && <TabBar />}
      </div>
    </div>
  );
}
