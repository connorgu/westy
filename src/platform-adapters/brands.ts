import type { PlatformBrand, PlatformId } from "../types";

export const BRANDS: Record<PlatformId, PlatformBrand> = {
  doordash: { id: "doordash", displayName: "DoorDash", color: "#EB1700", short: "DD" },
  ubereats: { id: "ubereats", displayName: "Uber Eats", color: "#06C167", short: "UE" },
  grubhub: { id: "grubhub", displayName: "Grubhub", color: "#F63440", short: "GH" },
  postmates: { id: "postmates", displayName: "Postmates", color: "#0F0F0F", short: "PM" },
};

export const ALL_PLATFORMS: PlatformId[] = [
  "doordash",
  "ubereats",
  "grubhub",
  "postmates",
];

export const brandOf = (id: PlatformId): PlatformBrand => BRANDS[id];
