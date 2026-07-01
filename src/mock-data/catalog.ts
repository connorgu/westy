import { hash, rand01 } from "../lib/geo";
import type { LatLng, MenuCategory, PlatformId, Restaurant } from "../types";

/**
 * Procedurally generates a large, realistic, multi-city catalog WITHOUT scraping
 * any delivery platform. Everything here is synthetic and deterministic (seeded
 * by id), so the app "feels national" while touching zero third-party data.
 *
 * In production this is the offline fallback behind PlacesProvider; real
 * restaurant discovery would come from a LICENSED places API at request time.
 */

interface City {
  name: string;
  lat: number;
  lng: number;
  cost: number; // cost-of-living multiplier on prices
}

export const CITIES: City[] = [
  { name: "New York", lat: 40.7128, lng: -74.006, cost: 1.3 },
  { name: "Los Angeles", lat: 34.0522, lng: -118.2437, cost: 1.2 },
  { name: "Chicago", lat: 41.8781, lng: -87.6298, cost: 1.05 },
  { name: "Houston", lat: 29.7604, lng: -95.3698, cost: 0.95 },
  { name: "Phoenix", lat: 33.4484, lng: -112.074, cost: 0.95 },
  { name: "Philadelphia", lat: 39.9526, lng: -75.1652, cost: 1.05 },
  { name: "San Antonio", lat: 29.4241, lng: -98.4936, cost: 0.9 },
  { name: "San Diego", lat: 32.7157, lng: -117.1611, cost: 1.15 },
  { name: "Dallas", lat: 32.7767, lng: -96.797, cost: 0.98 },
  { name: "Austin", lat: 30.2672, lng: -97.7431, cost: 1.05 },
  { name: "San Jose", lat: 37.3382, lng: -121.8863, cost: 1.25 },
  { name: "Seattle", lat: 47.6062, lng: -122.3321, cost: 1.2 },
  { name: "Denver", lat: 39.7392, lng: -104.9903, cost: 1.05 },
  { name: "Boston", lat: 42.3601, lng: -71.0589, cost: 1.25 },
  { name: "Portland", lat: 45.5152, lng: -122.6784, cost: 1.1 },
  { name: "Las Vegas", lat: 36.1699, lng: -115.1398, cost: 1.0 },
  { name: "Miami", lat: 25.7617, lng: -80.1918, cost: 1.15 },
  { name: "Atlanta", lat: 33.749, lng: -84.388, cost: 1.0 },
  { name: "Washington", lat: 38.9072, lng: -77.0369, cost: 1.2 },
  { name: "Nashville", lat: 36.1627, lng: -86.7816, cost: 0.98 },
  { name: "Minneapolis", lat: 44.9778, lng: -93.265, cost: 1.0 },
  { name: "New Orleans", lat: 29.9511, lng: -90.0715, cost: 0.95 },
  { name: "Detroit", lat: 42.3314, lng: -83.0458, cost: 0.9 },
  { name: "San Francisco", lat: 37.7749, lng: -122.4194, cost: 1.3 },
  { name: "Brooklyn", lat: 40.6782, lng: -73.9442, cost: 1.25 },
];

const AREAS = [
  "Downtown", "Midtown", "Uptown", "Eastside", "Westside", "Old Town",
  "The Heights", "Riverside", "North End", "South Side", "Arts District", "Lakeview",
];

const NAME_PREFIX = [
  "Golden", "Urban", "Mama's", "Royal", "Corner", "Sunrise", "Blue", "The Daily",
  "Little", "Greenleaf", "Iron", "Copper", "Crave", "Hometown", "Federal", "Hudson",
];

interface CuisineDef {
  cuisine: string;
  emoji: string;
  suffix: string;
  cats: { name: string; items: [string, string, number, string[]][] }[]; // [name, emoji, tier2price, tags]
}

export const CUISINES: CuisineDef[] = [
  {
    cuisine: "Burgers", emoji: "🍔", suffix: "Burger Co.",
    cats: [
      { name: "Burgers", items: [["Classic Smash", "🍔", 11.5, ["popular"]], ["Bacon Double", "🥓", 14, []], ["Veggie Burger", "🥬", 12, ["vegetarian"]]] },
      { name: "Sides", items: [["Fries", "🍟", 4.5, ["vegetarian"]], ["Milkshake", "🥤", 6, ["vegetarian"]]] },
    ],
  },
  {
    cuisine: "Pizza", emoji: "🍕", suffix: "Pizzeria",
    cats: [
      { name: "Pizzas", items: [["Margherita", "🍕", 14, ["vegetarian", "popular"]], ["Pepperoni", "🍕", 16, []], ["Veggie Supreme", "🫑", 17, ["vegetarian"]]] },
      { name: "Starters", items: [["Garlic Knots", "🥖", 6, ["vegetarian"]]] },
    ],
  },
  {
    cuisine: "Sushi", emoji: "🍣", suffix: "Sushi Bar",
    cats: [
      { name: "Rolls", items: [["Spicy Tuna Roll", "🍣", 9.5, ["spicy", "popular"]], ["California Roll", "🦀", 8, []], ["Avocado Roll", "🥑", 7, ["vegetarian", "vegan"]]] },
      { name: "Small Plates", items: [["Edamame", "🫛", 5, ["vegetarian", "vegan"]], ["Miso Soup", "🍲", 4, ["vegetarian"]]] },
    ],
  },
  {
    cuisine: "Mexican", emoji: "🌮", suffix: "Taquería",
    cats: [
      { name: "Tacos & Burritos", items: [["Al Pastor Tacos (3)", "🌮", 11, ["popular"]], ["Carne Asada Burrito", "🌯", 12, []], ["Veggie Burrito", "🥑", 10.5, ["vegetarian", "vegan"]]] },
      { name: "Sides", items: [["Chips & Guac", "🥑", 6.5, ["vegetarian", "vegan"]]] },
    ],
  },
  {
    cuisine: "Indian", emoji: "🍛", suffix: "Curry House",
    cats: [
      { name: "Curries", items: [["Butter Chicken", "🍛", 15, ["popular"]], ["Paneer Tikka Masala", "🧀", 14, ["vegetarian"]], ["Chana Masala", "🫘", 12, ["vegetarian", "vegan"]]] },
      { name: "Breads", items: [["Garlic Naan", "🫓", 3.5, ["vegetarian"]]] },
    ],
  },
  {
    cuisine: "Chinese", emoji: "🥡", suffix: "Wok",
    cats: [
      { name: "Mains", items: [["Kung Pao Chicken", "🌶️", 13, ["spicy", "popular"]], ["Beef & Broccoli", "🥦", 14, []], ["Mapo Tofu", "🍲", 11.5, ["spicy", "vegetarian"]]] },
      { name: "Dumplings", items: [["Pork Dumplings (6)", "🥟", 8.5, []]] },
    ],
  },
  {
    cuisine: "Thai", emoji: "🍤", suffix: "Thai Kitchen",
    cats: [
      { name: "Mains", items: [["Pad Thai", "🍤", 13.5, ["popular"]], ["Green Curry", "🍛", 14, ["spicy"]], ["Drunken Noodles", "🌶️", 14, ["spicy"]]] },
      { name: "Dessert", items: [["Mango Sticky Rice", "🥭", 7.5, ["vegetarian", "vegan"]]] },
    ],
  },
  {
    cuisine: "Korean", emoji: "🍲", suffix: "Korean BBQ",
    cats: [
      { name: "Bowls", items: [["Bibimbap", "🍲", 14, ["vegetarian", "popular"]], ["Bulgogi Bowl", "🥩", 15.5, []], ["Spicy Pork Bowl", "🌶️", 14.5, ["spicy"]]] },
      { name: "Sides", items: [["Kimchi Dumplings (6)", "🥟", 8, ["spicy"]]] },
    ],
  },
  {
    cuisine: "BBQ", emoji: "🍖", suffix: "Smokehouse",
    cats: [
      { name: "Plates", items: [["Brisket Plate", "🍖", 19, ["popular"]], ["Pulled Pork Sandwich", "🥪", 13.5, []], ["Smoked Wings (8)", "🍗", 14, ["spicy"]]] },
      { name: "Sides", items: [["Mac & Cheese", "🧀", 5.5, ["vegetarian"]]] },
    ],
  },
  {
    cuisine: "Mediterranean", emoji: "🫒", suffix: "Grill",
    cats: [
      { name: "Plates", items: [["Chicken Shawarma", "🍖", 15, ["popular"]], ["Falafel Plate", "🧆", 13, ["vegetarian", "vegan"]], ["Beef Kofta", "🍢", 16, []]] },
      { name: "Sides", items: [["Hummus & Pita", "🫓", 6, ["vegetarian", "vegan"]]] },
    ],
  },
  {
    cuisine: "Ramen", emoji: "🍜", suffix: "Noodle Bar",
    cats: [
      { name: "Ramen", items: [["Tonkotsu", "🍜", 15, ["popular"]], ["Spicy Miso", "🌶️", 15.5, ["spicy"]], ["Veggie Shoyu", "🌿", 13.5, ["vegetarian"]]] },
      { name: "Sides", items: [["Gyoza (5)", "🥟", 7, []]] },
    ],
  },
  {
    cuisine: "Salads", emoji: "🥗", suffix: "Greens",
    cats: [
      { name: "Bowls", items: [["Harvest Bowl", "🥗", 13.5, ["vegetarian", "popular"]], ["Chicken Caesar", "🥬", 12.5, []], ["Poke Bowl", "🐟", 14.5, ["gluten-free"]]] },
    ],
  },
  {
    cuisine: "Breakfast", emoji: "🥞", suffix: "Café",
    cats: [
      { name: "Plates", items: [["Buttermilk Pancakes", "🥞", 11, ["vegetarian", "popular"]], ["Avocado Toast", "🥑", 10.5, ["vegetarian"]], ["Breakfast Burrito", "🌯", 12, []]] },
    ],
  },
  {
    cuisine: "Desserts", emoji: "🍰", suffix: "Sweets",
    cats: [
      { name: "Treats", items: [["Cookie Box (4)", "🍪", 8, ["vegetarian", "popular"]], ["Lava Cake", "🍫", 9.5, ["vegetarian"]], ["Cheesecake Slice", "🍰", 8.5, ["vegetarian"]]] },
    ],
  },
];

const ALL_PLATFORMS: PlatformId[] = ["doordash", "ubereats", "grubhub", "postmates"];
const pick = <T>(arr: T[], seed: string): T => arr[Math.floor(rand01(seed) * arr.length) % arr.length];
const tierFactor = (t: number) => (t === 1 ? 0.82 : t === 3 ? 1.35 : 1);

let _gid = 0;

/** Build a synthetic, cuisine-appropriate menu (prices scaled by tier × city cost). */
export function buildMenuFor(def: CuisineDef, priceTier: number, cityCost: number, idBase: string): MenuCategory[] {
  return def.cats.map((cat, ci) => ({
    id: `${idBase}_c${ci}`,
    name: cat.name,
    items: cat.items.map(([iname, emoji, base, tags], ii) => {
      const jitter = 0.9 + rand01(`${idBase}:price:${ci}:${ii}`) * 0.2;
      const cents = Math.round(base * 100 * tierFactor(priceTier) * cityCost * jitter);
      return { id: `${idBase}_i${_gid++}`, name: iname, emoji, basePriceCents: cents, description: `${def.cuisine} · house favorite`, tags };
    }),
  }));
}

/** Map a Google Places type/cuisine string to one of our cuisine templates. */
export function cuisineDefFromHint(hint: string): CuisineDef {
  const h = hint.toLowerCase();
  const match = CUISINES.find((c) => h.includes(c.cuisine.toLowerCase()));
  if (match) return match;
  const byKeyword: Record<string, string> = {
    pizza: "Pizza", sushi: "Sushi", japanese: "Sushi", mexican: "Mexican", taco: "Mexican",
    indian: "Indian", chinese: "Chinese", thai: "Thai", korean: "Korean", bbq: "BBQ",
    barbecue: "BBQ", mediterranean: "Mediterranean", greek: "Mediterranean", ramen: "Ramen",
    noodle: "Ramen", salad: "Salads", healthy: "Salads", breakfast: "Breakfast", cafe: "Breakfast",
    bakery: "Desserts", dessert: "Desserts", burger: "Burgers", american: "Burgers",
  };
  const key = Object.keys(byKeyword).find((k) => h.includes(k));
  const name = key ? byKeyword[key] : "Burgers";
  return CUISINES.find((c) => c.cuisine === name) ?? CUISINES[0];
}

function buildRestaurant(city: City, n: number): Restaurant {
  const id = `gen_${slug(city.name)}_${n}`;
  const def = pick(CUISINES, `${id}:cuisine`);
  const usePrefix = rand01(`${id}:hasPrefix`) > 0.45;
  const name = usePrefix
    ? `${pick(NAME_PREFIX, `${id}:prefix`)} ${def.suffix}`
    : `${city.name.split(" ")[0]} ${def.suffix}`;
  const priceTier = (pick([1, 1, 2, 2, 2, 3], `${id}:tier`) as 1 | 2 | 3);
  const rating = Math.min(5, Math.round((3.8 + rand01(`${id}:rate`) * 1.1) * 10) / 10);
  const reviews = 120 + Math.floor(rand01(`${id}:rev`) * 4200);

  // 1–4 platforms, at least one.
  let platforms = ALL_PLATFORMS.filter((p) => rand01(`${id}:plat:${p}`) > 0.4);
  if (platforms.length === 0) platforms = [pick(ALL_PLATFORMS, `${id}:onlyplat`)];

  // Location: jitter within ~4 mi of city center.
  const location: LatLng = {
    lat: city.lat + (rand01(`${id}:lat`) - 0.5) * 0.11,
    lng: city.lng + (rand01(`${id}:lng`) - 0.5) * 0.13,
  };

  const categories: MenuCategory[] = buildMenuFor(def, priceTier, city.cost, id);

  return {
    id,
    name,
    cuisine: def.cuisine,
    emoji: def.emoji,
    rating,
    reviews,
    area: `${pick(AREAS, `${id}:area`)}, ${city.name}`,
    location,
    priceTier,
    platforms,
    categories,
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Restaurants generated per city (deterministic count, ~390–409). */
const PER_CITY = 390;
export const cityCountFor = (city: City): number => PER_CITY + (hash(city.name) % 20);

/** Total catalog size WITHOUT building any restaurant (for display). */
export function totalGeneratedCount(): number {
  return CITIES.reduce((s, c) => s + cityCountFor(c), 0);
}

/** Lazily build + memoize one city's restaurants. Keeps startup fast at 10k. */
const _cityCache = new Map<string, Restaurant[]>();
export function restaurantsForCity(cityName: string): Restaurant[] {
  const cached = _cityCache.get(cityName);
  if (cached) return cached;
  const city = CITIES.find((c) => c.name === cityName);
  if (!city) return [];
  const count = cityCountFor(city);
  const list: Restaurant[] = [];
  for (let n = 0; n < count; n++) list.push(buildRestaurant(city, n));
  _cityCache.set(cityName, list);
  return list;
}

/** Resolve a generated restaurant by id (builds only that restaurant's city). */
export function restaurantById(id: string): Restaurant | undefined {
  const m = id.match(/^gen_(.+)_(\d+)$/);
  if (!m) return undefined;
  const citySlug = m[1];
  const city = CITIES.find((c) => slug(c.name) === citySlug);
  if (!city) return undefined;
  return restaurantsForCity(city.name).find((r) => r.id === id);
}

/** Eager full catalog (used only by offline tooling, never at app boot). */
export function generateCatalog(): Restaurant[] {
  return CITIES.flatMap((c) => restaurantsForCity(c.name));
}

export const nearestCity = (loc: LatLng): City =>
  CITIES.reduce((best, c) => {
    const d = (c.lat - loc.lat) ** 2 + (c.lng - loc.lng) ** 2;
    const bd = (best.lat - loc.lat) ** 2 + (best.lng - loc.lng) ** 2;
    return d < bd ? c : best;
  }, CITIES[0]);
