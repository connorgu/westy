import type { PlatformId } from "../types";
import { ALL_PLATFORMS } from "./brands";
import { MockAdapter } from "./mockAdapter";
import type { PlatformAdapter } from "./types";

/**
 * Builds the four mock adapters, wiring their connection state to external
 * getters/setters (the store) so there is a single source of truth.
 */
export function createRegistry(
  getConnected: (id: PlatformId) => boolean,
  setConnected: (id: PlatformId, v: boolean) => void,
): Record<PlatformId, PlatformAdapter> {
  const make = (id: PlatformId) =>
    new MockAdapter(
      id,
      () => getConnected(id),
      (v) => setConnected(id, v),
    );

  return {
    doordash: make("doordash"),
    ubereats: make("ubereats"),
    grubhub: make("grubhub"),
    postmates: make("postmates"),
  };
}

export function connectedAdapters(
  registry: Record<PlatformId, PlatformAdapter>,
): PlatformAdapter[] {
  return ALL_PLATFORMS.map((id) => registry[id]).filter((a) => a.isConnected());
}
