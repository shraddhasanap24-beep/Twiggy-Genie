export const FOOD_IMAGES = {
  heroPoster: "/images/hero-poster.jpg",
  burger: "/images/dish-burger.jpg",
  pizza: "/images/dish-pizza.jpg",
  momos: "/images/dish-momos.jpg",
  rolls: "/images/dish-rolls.jpg",
  biryani: "/images/dish-biryani.jpg",
  southIndian: "/images/cuisine-south-indian.jpg",
  northIndian: "/images/cuisine-north-indian.jpg",
  seafood: "/images/cuisine-seafood.jpg",
  healthy: "/images/cuisine-healthy.jpg",
  desserts: "/images/cuisine-desserts.jpg",
  chinese: "/images/cuisine-chinese.jpg",
  // Semantic aliases pointing to genuine matching local studio assets
  chaat: "/images/hero-poster.jpg",
  paneerTikka: "/images/cuisine-north-indian.jpg",
} as const;

export const ALLERGEN_CHOICES = [
  { id: "peanuts", label: "Peanuts" },
  { id: "tree_nuts", label: "Tree nuts" },
  { id: "dairy", label: "Milk / dairy" },
  { id: "soy", label: "Soy" },
  { id: "gluten", label: "Gluten / wheat" },
  { id: "egg", label: "Eggs" },
  { id: "sesame", label: "Sesame" },
  { id: "shellfish", label: "Shellfish" },
  { id: "fish", label: "Fish" },
  { id: "mustard", label: "Mustard" },
] as const;

export const CITY_CHOICES = [
  "Bengaluru",
  "Chennai",
  "Delhi",
  "Hyderabad",
  "Mumbai",
  "Pune",
] as const;

export const CUISINE_CHOICES = [
  "Biryani",
  "Chinese",
  "Desserts",
  "Healthy",
  "North Indian",
  "Seafood",
  "South Indian",
  "Street Food",
] as const;

const CUISINE_IMAGE_POOLS: Record<string, string[]> = {
  "south indian": [FOOD_IMAGES.southIndian],
  "north indian": [FOOD_IMAGES.northIndian, FOOD_IMAGES.rolls],
  seafood: [FOOD_IMAGES.seafood],
  healthy: [FOOD_IMAGES.healthy],
  desserts: [FOOD_IMAGES.desserts],
  chinese: [FOOD_IMAGES.chinese, FOOD_IMAGES.momos],
  biryani: [FOOD_IMAGES.biryani],
  "street food": [FOOD_IMAGES.heroPoster, FOOD_IMAGES.burger, FOOD_IMAGES.rolls],
};

function numericHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Exact 1-to-1 dish photo map covering all 47 unique base dish names across
 * the entire 3,000-dish dataset (120 restaurants). Every dish name resolves
 * deterministically to its own dedicated local photograph in /images/dishes/.
 */
const EXACT_DISH_IMAGE_MAP: Record<string, string> = {
  "aloo paratha": "/images/dishes/aloo-paratha.jpg",
  "bhel puri": "/images/dishes/bhel-puri.jpg",
  "butter chicken": "/images/dishes/butter-chicken.jpg",
  "chettinad chicken": "/images/dishes/chettinad-chicken.jpg",
  "chicken kathi roll": "/images/dishes/chicken-kathi-roll.jpg",
  "chilli paneer": "/images/dishes/chilli-paneer.jpg",
  "chocolate brownie": "/images/dishes/chocolate-brownie.jpg",
  "chole bhature": "/images/dishes/chole-bhature.jpg",
  "crab masala": "/images/dishes/crab-masala.jpg",
  "dabeli": "/images/dishes/dabeli.jpg",
  "dal makhani": "/images/dishes/dal-makhani.jpg",
  "egg biryani": "/images/dishes/egg-biryani.jpg",
  "egg fried rice": "/images/dishes/egg-fried-rice.jpg",
  "fish fry": "/images/dishes/fish-fry.jpg",
  "fruit custard": "/images/dishes/fruit-custard.jpg",
  "grilled chicken bowl": "/images/dishes/grilled-chicken-bowl.jpg",
  "gulab jamun": "/images/dishes/gulab-jamun.jpg",
  "hyderabadi chicken biryani": "/images/dishes/hyderabadi-chicken-biryani.jpg",
  "idli sambar": "/images/dishes/idli-sambar.jpg",
  "jeera rice": "/images/dishes/jeera-rice.jpg",
  "kadai paneer": "/images/dishes/kadai-paneer.jpg",
  "kung pao chicken": "/images/dishes/kung-pao-chicken.jpg",
  "lemon rice": "/images/dishes/lemon-rice.jpg",
  "masala dosa": "/images/dishes/masala-dosa.jpg",
  "medu vada": "/images/dishes/medu-vada.jpg",
  "millet khichdi": "/images/dishes/millet-khichdi.jpg",
  "mutton biryani": "/images/dishes/mutton-biryani.jpg",
  "mysore masala dosa": "/images/dishes/mysore-masala-dosa.jpg",
  "paneer biryani": "/images/dishes/paneer-biryani.jpg",
  "paneer butter masala": "/images/dishes/paneer-butter-masala.jpg",
  "paneer tikka salad": "/images/dishes/paneer-tikka-salad.jpg",
  "pani puri": "/images/dishes/pani-puri.jpg",
  "pav bhaji": "/images/dishes/pav-bhaji.jpg",
  "peanut chikki": "/images/dishes/peanut-chikki.jpg",
  "prawn curry": "/images/dishes/prawn-curry.jpg",
  "quinoa salad": "/images/dishes/quinoa-salad.jpg",
  "rasmalai": "/images/dishes/rasmalai.jpg",
  "rava upma": "/images/dishes/rava-upma.jpg",
  "rogan josh": "/images/dishes/rogan-josh.jpg",
  "schezwan fried rice": "/images/dishes/schezwan-fried-rice.jpg",
  "sprouts chaat": "/images/dishes/sprouts-chaat.jpg",
  "vada pav": "/images/dishes/vada-pav.jpg",
  "veg dum biryani": "/images/dishes/veg-dum-biryani.jpg",
  "veg hakka noodles": "/images/dishes/veg-hakka-noodles.jpg",
  "veg manchurian": "/images/dishes/veg-manchurian.jpg",
  "veg thali": "/images/dishes/veg-thali.jpg",
  "veg thali (coastal)": "/images/dishes/veg-thali-coastal.jpg",
};

function normalizeDishBaseName(dishName: string): string {
  const lowered = dishName.toLowerCase().trim();
  if (EXACT_DISH_IMAGE_MAP[lowered]) return lowered;
  // Strip trailing size/variant parentheses like "(Regular)", "(Large)", "(Half)", "(Family)"
  const stripped = lowered.replace(/\s*\([^)]*\)$/, "").trim();
  if (EXACT_DISH_IMAGE_MAP[stripped]) return stripped;
  return lowered;
}

/**
 * High-accuracy dish photo selector backed by 47 dedicated dish photographs
 * plus 12 local studio cuisine photos as fallback.
 * Never alters dish names or dataset records.
 */
export function getFoodImage(
  label: string,
  cuisine = "",
  entityId = ""
): string {
  const exactKey = normalizeDishBaseName(label);
  const exactDishPhoto = EXACT_DISH_IMAGE_MAP[exactKey];
  if (exactDishPhoto) {
    return exactDishPhoto;
  }

  // Handle "Veg Thali (Coastal) (Regular)" etc.
  if (exactKey.startsWith("veg thali (coastal)")) {
    return EXACT_DISH_IMAGE_MAP["veg thali (coastal)"];
  }

  const nameLower = label.toLowerCase();
  const cuisineLower = cuisine.toLowerCase().trim();

  // Exact dish keyword matches (fallback for any unforeseen future dish names)
  if (nameLower.includes("mysore masala dosa")) return EXACT_DISH_IMAGE_MAP["mysore masala dosa"];
  if (nameLower.includes("masala dosa") || nameLower.includes("dosa")) return EXACT_DISH_IMAGE_MAP["masala dosa"];
  if (nameLower.includes("idli")) return EXACT_DISH_IMAGE_MAP["idli sambar"];
  if (nameLower.includes("medu vada")) return EXACT_DISH_IMAGE_MAP["medu vada"];
  if (nameLower.includes("upma")) return EXACT_DISH_IMAGE_MAP["rava upma"];
  if (nameLower.includes("lemon rice")) return EXACT_DISH_IMAGE_MAP["lemon rice"];
  if (nameLower.includes("pav bhaji")) return EXACT_DISH_IMAGE_MAP["pav bhaji"];
  if (nameLower.includes("vada pav")) return EXACT_DISH_IMAGE_MAP["vada pav"];
  if (nameLower.includes("pani puri")) return EXACT_DISH_IMAGE_MAP["pani puri"];
  if (nameLower.includes("bhel")) return EXACT_DISH_IMAGE_MAP["bhel puri"];
  if (nameLower.includes("dabeli")) return EXACT_DISH_IMAGE_MAP["dabeli"];
  if (nameLower.includes("sprouts")) return EXACT_DISH_IMAGE_MAP["sprouts chaat"];
  if (nameLower.includes("chole bhature")) return EXACT_DISH_IMAGE_MAP["chole bhature"];
  if (nameLower.includes("aloo paratha")) return EXACT_DISH_IMAGE_MAP["aloo paratha"];
  if (nameLower.includes("dal makhani")) return EXACT_DISH_IMAGE_MAP["dal makhani"];
  if (nameLower.includes("butter chicken")) return EXACT_DISH_IMAGE_MAP["butter chicken"];
  if (nameLower.includes("chettinad chicken")) return EXACT_DISH_IMAGE_MAP["chettinad chicken"];
  if (nameLower.includes("rogan josh")) return EXACT_DISH_IMAGE_MAP["rogan josh"];
  if (nameLower.includes("kadai paneer")) return EXACT_DISH_IMAGE_MAP["kadai paneer"];
  if (nameLower.includes("paneer butter masala")) return EXACT_DISH_IMAGE_MAP["paneer butter masala"];
  if (nameLower.includes("paneer tikka")) return EXACT_DISH_IMAGE_MAP["paneer tikka salad"];
  if (nameLower.includes("chilli paneer")) return EXACT_DISH_IMAGE_MAP["chilli paneer"];
  if (nameLower.includes("paneer biryani")) return EXACT_DISH_IMAGE_MAP["paneer biryani"];
  if (nameLower.includes("egg biryani")) return EXACT_DISH_IMAGE_MAP["egg biryani"];
  if (nameLower.includes("mutton biryani")) return EXACT_DISH_IMAGE_MAP["mutton biryani"];
  if (nameLower.includes("chicken biryani")) return EXACT_DISH_IMAGE_MAP["hyderabadi chicken biryani"];
  if (nameLower.includes("veg dum biryani") || nameLower.includes("biryani")) return EXACT_DISH_IMAGE_MAP["veg dum biryani"];
  if (nameLower.includes("jeera rice")) return EXACT_DISH_IMAGE_MAP["jeera rice"];
  if (nameLower.includes("egg fried rice")) return EXACT_DISH_IMAGE_MAP["egg fried rice"];
  if (nameLower.includes("schezwan fried rice")) return EXACT_DISH_IMAGE_MAP["schezwan fried rice"];
  if (nameLower.includes("hakka noodles") || nameLower.includes("noodle")) return EXACT_DISH_IMAGE_MAP["veg hakka noodles"];
  if (nameLower.includes("manchurian")) return EXACT_DISH_IMAGE_MAP["veg manchurian"];
  if (nameLower.includes("kung pao")) return EXACT_DISH_IMAGE_MAP["kung pao chicken"];
  if (nameLower.includes("kathi roll") || nameLower.includes("roll")) return EXACT_DISH_IMAGE_MAP["chicken kathi roll"];
  if (nameLower.includes("crab")) return EXACT_DISH_IMAGE_MAP["crab masala"];
  if (nameLower.includes("fish fry") || nameLower.includes("fish")) return EXACT_DISH_IMAGE_MAP["fish fry"];
  if (nameLower.includes("prawn")) return EXACT_DISH_IMAGE_MAP["prawn curry"];
  if (nameLower.includes("quinoa")) return EXACT_DISH_IMAGE_MAP["quinoa salad"];
  if (nameLower.includes("millet") || nameLower.includes("khichdi")) return EXACT_DISH_IMAGE_MAP["millet khichdi"];
  if (nameLower.includes("grilled chicken")) return EXACT_DISH_IMAGE_MAP["grilled chicken bowl"];
  if (nameLower.includes("rasmalai")) return EXACT_DISH_IMAGE_MAP["rasmalai"];
  if (nameLower.includes("gulab jamun")) return EXACT_DISH_IMAGE_MAP["gulab jamun"];
  if (nameLower.includes("brownie")) return EXACT_DISH_IMAGE_MAP["chocolate brownie"];
  if (nameLower.includes("custard")) return EXACT_DISH_IMAGE_MAP["fruit custard"];
  if (nameLower.includes("chikki")) return EXACT_DISH_IMAGE_MAP["peanut chikki"];
  if (nameLower.includes("thali")) return EXACT_DISH_IMAGE_MAP["veg thali"];
  if (/(burger|fries|slider|sandwich)/.test(nameLower)) return FOOD_IMAGES.burger;
  if (/(pizza|flatbread|pasta)/.test(nameLower)) return FOOD_IMAGES.pizza;
  if (/(momo|dumpling)/.test(nameLower)) return FOOD_IMAGES.momos;
  if (/(samosa|chaat)/.test(nameLower)) return FOOD_IMAGES.heroPoster;

  // Cuisine-level accurate pool (distributes varied photos across same-cuisine restaurants)
  const pool = CUISINE_IMAGE_POOLS[cuisineLower];
  if (pool && pool.length > 0) {
    const idx = entityId ? numericHash(entityId) % pool.length : 0;
    return pool[idx];
  }

  // Final deterministic fallback across all realistic photos
  const fallbackPool = [
    FOOD_IMAGES.northIndian,
    FOOD_IMAGES.biryani,
    FOOD_IMAGES.southIndian,
    FOOD_IMAGES.chinese,
    FOOD_IMAGES.seafood,
    FOOD_IMAGES.healthy,
    FOOD_IMAGES.desserts,
    FOOD_IMAGES.rolls,
    FOOD_IMAGES.burger,
    FOOD_IMAGES.pizza,
  ];
  const idx = entityId ? numericHash(entityId) % fallbackPool.length : 0;
  return fallbackPool[idx];
}

export function getDishImage(
  dishId: string,
  dishName: string,
  cuisine = ""
): string {
  return getFoodImage(dishName, cuisine, dishId);
}

/**
 * Cuisine-matched restaurant photo selector.
 * Prioritizes the restaurant's actual `cuisine` so cards accurately represent each kitchen.
 */
export function getRestaurantImage(
  restaurantId: string,
  name: string,
  cuisine = ""
): string {
  const cuisineLower = cuisine.toLowerCase().trim();
  const pool = CUISINE_IMAGE_POOLS[cuisineLower];
  if (pool && pool.length > 0) {
    return pool[numericHash(restaurantId || name) % pool.length];
  }
  return getFoodImage(name, cuisine, restaurantId);
}

export const FEATURED_CATEGORIES = [
  {
    id: "south-indian",
    title: "South Indian Classics",
    subtitle: "Crisp masala dosa & steaming sambar",
    query: "South Indian",
    image: FOOD_IMAGES.southIndian,
  },
  {
    id: "north-indian",
    title: "North Indian Tandoor",
    subtitle: "Smoky paneer tikka & rich dal makhani",
    query: "North Indian",
    image: FOOD_IMAGES.northIndian,
  },
  {
    id: "biryani",
    title: "Saffron Biryani",
    subtitle: "Fragrant clay-handi classics",
    query: "Biryani",
    image: FOOD_IMAGES.biryani,
  },
  {
    id: "chinese",
    title: "Wok & Momos",
    subtitle: "Hakka noodles & chili-garlic pockets",
    query: "Chinese",
    image: FOOD_IMAGES.chinese,
  },
  {
    id: "seafood",
    title: "Coastal Seafood",
    subtitle: "Masala fish fry & Malabar prawn curry",
    query: "Seafood",
    image: FOOD_IMAGES.seafood,
  },
  {
    id: "desserts",
    title: "Royal Desserts",
    subtitle: "Saffron rasmalai & warm gulab jamun",
    query: "Desserts",
    image: FOOD_IMAGES.desserts,
  },
] as const;

export const POPULAR_DISHES = [
  {
    name: "Smoky Paneer Tikka & Dal",
    cuisine: "North Indian",
    tag: "Chef's pick",
    vegType: "Veg · Jain option",
    price: "₹289",
    rating: "4.8",
    image: FOOD_IMAGES.northIndian,
    prompt: "Find smoky paneer tikka from top-rated open restaurants",
  },
  {
    name: "Crisp Mysore Masala Dosa",
    cuisine: "South Indian",
    tag: "House classic",
    vegType: "Vegetarian",
    price: "₹219",
    rating: "4.9",
    image: FOOD_IMAGES.southIndian,
    prompt: "Suggest crisp masala dosa and idli near me under 300",
  },
  {
    name: "Wok Noodles & Momos",
    cuisine: "Chinese",
    tag: "Hot right now",
    vegType: "Veg & Non-veg",
    price: "₹249",
    rating: "4.7",
    image: FOOD_IMAGES.chinese,
    prompt: "Show me veg hakka noodles and momos open right now",
  },
  {
    name: "Saffron Rasmalai Trio",
    cuisine: "Desserts",
    tag: "Sweet finish",
    vegType: "Vegetarian",
    price: "₹189",
    rating: "4.8",
    image: FOOD_IMAGES.desserts,
    prompt: "Find delicious Indian desserts like rasmalai or gulab jamun under 200",
  },
] as const;

export const SPECIAL_RECOMMENDATIONS = [
  {
    eyebrow: "MINDFUL & PURE",
    title: "Healthy & Jain-Friendly Bowls",
    description:
      "Sprouted grain bowls, light khichdi, and onion-garlic-free plates matched to your saved allergen profile.",
    image: FOOD_IMAGES.healthy,
    cta: "Ask for healthy picks",
    prompt: "Find light Jain-friendly or healthy bowl options under 350",
  },
  {
    eyebrow: "COASTAL HERITAGE",
    title: "Spice-Kissed Seafood Feasts",
    description:
      "Sizzling masala fish fry and fragrant Malabar prawn curries prepared fresh from coastal kitchens.",
    image: FOOD_IMAGES.seafood,
    cta: "Explore seafood kitchens",
    prompt: "Recommend top-rated seafood dishes open right now",
  },
  {
    eyebrow: "SLOW-COOKED HERITAGE",
    title: "Evening Handi Feasts",
    description:
      "Fragrant saffron biryani and smoky grilled skewers built for sharing around the table.",
    image: FOOD_IMAGES.biryani,
    cta: "Plan dinner with Twiggy",
    prompt: "Suggest a high-rated dinner feast for two under 800",
  },
] as const;
