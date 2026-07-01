import { motion } from "framer-motion";
import { Bell, Check, Crosshair, Database, Lock, LogOut, MapPin, Moon, Plus } from "lucide-react";
import { Logo, Section } from "../components/ui";
import { CITIES } from "../mock-data/catalog";
import { catalogCount } from "../mock-data/restaurants";
import { liveAvailable, liveLabel, type DataMode } from "../places";
import { haptic, useToast } from "../lib/ui";
import { ALL_PLATFORMS } from "../platform-adapters/brands";
import { useStore, type ThemePref } from "../store/store";

const DIETARY = ["vegetarian", "vegan", "spicy", "gluten-free"];

export function Profile() {
  const connections = useStore((s) => s.connections);
  const registry = useStore((s) => s.registry);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const notifications = useStore((s) => s.notifications);
  const toggleNotifications = useStore((s) => s.toggleNotifications);
  const dietary = useStore((s) => s.dietary);
  const toggleDietary = useStore((s) => s.toggleDietary);
  const addresses = useStore((s) => s.addresses);
  const activeAddressId = useStore((s) => s.activeAddressId);
  const setActiveAddress = useStore((s) => s.setActiveAddress);
  const setCurrentLocation = useStore((s) => s.setCurrentLocation);
  const dataMode = useStore((s) => s.dataMode);
  const setDataMode = useStore((s) => s.setDataMode);
  const webviewDemo = useStore((s) => s.webviewDemo);
  const setWebviewDemo = useStore((s) => s.setWebviewDemo);
  const preferredPlatform = useStore((s) => s.preferredPlatform);
  const setPreferredPlatform = useStore((s) => s.setPreferredPlatform);
  const userName = useStore((s) => s.userName);
  const isGuest = useStore((s) => s.isGuest);
  const signOut = useStore((s) => s.signOut);
  const toast = useToast((s) => s.show);

  const useMyLocation = () => {
    haptic();
    if (!navigator.geolocation) {
      toast("Geolocation not available");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCurrentLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast("Using your current location");
      },
      () => toast("Couldn’t get your location"),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const toggleConn = async (id: (typeof ALL_PLATFORMS)[number]) => {
    haptic();
    if (connections[id]) {
      registry[id].disconnect();
      toast(`Disconnected ${registry[id].brand.displayName}`);
    } else {
      await registry[id].connect();
      toast(`Connected ${registry[id].brand.displayName}`);
    }
  };

  return (
    <div className="screen">
      <div className="screen-pad" style={{ paddingTop: 12 }}>
        <div className="display" style={{ marginBottom: 18 }}>Profile</div>

        <div className="card row gap3" style={{ padding: 16, alignItems: "center" }}>
          <div style={{ width: 56, height: 56, borderRadius: 99, background: "var(--primary)", color: "#fff", display: "grid", placeItems: "center", fontSize: 24, fontWeight: 800 }}>
            {isGuest ? "G" : userName[0]?.toUpperCase()}
          </div>
          <div className="col gap1">
            <div className="h2">{isGuest ? "Guest" : "Welcome back"}</div>
            <div className="caption">{isGuest ? "Sign in to save your preferences" : "connorgupta27@gmail.com"}</div>
          </div>
        </div>

        {/* Connected apps */}
        <Section title="Connected apps">
          <div className="card col">
            {ALL_PLATFORMS.map((id, i) => {
              const brand = registry[id].brand;
              const on = connections[id];
              return (
                <div key={id}>
                  {i > 0 && <div className="divider" />}
                  <button className="row gap3" style={{ padding: 14, width: "100%", textAlign: "left", alignItems: "center" }} onClick={() => toggleConn(id)}>
                    <Logo brand={brand} size={36} />
                    <div className="col grow">
                      <span className="label strong">{brand.displayName}</span>
                      <span className="caption">{on ? "Connected" : "Not connected"}</span>
                    </div>
                    {on ? (
                      <span className="badge badge-success"><Check size={12} /> On</span>
                    ) : (
                      <span className="chip" style={{ height: 30 }}><Plus size={13} /> Connect</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="row gap2 caption" style={{ alignItems: "flex-start", marginTop: 10 }}>
            <Lock size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>Westy never sees your passwords. Connections are simulated for this demo.</span>
          </div>
        </Section>

        {/* Address */}
        <Section
          title="Delivery address"
          action={
            <button className="caption row gap1" style={{ color: "var(--primary)" }} onClick={useMyLocation}>
              <Crosshair size={13} /> Use my location
            </button>
          }
        >
          <div className="card col">
            {addresses.map((a, i) => {
              const active = a.id === activeAddressId;
              return (
                <div key={a.id}>
                  {i > 0 && <div className="divider" />}
                  <button
                    className="row gap3"
                    style={{ padding: 14, width: "100%", textAlign: "left", alignItems: "center" }}
                    onClick={() => { haptic(); setActiveAddress(a.id); }}
                  >
                    <MapPin size={18} color={active ? "var(--primary)" : "var(--text-faint)"} />
                    <div className="col grow">
                      <span className="label strong">{a.label}</span>
                      <span className="caption">{a.line1}</span>
                    </div>
                    {active && <Check size={18} color="var(--primary)" />}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="caption" style={{ marginTop: 8 }}>
            Your address sets real delivery distance, which drives fees and ETAs.
          </div>
        </Section>

        {/* Appearance */}
        <Section title="Appearance">
          <div className="card col gap3" style={{ padding: 14 }}>
            <div className="row gap2 label strong"><Moon size={16} /> Theme</div>
            <div className="segmented" style={{ position: "relative" }}>
              {(["light", "dark", "system"] as ThemePref[]).map((t) => (
                <button key={t} className={theme === t ? "active" : ""} style={{ flex: 1, textTransform: "capitalize", color: theme === t ? "var(--text)" : "var(--text-dim)", background: theme === t ? "var(--surface)" : "transparent", boxShadow: theme === t ? "var(--shadow-sm)" : "none" }} onClick={() => setTheme(t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        </Section>

        {/* Dietary */}
        <Section title="Dietary preferences">
          <div className="row gap2" style={{ flexWrap: "wrap" }}>
            {DIETARY.map((d) => (
              <button key={d} className={`chip ${dietary.includes(d) ? "active" : ""}`} style={{ textTransform: "capitalize" }} onClick={() => toggleDietary(d)}>
                {d}
              </button>
            ))}
          </div>
        </Section>

        {/* Data source (Module A4) */}
        <Section title="Data source">
          <div className="card col gap3" style={{ padding: 14 }}>
            <div className="segmented" style={{ position: "relative" }}>
              {(["demo", "live"] as DataMode[]).map((m) => {
                const disabled = m === "live" && !liveAvailable;
                return (
                  <button
                    key={m}
                    className={dataMode === m ? "active" : ""}
                    style={{
                      flex: 1,
                      color: dataMode === m ? "var(--text)" : "var(--text-dim)",
                      background: dataMode === m ? "var(--surface)" : "transparent",
                      boxShadow: dataMode === m ? "var(--shadow-sm)" : "none",
                      opacity: disabled ? 0.45 : 1,
                    }}
                    onClick={() => { if (disabled) return; haptic(); setDataMode(m); if (m === "live") toast("Live: real restaurants near you"); }}
                  >
                    {m === "demo" ? "Demo" : "Live"}
                  </button>
                );
              })}
            </div>
            <div className="row gap2 label strong">
              <Database size={16} color="var(--primary)" />
              {dataMode === "live"
                ? `${liveLabel} · real restaurants near you`
                : `${catalogCount().toLocaleString()} restaurants · ${CITIES.length} US cities`}
            </div>
            <div className="caption" style={{ lineHeight: 1.45 }}>
              {dataMode === "live"
                ? "Real restaurant names & locations come live from OpenStreetMap (or Google Places with a key). "
                : "Restaurant data is synthetic for this demo (or, live, from OpenStreetMap / a places API at request time). "}
              Menu prices are estimates. Westy never scrapes DoorDash, Uber Eats, Grubhub or Postmates —
              the real price is shown on each platform’s own checkout.
            </div>
          </div>
        </Section>

        {/* Checkout method */}
        <Section title="Checkout">
          <div className="card col gap3" style={{ padding: 14, marginBottom: 12 }}>
            <span className="label strong">Preferred ordering app</span>
            <div className="row gap2" style={{ flexWrap: "wrap" }}>
              <button className={`chip ${preferredPlatform === null ? "active" : ""}`} onClick={() => { haptic(); setPreferredPlatform(null); }}>
                Cheapest
              </button>
              {ALL_PLATFORMS.map((id) => (
                <button key={id} className={`chip ${preferredPlatform === id ? "active" : ""}`} onClick={() => { haptic(); setPreferredPlatform(id); }}>
                  <Logo brand={registry[id].brand} size={16} /> {registry[id].brand.displayName}
                </button>
              ))}
            </div>
            <span className="caption">One-tap checkout uses this app when it carries the restaurant; otherwise we pick the cheapest.</span>
          </div>
          <button className="card row between" style={{ padding: 14, width: "100%" }} onClick={() => { haptic(); setWebviewDemo(!webviewDemo); }}>
            <span className="col gap1" style={{ textAlign: "left", maxWidth: 250 }}>
              <span className="label strong">In-app auto-checkout</span>
              <span className="caption">Experimental demo. Default checkout hands off to the platform’s own app/site (compliant). Auto-fill may conflict with platform terms.</span>
            </span>
            <span style={{ width: 48, height: 28, borderRadius: 99, background: webviewDemo ? "var(--primary)" : "var(--surface-3)", padding: 3, transition: "background .2s", flexShrink: 0 }}>
              <motion.div animate={{ x: webviewDemo ? 20 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 32 }} style={{ width: 22, height: 22, borderRadius: 99, background: "#fff", boxShadow: "var(--shadow-sm)" }} />
            </span>
          </button>
        </Section>

        {/* Notifications */}
        <Section title="Notifications">
          <button className="card row between" style={{ padding: 14, width: "100%" }} onClick={toggleNotifications}>
            <span className="row gap2 label strong"><Bell size={16} /> Promo & price alerts</span>
            <span style={{ width: 48, height: 28, borderRadius: 99, background: notifications ? "var(--primary)" : "var(--surface-3)", padding: 3, transition: "background .2s" }}>
              <motion.div animate={{ x: notifications ? 20 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 32 }} style={{ width: 22, height: 22, borderRadius: 99, background: "#fff", boxShadow: "var(--shadow-sm)" }} />
            </span>
          </button>
        </Section>

        <button className="btn btn-secondary btn-block" style={{ marginTop: 28, color: "var(--danger)" }} onClick={() => { haptic(); signOut(); }}>
          <LogOut size={16} /> Sign out
        </button>

        <div className="caption" style={{ textAlign: "center", marginTop: 20 }}>
          Westy · demo build · v0.1
        </div>
        <div className="caption" style={{ textAlign: "center", marginTop: 4, maxWidth: 280, marginInline: "auto" }}>
          Prices are simulated. Westy is not affiliated with DoorDash, Uber Eats, Grubhub or Postmates.
        </div>
      </div>
    </div>
  );
}
