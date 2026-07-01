/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PLACES_KEY?: string;
  /** Set when an official partner ordering integration is configured (enables true pre-filled checkout). */
  readonly VITE_PARTNER_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
