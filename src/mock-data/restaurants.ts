import { hash } from "../lib/geo";
import { cachedRestaurant } from "../places/liveCache";
import { nearestCity, restaurantById, restaurantsForCity, totalGeneratedCount } from "./catalog";
import type { LatLng, MenuItem, PlatformId, Restaurant } from "../types";

let _id = 0;
const item = (
  name: string,
  emoji: string,
  price: number,
  description: string,
  tags: string[] = [],
): MenuItem => ({
  id: `item_${_id++}`,
  name,
  emoji,
  basePriceCents: Math.round(price * 100),
  description,
  tags,
});

/** Approx. centers of San Francisco neighborhoods (the pilot city). */
const AREAS: Record<string, LatLng> = {
  Mission: { lat: 37.7599, lng: -122.4148 },
  SoMa: { lat: 37.7785, lng: -122.4056 },
  "Hayes Valley": { lat: 37.7765, lng: -122.4243 },
  "North Beach": { lat: 37.8, lng: -122.4097 },
  Marina: { lat: 37.803, lng: -122.436 },
  Castro: { lat: 37.7609, lng: -122.435 },
  "Nob Hill": { lat: 37.793, lng: -122.4161 },
  Sunset: { lat: 37.76, lng: -122.4869 },
  Richmond: { lat: 37.78, lng: -122.4646 },
  "Financial District": { lat: 37.7946, lng: -122.3999 },
  Haight: { lat: 37.77, lng: -122.4469 },
  Dogpatch: { lat: 37.76, lng: -122.389 },
  Tenderloin: { lat: 37.7837, lng: -122.4145 },
};

/** Deterministic small offset around the neighborhood center (~0.3 mi spread). */
function placeFor(area: string, id: string): LatLng {
  const base = AREAS[area] ?? AREAS["Mission"];
  const h = hash(id);
  const dlat = ((h % 1000) / 1000 - 0.5) * 0.009;
  const dlng = (((h >> 10) % 1000) / 1000 - 0.5) * 0.009;
  return { lat: base.lat + dlat, lng: base.lng + dlng };
}

type RawRestaurant = Omit<Restaurant, "location">;

const RAW: RawRestaurant[] = [
  {
    id: "motek",
    name: "Motek",
    cuisine: "Mediterranean",
    emoji: "🥙",
    rating: 4.7,
    reviews: 2106,
    area: "Hayes Valley",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "sandwiches",
        name: "Sandwiches",
        items: [
          item("Schnitzel Sandwich", "🥪", 13.5, "Crispy chicken schnitzel, tahini, pickles, fresh herbs", ["popular"]),
          item("Falafel Pita", "🧆", 11.0, "House falafel, hummus, Israeli salad", ["vegetarian", "vegan"]),
          item("Sabich Pita", "🍆", 12.0, "Fried eggplant, egg, amba, tahini", ["vegetarian"]),
        ],
      },
      {
        id: "sides",
        name: "Sides & Bread",
        items: [
          item("Fresh Bread", "🍞", 3.0, "Warm laffa flatbread", ["vegetarian"]),
          item("Hummus & Pita", "🥣", 6.5, "Silky hummus, olive oil, warm pita", ["vegetarian", "vegan"]),
          item("Israeli Salad", "🥗", 5.5, "Tomato, cucumber, lemon, mint", ["vegetarian", "vegan", "gluten-free"]),
        ],
      },
    ],
  },
  {
    id: "campus-burrito-co",
    name: "Campus Burrito Co.",
    cuisine: "Mexican",
    emoji: "🌯",
    rating: 4.6,
    reviews: 1840,
    area: "Mission",
    priceTier: 1,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "bowls",
        name: "Burrito Bowls",
        items: [
          item("Chicken Burrito Bowl", "🥗", 11.5, "Grilled chicken, rice, beans, pico, cheese", ["popular"]),
          item("Carne Asada Bowl", "🥩", 12.5, "Steak, rice, beans, salsa verde"),
          item("Veggie Bowl", "🫑", 10.5, "Fajita veg, black beans, guac", ["vegetarian", "vegan"]),
        ],
      },
      {
        id: "burritos",
        name: "Burritos",
        items: [
          item("Chicken Burrito", "🌯", 11.0, "Flour tortilla, chicken, rice, beans"),
          item("Breakfast Burrito", "🍳", 10.0, "Egg, potato, cheese, salsa", ["vegetarian"]),
        ],
      },
      {
        id: "sides",
        name: "Sides",
        items: [
          item("Side of Chips", "🌽", 2.5, "Warm tortilla chips, sea salt", ["vegetarian", "vegan"]),
          item("Chips & Guac", "🥑", 5.5, "Fresh-mashed guacamole", ["vegetarian", "vegan"]),
          item("Horchata", "🥛", 3.5, "Cinnamon rice milk", ["vegetarian"]),
        ],
      },
    ],
  },
  {
    id: "char-and-co",
    name: "Char & Co.",
    cuisine: "Burgers",
    emoji: "🍔",
    rating: 4.7,
    reviews: 2841,
    area: "Hayes Valley",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "burgers",
        name: "Burgers",
        items: [
          item("The Classic", "🍔", 11.5, "Smashed beef, american cheese, house sauce", ["popular"]),
          item("Bacon Stack", "🥓", 14.0, "Double patty, smoked bacon, caramelized onion"),
          item("Shroom Melt", "🍄", 12.5, "Swiss, garlic mushrooms, truffle aioli", ["vegetarian"]),
        ],
      },
      {
        id: "sides",
        name: "Sides & Shakes",
        items: [
          item("Crispy Fries", "🍟", 4.5, "Sea salt, twice fried", ["vegetarian"]),
          item("Vanilla Shake", "🥤", 6.0, "Hand-spun, real vanilla bean", ["vegetarian"]),
        ],
      },
    ],
  },
  {
    id: "sapori",
    name: "Sapori",
    cuisine: "Italian",
    emoji: "🍝",
    rating: 4.6,
    reviews: 1932,
    area: "North Beach",
    priceTier: 3,
    platforms: ["doordash", "ubereats", "grubhub"],
    categories: [
      {
        id: "pasta",
        name: "Pasta",
        items: [
          item("Cacio e Pepe", "🧀", 16.0, "Pecorino, cracked pepper, bucatini", ["popular", "vegetarian"]),
          item("Bolognese", "🍝", 18.5, "Slow-braised beef & pork ragù"),
          item("Pesto Trofie", "🌿", 15.0, "Basil pesto, green beans, potato", ["vegetarian"]),
        ],
      },
      {
        id: "starters",
        name: "Starters",
        items: [item("Garlic Focaccia", "🍞", 7.0, "Rosemary, flaky salt", ["vegetarian"])],
      },
    ],
  },
  {
    id: "sakura",
    name: "Sakura",
    cuisine: "Sushi",
    emoji: "🍣",
    rating: 4.8,
    reviews: 3410,
    area: "Financial District",
    priceTier: 3,
    platforms: ["ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "rolls",
        name: "Rolls",
        items: [
          item("Spicy Tuna Roll", "🍣", 9.5, "Tuna, sriracha mayo, scallion", ["spicy", "popular"]),
          item("Dragon Roll", "🐉", 14.0, "Eel, avocado, tobiko"),
          item("Avocado Roll", "🥑", 7.0, "Simple, fresh, clean", ["vegetarian", "vegan"]),
        ],
      },
      {
        id: "small",
        name: "Small Plates",
        items: [
          item("Edamame", "🫛", 5.0, "Steamed, sea salt", ["vegetarian", "vegan"]),
          item("Miso Soup", "🍲", 4.0, "Tofu, wakame, scallion", ["vegetarian"]),
        ],
      },
    ],
  },
  {
    id: "el-toro",
    name: "El Toro",
    cuisine: "Mexican",
    emoji: "🌮",
    rating: 4.5,
    reviews: 2210,
    area: "Mission",
    priceTier: 1,
    platforms: ["doordash", "ubereats", "postmates"],
    categories: [
      {
        id: "tacos",
        name: "Tacos",
        items: [
          item("Al Pastor (3)", "🌮", 11.0, "Marinated pork, pineapple, onion", ["popular"]),
          item("Carne Asada (3)", "🥩", 12.5, "Grilled steak, cilantro, lime"),
          item("Veggie (3)", "🫑", 10.0, "Roasted peppers, black beans", ["vegetarian", "vegan"]),
        ],
      },
      {
        id: "extras",
        name: "Extras",
        items: [
          item("Chips & Guac", "🥑", 6.5, "Fresh daily", ["vegetarian", "vegan"]),
          item("Horchata", "🥛", 4.0, "Cinnamon rice milk", ["vegetarian"]),
        ],
      },
    ],
  },
  {
    id: "green-bowl",
    name: "Green Bowl",
    cuisine: "Salads",
    emoji: "🥗",
    rating: 4.4,
    reviews: 1188,
    area: "Financial District",
    priceTier: 2,
    platforms: ["doordash", "grubhub"],
    categories: [
      {
        id: "bowls",
        name: "Bowls",
        items: [
          item("Harvest Bowl", "🥗", 13.5, "Kale, quinoa, sweet potato, almonds", ["vegetarian", "popular"]),
          item("Chicken Caesar", "🥬", 12.5, "Romaine, grilled chicken, parmesan"),
          item("Poke-ish", "🐟", 14.5, "Ahi, edamame, cucumber, sesame"),
        ],
      },
    ],
  },
  {
    id: "wok-this-way",
    name: "Wok This Way",
    cuisine: "Chinese",
    emoji: "🥡",
    rating: 4.3,
    reviews: 1760,
    area: "Richmond",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "mains",
        name: "Mains",
        items: [
          item("Kung Pao Chicken", "🌶️", 13.0, "Peanuts, dried chili, scallion", ["spicy", "popular"]),
          item("Beef & Broccoli", "🥦", 14.0, "Wok-tossed, ginger garlic"),
          item("Mapo Tofu", "🍲", 11.5, "Silken tofu, chili bean", ["spicy", "vegetarian"]),
        ],
      },
      {
        id: "dim",
        name: "Dumplings",
        items: [item("Pork Dumplings (6)", "🥟", 8.5, "Pan-fried, black vinegar")],
      },
    ],
  },
  {
    id: "curry-leaf",
    name: "Curry Leaf",
    cuisine: "Indian",
    emoji: "🍛",
    rating: 4.7,
    reviews: 2540,
    area: "SoMa",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "curries",
        name: "Curries",
        items: [
          item("Butter Chicken", "🍛", 15.0, "Tomato, cream, fenugreek", ["popular"]),
          item("Paneer Tikka Masala", "🧀", 14.0, "Grilled paneer, spiced gravy", ["vegetarian"]),
          item("Lamb Vindaloo", "🌶️", 17.0, "Fiery Goan classic", ["spicy"]),
          item("Chana Masala", "🫘", 12.0, "Chickpeas, tomato, ginger", ["vegetarian", "vegan"]),
        ],
      },
      {
        id: "bread",
        name: "Breads & Rice",
        items: [
          item("Garlic Naan", "🫓", 3.5, "Tandoor-baked", ["vegetarian"]),
          item("Basmati Rice", "🍚", 3.0, "Fragrant, fluffy", ["vegetarian", "vegan", "gluten-free"]),
        ],
      },
    ],
  },
  {
    id: "napoli",
    name: "Napoli",
    cuisine: "Pizza",
    emoji: "🍕",
    rating: 4.6,
    reviews: 3015,
    area: "Nob Hill",
    priceTier: 2,
    platforms: ["doordash", "grubhub", "postmates"],
    categories: [
      {
        id: "pizza",
        name: "Pizza",
        items: [
          item("Margherita", "🍕", 14.0, "San Marzano, fior di latte, basil", ["vegetarian", "popular"]),
          item("Diavola", "🌶️", 17.0, "Spicy soppressata, chili honey", ["spicy"]),
          item("Funghi", "🍄", 16.0, "Wild mushrooms, taleggio, thyme", ["vegetarian"]),
        ],
      },
    ],
  },
  {
    id: "bun-bao",
    name: "Bun Bao",
    cuisine: "Vietnamese",
    emoji: "🍜",
    rating: 4.5,
    reviews: 1402,
    area: "Tenderloin",
    priceTier: 1,
    platforms: ["ubereats", "postmates"],
    categories: [
      {
        id: "pho",
        name: "Pho & Noodles",
        items: [
          item("Beef Pho", "🍜", 13.5, "24-hr bone broth, brisket, herbs", ["popular"]),
          item("Lemongrass Tofu Vermicelli", "🌿", 12.0, "Crispy tofu, nuoc cham", ["vegetarian"]),
        ],
      },
      {
        id: "rolls",
        name: "Rolls",
        items: [item("Summer Rolls (2)", "🥬", 6.5, "Shrimp, mint, peanut sauce", ["gluten-free"])],
      },
    ],
  },
  {
    id: "morning-glory",
    name: "Morning Glory",
    cuisine: "Breakfast",
    emoji: "🥞",
    rating: 4.4,
    reviews: 980,
    area: "Marina",
    priceTier: 2,
    platforms: ["doordash", "ubereats"],
    categories: [
      {
        id: "plates",
        name: "Plates",
        items: [
          item("Buttermilk Pancakes", "🥞", 11.0, "Maple, whipped butter", ["vegetarian", "popular"]),
          item("Avocado Toast", "🥑", 10.5, "Sourdough, chili, poached egg", ["vegetarian"]),
          item("Breakfast Burrito", "🌯", 12.0, "Egg, chorizo, potato, cheddar"),
        ],
      },
    ],
  },
  {
    id: "sweet-tooth",
    name: "Sweet Tooth",
    cuisine: "Desserts",
    emoji: "🍰",
    rating: 4.8,
    reviews: 2199,
    area: "Hayes Valley",
    priceTier: 2,
    platforms: ["doordash", "grubhub", "postmates"],
    categories: [
      {
        id: "treats",
        name: "Treats",
        items: [
          item("Brown Butter Cookie (4)", "🍪", 8.0, "Brown butter, sea salt", ["vegetarian", "popular"]),
          item("Molten Lava Cake", "🍫", 9.5, "Dark chocolate, gooey center", ["vegetarian"]),
          item("Cheesecake Slice", "🍰", 8.5, "New York style, berry compote", ["vegetarian"]),
        ],
      },
    ],
  },
  {
    id: "athens",
    name: "Athens",
    cuisine: "Greek",
    emoji: "🥙",
    rating: 4.5,
    reviews: 1340,
    area: "Castro",
    priceTier: 2,
    platforms: ["ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "plates",
        name: "Plates & Pitas",
        items: [
          item("Chicken Gyro", "🥙", 12.0, "Tzatziki, tomato, onion, pita", ["popular"]),
          item("Falafel Plate", "🧆", 13.0, "Hummus, salad, warm pita", ["vegetarian", "vegan"]),
          item("Lamb Souvlaki", "🍢", 16.0, "Skewers, lemon potatoes", ["gluten-free"]),
        ],
      },
    ],
  },
  {
    id: "smoke-stack",
    name: "Smoke Stack",
    cuisine: "BBQ",
    emoji: "🍖",
    rating: 4.6,
    reviews: 2620,
    area: "Dogpatch",
    priceTier: 3,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "plates",
        name: "Plates",
        items: [
          item("Brisket Plate", "🍖", 19.0, "12-hr smoked, two sides", ["popular"]),
          item("Pulled Pork Sandwich", "🥪", 13.5, "Slaw, pickles, brioche"),
          item("Smoked Wings (8)", "🍗", 14.0, "Dry rub, ranch", ["spicy", "gluten-free"]),
        ],
      },
      {
        id: "sides",
        name: "Sides",
        items: [
          item("Mac & Cheese", "🧀", 5.5, "Three cheese, crispy top", ["vegetarian"]),
          item("Cornbread", "🌽", 4.0, "Honey butter", ["vegetarian"]),
        ],
      },
    ],
  },
  // ---- expanded catalog ----
  {
    id: "seoul-food",
    name: "Seoul Food",
    cuisine: "Korean",
    emoji: "🍲",
    rating: 4.7,
    reviews: 1880,
    area: "SoMa",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "postmates"],
    categories: [
      {
        id: "bowls",
        name: "Bowls",
        items: [
          item("Bibimbap", "🍲", 14.0, "Veg, egg, gochujang, rice", ["vegetarian", "popular"]),
          item("Bulgogi Bowl", "🥩", 15.5, "Marinated beef, scallion"),
          item("Spicy Pork Bowl", "🌶️", 14.5, "Gochujang pork, kimchi", ["spicy"]),
        ],
      },
      { id: "sides", name: "Sides", items: [item("Kimchi Dumplings (6)", "🥟", 8.0, "Pan-fried, spicy", ["spicy"])] },
    ],
  },
  {
    id: "the-cluck",
    name: "The Cluck",
    cuisine: "Fried Chicken",
    emoji: "🍗",
    rating: 4.6,
    reviews: 2410,
    area: "Mission",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "chicken",
        name: "Chicken",
        items: [
          item("Crispy Sandwich", "🍔", 12.5, "Pickles, spicy mayo, brioche", ["popular"]),
          item("Nashville Hot (4pc)", "🌶️", 14.0, "Cayenne-dipped, slaw", ["spicy"]),
          item("Tenders (5)", "🍗", 11.0, "Buttermilk-brined"),
        ],
      },
      { id: "sides", name: "Sides", items: [item("Waffle Fries", "🍟", 4.5, "Crispy, salted", ["vegetarian"])] },
    ],
  },
  {
    id: "pokeworks",
    name: "Poke Lab",
    cuisine: "Poke",
    emoji: "🐟",
    rating: 4.4,
    reviews: 1120,
    area: "Financial District",
    priceTier: 2,
    platforms: ["ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "bowls",
        name: "Poke Bowls",
        items: [
          item("Ahi Classic", "🐟", 14.5, "Tuna, soy, sesame, rice", ["popular", "gluten-free"]),
          item("Salmon Avocado", "🥑", 15.0, "Salmon, avocado, ponzu", ["gluten-free"]),
          item("Tofu Veggie", "🌿", 12.5, "Tofu, edamame, ginger", ["vegetarian", "vegan"]),
        ],
      },
    ],
  },
  {
    id: "trattoria-verde",
    name: "Trattoria Verde",
    cuisine: "Italian",
    emoji: "🍝",
    rating: 4.5,
    reviews: 1640,
    area: "Marina",
    priceTier: 3,
    platforms: ["doordash", "grubhub", "postmates"],
    categories: [
      {
        id: "pasta",
        name: "Pasta",
        items: [
          item("Lasagna", "🍝", 17.0, "Beef ragù, béchamel", ["popular"]),
          item("Mushroom Risotto", "🍄", 16.0, "Arborio, porcini, parmesan", ["vegetarian", "gluten-free"]),
          item("Spaghetti Pomodoro", "🍅", 13.5, "San Marzano, basil", ["vegetarian", "vegan"]),
        ],
      },
    ],
  },
  {
    id: "taco-tuesday",
    name: "La Taquería Norte",
    cuisine: "Mexican",
    emoji: "🌯",
    rating: 4.6,
    reviews: 3320,
    area: "Mission",
    priceTier: 1,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "burritos",
        name: "Burritos",
        items: [
          item("Carnitas Burrito", "🌯", 12.0, "Slow pork, rice, beans, salsa", ["popular"]),
          item("Veggie Burrito", "🥑", 11.0, "Grilled veg, guac", ["vegetarian", "vegan"]),
          item("Super Quesadilla", "🧀", 13.0, "Cheese, chicken, pico"),
        ],
      },
    ],
  },
  {
    id: "ramen-ya",
    name: "Ramen-ya",
    cuisine: "Ramen",
    emoji: "🍜",
    rating: 4.7,
    reviews: 2760,
    area: "Sunset",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "postmates"],
    categories: [
      {
        id: "ramen",
        name: "Ramen",
        items: [
          item("Tonkotsu", "🍜", 15.0, "Pork broth, chashu, egg", ["popular"]),
          item("Spicy Miso", "🌶️", 15.5, "Miso, chili oil, corn", ["spicy"]),
          item("Veggie Shoyu", "🌿", 13.5, "Soy broth, mushrooms, tofu", ["vegetarian"]),
        ],
      },
    ],
  },
  {
    id: "the-greenhouse",
    name: "The Greenhouse",
    cuisine: "Vegan",
    emoji: "🌱",
    rating: 4.5,
    reviews: 940,
    area: "Haight",
    priceTier: 2,
    platforms: ["doordash", "grubhub"],
    categories: [
      {
        id: "mains",
        name: "Mains",
        items: [
          item("Impossible Burger", "🍔", 14.0, "Plant patty, vegan cheddar", ["vegan", "popular"]),
          item("Buddha Bowl", "🥗", 13.0, "Grains, roasted veg, tahini", ["vegan", "gluten-free"]),
          item("Jackfruit Tacos (3)", "🌮", 12.5, "Pulled jackfruit, slaw", ["vegan"]),
        ],
      },
    ],
  },
  {
    id: "dim-sum-house",
    name: "Golden Dim Sum",
    cuisine: "Dim Sum",
    emoji: "🥟",
    rating: 4.6,
    reviews: 2080,
    area: "North Beach",
    priceTier: 2,
    platforms: ["ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "dim",
        name: "Dim Sum",
        items: [
          item("Shrimp Har Gow (4)", "🥟", 7.5, "Translucent shrimp dumplings", ["popular", "gluten-free"]),
          item("Pork Siu Mai (4)", "🥟", 7.0, "Open-faced pork dumplings"),
          item("BBQ Pork Buns (3)", "🍞", 6.5, "Fluffy char siu bao"),
          item("Veg Spring Rolls (4)", "🥬", 6.0, "Crispy, sweet chili", ["vegetarian", "vegan"]),
        ],
      },
    ],
  },
  {
    id: "med-grill",
    name: "Cedar & Olive",
    cuisine: "Mediterranean",
    emoji: "🫒",
    rating: 4.5,
    reviews: 1290,
    area: "Hayes Valley",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "grubhub"],
    categories: [
      {
        id: "plates",
        name: "Plates",
        items: [
          item("Shawarma Plate", "🍖", 15.0, "Chicken, rice, garlic sauce", ["popular", "gluten-free"]),
          item("Mezze Box", "🫓", 13.0, "Hummus, falafel, tabbouleh", ["vegetarian", "vegan"]),
          item("Beef Kofta", "🍢", 16.0, "Spiced beef skewers"),
        ],
      },
    ],
  },
  {
    id: "burger-bros",
    name: "Burger Bros",
    cuisine: "Burgers",
    emoji: "🍔",
    rating: 4.3,
    reviews: 1510,
    area: "SoMa",
    priceTier: 1,
    platforms: ["doordash", "ubereats", "postmates"],
    categories: [
      {
        id: "burgers",
        name: "Burgers",
        items: [
          item("Bro Classic", "🍔", 9.5, "Single patty, special sauce", ["popular"]),
          item("Double Trouble", "🍔", 12.5, "Two patties, double cheese"),
          item("Veggie Bro", "🥬", 10.0, "Black bean patty, avocado", ["vegetarian"]),
        ],
      },
      { id: "sides", name: "Sides", items: [item("Cheese Fries", "🍟", 5.5, "Loaded, scallion", ["vegetarian"])] },
    ],
  },
  {
    id: "thai-basil",
    name: "Thai Basil",
    cuisine: "Thai",
    emoji: "🍤",
    rating: 4.6,
    reviews: 1990,
    area: "Castro",
    priceTier: 2,
    platforms: ["doordash", "ubereats", "grubhub", "postmates"],
    categories: [
      {
        id: "mains",
        name: "Mains",
        items: [
          item("Pad Thai", "🍤", 13.5, "Rice noodles, peanut, tamarind", ["popular"]),
          item("Green Curry", "🍛", 14.0, "Coconut, bamboo, basil", ["spicy", "gluten-free"]),
          item("Drunken Noodles", "🌶️", 14.0, "Wide noodles, chili, basil", ["spicy"]),
          item("Mango Sticky Rice", "🥭", 7.5, "Coconut, fresh mango", ["vegetarian", "vegan", "gluten-free"]),
        ],
      },
    ],
  },
];

/** Hand-authored, image-rich San Francisco demo set (always shown first there). */
export const CURATED: Restaurant[] = RAW.map((r) => ({
  ...r,
  location: placeFor(r.area, r.id),
}));

/** Total catalog size (curated + ~10,000 generated), computed without building. */
export const catalogCount = (): number => CURATED.length + totalGeneratedCount();

const curatedById = new Map(CURATED.map((r) => [r.id, r]));

/** Find any restaurant by id — curated, lazily-built generated, or live (cached). */
export const findRestaurant = (id: string): Restaurant | undefined =>
  curatedById.get(id) ?? restaurantById(id) ?? cachedRestaurant(id);

/**
 * Restaurants relevant to a delivery location: the curated set + the nearest
 * city's generated set (built lazily). Callers filter by distance (<40 mi).
 */
export const localRestaurants = (loc: LatLng): Restaurant[] => [
  ...CURATED,
  ...restaurantsForCity(nearestCity(loc).name),
];

export const localMenuItems = (
  loc: LatLng,
): { item: MenuItem; restaurant: Restaurant }[] =>
  localRestaurants(loc).flatMap((r) =>
    r.categories.flatMap((c) => c.items.map((item) => ({ item, restaurant: r }))),
  );

/** Curated-only menu items (used by the adapter's contract-level search). */
export const curatedMenuItems = (): { item: MenuItem; restaurant: Restaurant }[] =>
  CURATED.flatMap((r) =>
    r.categories.flatMap((c) => c.items.map((item) => ({ item, restaurant: r }))),
  );

export const platformsForRestaurant = (id: string): PlatformId[] =>
  findRestaurant(id)?.platforms ?? [];
