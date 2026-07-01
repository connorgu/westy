import { MotionGlobalConfig } from "framer-motion";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Browsers pause requestAnimationFrame while a tab is hidden (e.g. headless
// capture), which freezes framer-motion mount transitions at opacity 0. Two
// safeguards so content is never stuck invisible:
//   1. skipAnimations -> framer jumps straight to end states.
//   2. an rAF -> setTimeout fallback while hidden so that single "skip" tick
//      still fires (rAF alone never would).
const prefersReduced =
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

MotionGlobalConfig.skipAnimations = document.hidden || prefersReduced;

const nativeRAF = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = (cb: FrameRequestCallback): number => {
  if (document.hidden) {
    return window.setTimeout(() => cb(performance.now()), 16) as unknown as number;
  }
  return nativeRAF(cb);
};

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !prefersReduced) {
    MotionGlobalConfig.skipAnimations = false;
  }
});

createRoot(document.getElementById("root")!).render(<App />);
