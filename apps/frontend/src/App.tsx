import { useEffect, useRef, useState } from "react";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const API_URL = "http://localhost:3001/api";

type CartItem = {
  id: string;
  dish_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  subtotal: number;
  dish: {
    veg_type: string;
    jain_friendly: boolean;
    prep_minutes: number;
    rating: number;
  };
};

type Cart = {
  id: string | null;
  status: string;
  restaurant: {
    id: string;
    name: string;
    city: string;
    is_open: boolean;
  } | null;
  items: CartItem[];
  item_count: number;
  total_amount: number;
};

type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rating: number;
  is_open: boolean;
  price_band: number;
  dish_count: number;
};

type Dish = {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: string;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
};

type RestaurantMenu = {
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    is_open: boolean;
    open_hours: string;
  };
  count: number;
  applied_profile: {
    diet: string;
    excluded_allergens: string[];
  };
  dishes: Dish[];
};

type Order = {
  order_id: string;
  status: string;
  restaurant: {
    id: string;
    name: string;
    city: string;
  };
  items: {
    id: string;
    dish_name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }[];
  total_amount: number;
  estimated_eta_minutes: number | null;
  delivery_address: string | null;
  placed_at: string | null;
};

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

const [fullName, setFullName] = useState("");
const [diet, setDiet] = useState("veg");
const [allergens, setAllergens] = useState("");
const [city, setCity] = useState("Pune");
const [budget, setBudget] = useState("");
const [address, setAddress] = useState("");
  const [token, setToken] = useState(
  () => localStorage.getItem("twiggy_token") || ""
);
  const [userName, setUserName] = useState("");

  const [isListening, setIsListening] = useState(false);
  const [isVoiceMessage, setIsVoiceMessage] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  

  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [chatHistory, setChatHistory] = useState<
    { role: "user" | "model"; content: string }[]
  >([]);
  type Conversation = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

const [conversationId, setConversationId] = useState<string | null>(null);
const [conversations, setConversations] = useState<Conversation[]>([]);
const [conversationsLoading, setConversationsLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [page, setPage] = useState<
  "home" | "cart" | "restaurants" | "orders" | "profile"
>("home");
// Saved delivery profile
const [profileDiet, setProfileDiet] = useState("veg");
const [profileAllergens, setProfileAllergens] = useState("");
const [profileCity, setProfileCity] = useState("Pune");
const [profileBudget, setProfileBudget] = useState("");
const [profileAddress, setProfileAddress] = useState("");
const [profileLat, setProfileLat] = useState("");
const [profileLng, setProfileLng] = useState("");

const [profileLoading, setProfileLoading] = useState(false);
const [profileSaving, setProfileSaving] = useState(false);
const [profileMessage, setProfileMessage] = useState("");

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [trackedOrders, setTrackedOrders] = useState<Record<string, Order>>({});
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [restaurantSearch, setRestaurantSearch] = useState("");
  const [restaurantLoading, setRestaurantLoading] = useState(false);
  const [restaurantError, setRestaurantError] = useState("");

  const [selectedRestaurant, setSelectedRestaurant] =
    useState<RestaurantMenu | null>(null);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState("");

  const [cart, setCart] = useState<Cart | null>(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState("");
  const [updatingItem, setUpdatingItem] = useState<string | null>(null);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);
  
const conversationsInitialized = useRef(false);

  const [addCartMessage, setAddCartMessage] = useState<{
    dishId: string;
    text: string;
    isError: boolean;
  } | null>(null);
useEffect(() => {
  if (!token) return;

  async function restoreSession() {
    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        localStorage.removeItem("twiggy_token");
        setToken("");
        setUserName("");
        return;
      }

      setUserName(data.data.user.name);
    } catch {
      setError("Unable to restore your session. Please check your connection.");
    }
  }

  restoreSession();
}, [token]);
  async function handleLogin() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Login failed");
      }

      localStorage.setItem("twiggy_token", data.data.token);
setToken(data.data.token);
setUserName(data.data.user.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }
  async function handleSignup() {
  setLoading(true);
  setError("");

  try {
    const response = await fetch(`${API_URL}/auth/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: fullName,
        email,
        password,
        diet,
        allergens: allergens
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        city,
        ...(budget ? { budget: Number(budget) } : {}),
        ...(address.trim() ? { address: address.trim() } : {}),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Signup failed");
    }

    localStorage.setItem("twiggy_token", data.data.token);
    setToken(data.data.token);
    setUserName(data.data.user.name);
  } catch (err) {
    setError(err instanceof Error ? err.message : "Signup failed");
  } finally {
    setLoading(false);
  }
}

  useEffect(() => {
  if (!token) {
    setConversations([]);
    setConversationId(null);
    conversationsInitialized.current = false;
    return;
  }

  if (conversationsInitialized.current) return;
  conversationsInitialized.current = true;

  async function loadConversations() {
    setConversationsLoading(true);

    try {
      const response = await fetch(`${API_URL}/chat/conversations`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load conversations.");
      }

      let conversationList: Conversation[] = data.data;

      if (conversationList.length === 0) {
        const createResponse = await fetch(
          `${API_URL}/chat/conversations`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const createData = await createResponse.json();

        if (!createResponse.ok) {
          throw new Error(
            createData.message || "Unable to create a conversation."
          );
        }

        conversationList = [createData.data];
      }

      setConversations(conversationList);
      setConversationId(conversationList[0].id);
    } catch (error) {
      conversationsInitialized.current = false;
      setError(
        error instanceof Error
          ? error.message
          : "Unable to load conversations."
      );
    } finally {
      setConversationsLoading(false);
    }
  }

  loadConversations();
}, [token]);
async function loadProfile() {
  if (!token) return;

  setProfileLoading(true);
  setProfileMessage("");

  try {
    const response = await fetch(`${API_URL}/profile`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to load profile.");
    }

    const profile = result.data.profile;

    setProfileDiet(profile.diet || "veg");
    setProfileAllergens(
      Array.isArray(profile.allergens)
        ? profile.allergens.join(", ")
        : ""
    );
    setProfileCity(profile.city || "Pune");
    setProfileBudget(profile.budget?.toString() || "");
    setProfileAddress(profile.address || "");
    setProfileLat(profile.lat?.toString() || "");
    setProfileLng(profile.lng?.toString() || "");
  } catch (error) {
    setProfileMessage(
      error instanceof Error ? error.message : "Unable to load profile."
    );
  } finally {
    setProfileLoading(false);
  }
}
async function saveProfile() {
  if (!token) return;
    const latitude = Number(profileLat);
  const longitude = Number(profileLng);

  if (!profileAddress.trim()) {
    setProfileMessage("Please enter your delivery address.");
    return;
  }

  if (
    !profileLat.trim() ||
    !profileLng.trim() ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    setProfileMessage("Please enter valid latitude and longitude.");
    return;
  }

  setProfileSaving(true);
  setProfileMessage("");

  try {
    const payload = {
  diet: profileDiet,
  allergens: profileAllergens
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
  city: profileCity,
  ...(profileBudget.trim()
    ? { budget: Number(profileBudget) }
    : {}),
  address: profileAddress.trim(),
  lat: latitude,
  lng: longitude,
};

    const response = await fetch(`${API_URL}/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to save profile.");
    }

    setProfileMessage("Profile saved successfully!");
    await loadProfile();
  } catch (error) {
    setProfileMessage(
      error instanceof Error ? error.message : "Unable to save profile."
    );
  } finally {
    setProfileSaving(false);
  }
}
function handleLogout() {
  localStorage.removeItem("twiggy_token");

  window.speechSynthesis.cancel();

  setToken("");
  setUserName("");
  setChatHistory([]);
  setReply("");
  setMessage("");
  setError("");
  setPage("home");
}
  async function sendMessage(voiceMessage?: string, speakResponse = false) {
    const currentMessage = (voiceMessage ?? message).trim();

    if (!currentMessage || loading || !token) return;

    setLoading(true);
    setError("");
    setReply("");

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
       body: JSON.stringify({
  message: currentMessage,
  conversationId,
  history: chatHistory.slice(-20),
}),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to get a reply");
      }

      const assistantReply = data.data.reply;

      setReply(assistantReply);

      if (speakResponse && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(assistantReply);
        utterance.lang = "en-IN";
        utterance.rate = 1;
        utterance.pitch = 1;

        window.speechSynthesis.speak(utterance);
      }

      setChatHistory((previous) =>
        [
          ...previous,
          { role: "user" as const, content: currentMessage },
          { role: "model" as const, content: assistantReply },
        ].slice(-20)
      );

      setMessage("");
      setIsVoiceMessage(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function startVoiceInput() {
    setVoiceError("");

    const speechWindow = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    const SpeechRecognitionAPI =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setVoiceError("Speech recognition is not supported. Please use Chrome.");
      return;
    }

    window.speechSynthesis.cancel();

    const recognition = new SpeechRecognitionAPI();

    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();

      if (transcript) {
        setMessage(transcript);
        setIsVoiceMessage(true);
      } else {
        setVoiceError("I couldn't understand. Please try again.");
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setVoiceError(`Microphone error: ${event.error}`);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    try {
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError("Unable to start microphone. Please try again.");
    }
  }

  async function loadRestaurants(search = "") {
    setPage("restaurants");
    setSelectedRestaurant(null);
    setMenuError("");
    setRestaurantLoading(true);
    setRestaurantError("");

    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "30",
      });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const response = await fetch(
        `${API_URL}/restaurants?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to load restaurants");
      }

      setRestaurants(data.data);
    } catch (err) {
      setRestaurantError(
        err instanceof Error ? err.message : "Unable to load restaurants"
      );
    } finally {
      setRestaurantLoading(false);
    }
  }

  async function loadRestaurantMenu(restaurantId: string) {
    setMenuLoading(true);
    setMenuError("");
    setSelectedRestaurant(null);

    try {
      const response = await fetch(
        `${API_URL}/restaurants/${restaurantId}/menu`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to load menu");
      }

      setSelectedRestaurant(data.data);
    } catch (err) {
      setMenuError(
        err instanceof Error ? err.message : "Unable to load menu"
      );
    } finally {
      setMenuLoading(false);
    }
  }

  async function loadCart() {
    setCartLoading(true);
    setCartError("");

    try {
      const response = await fetch(`${API_URL}/cart`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to load cart");
      }

      setCart(data.data.cart);
      setPage("cart");
    } catch (err) {
      setCartError(
        err instanceof Error ? err.message : "Unable to load cart"
      );
    } finally {
      setCartLoading(false);
    }
  }

  async function loadOrderHistory() {
    setOrdersLoading(true);
    setOrdersError("");

    try {
      const response = await fetch(`${API_URL}/orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to load order history");
      }

      setOrders(data.data);
      setPage("orders");
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : "Unable to load order history"
      );
    } finally {
      setOrdersLoading(false);
    }
  }

  async function loadOrderTracking(orderId: string) {
    setTrackingOrderId(orderId);
    setOrdersError("");

    try {
      const response = await fetch(`${API_URL}/orders/${orderId}`, {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to track order");
      }

      const trackedOrder: Order = data.data?.order ?? data.data;
      setTrackedOrders((prev) => ({
        ...prev,
        [orderId]: trackedOrder,
      }));
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : "Unable to track order"
      );
    } finally {
      setTrackingOrderId(null);
    }
  }

  function hideOrderTracking(orderId: string) {
    setTrackedOrders((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
  }

  async function addDishToCart(dishId: string) {
    if (!token || addingDishId) return;

    setAddingDishId(dishId);
    setAddCartMessage(null);

    try {
      const response = await fetch(`${API_URL}/cart/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dish_id: dishId,
          quantity: 1,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to add item to cart");
      }

      const cartResponse = await fetch(`${API_URL}/cart`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const cartData = await cartResponse.json();

      if (!cartResponse.ok) {
        throw new Error(cartData.error?.message || "Unable to refresh cart");
      }

      setCart(cartData.data.cart);

      setAddCartMessage({
        dishId,
        text: "✓ Added to cart successfully!",
        isError: false,
      });
    } catch (err) {
      setAddCartMessage({
        dishId,
        text: err instanceof Error ? err.message : "Unable to add item",
        isError: true,
      });
    } finally {
      setAddingDishId(null);
    }
  }

  async function changeQuantity(item: CartItem, newQuantity: number) {
    if (newQuantity < 1 || newQuantity > 20 || updatingItem) return;

    setUpdatingItem(item.id);
    setCartError("");

    try {
      const response = await fetch(`${API_URL}/cart/items/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ quantity: newQuantity }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to update quantity");
      }

      setCart(data.data.cart);
    } catch (err) {
      setCartError(
        err instanceof Error ? err.message : "Unable to update quantity"
      );
    } finally {
      setUpdatingItem(null);
    }
  }

  async function removeItem(itemId: string) {
    if (updatingItem) return;

    setUpdatingItem(itemId);
    setCartError("");

    try {
      const response = await fetch(`${API_URL}/cart/items/${itemId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to remove item");
      }

      setCart(data.data.cart);
    } catch (err) {
      setCartError(
        err instanceof Error ? err.message : "Unable to remove item"
      );
    } finally {
      setUpdatingItem(null);
    }
  }

  function openHome() {
    setPage("home");
    setCartError("");
  }

  function backToRestaurants() {
    setSelectedRestaurant(null);
    setMenuError("");
  }

  return (
    <div className="app">
      <header className="navbar">
        <button className="brand" onClick={openHome}>
          <span className="brand-icon">🍃</span>
          <span>Twiggy Genie</span>
        </button>

        <div className="navbar-right">
          <span className="nav-caption">Your personal food assistant</span>

          {token && (
            <nav className="nav-links">
              <button
                className={page === "home" ? "nav-link active" : "nav-link"}
                onClick={openHome}
              >
                Home
              </button>

              <button
                className={
                  page === "restaurants" ? "nav-link active" : "nav-link"
                }
                onClick={() => loadRestaurants()}
                disabled={restaurantLoading}
              >
                Restaurants
              </button>

              <button
                className={page === "cart" ? "nav-link active" : "nav-link"}
                onClick={loadCart}
                disabled={cartLoading}
              >
                Cart
                {cart && cart.item_count > 0 && (
                  <span className="cart-count">{cart.item_count}</span>
                )}
              </button>

              <button
                className={page === "orders" ? "nav-link active" : "nav-link"}
                onClick={loadOrderHistory}
                disabled={ordersLoading}
              >
                Orders
              </button>
              <button
  className={page === "profile" ? "nav-link active" : "nav-link"}
  onClick={() => {
    setPage("profile");
    void loadProfile();
  }}
>
  Profile
</button>
              <button className="nav-link" onClick={handleLogout}>
  Logout
</button>
            </nav>
          )}
        </div>
      </header>

      {!token ? (
        <main className="hero">
          <div className="hero-content">
            <p className="tagline">WELCOME TO TWIGGY</p>

            <h1>
              Your food journey
              <br />
              <span>starts here.</span>
            </h1>

            <p className="description">
              Sign in to discover restaurants, explore menus, and find food that
              matches your preferences.
            </p>

            <div className="login-form">
  {authMode === "signup" && (
    <>
      <input
        type="text"
        placeholder="Full name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
      />

      <select value={diet} onChange={(e) => setDiet(e.target.value)}>
        <option value="veg">Vegetarian</option>
        <option value="egg">Eggetarian</option>
        <option value="nonveg">Non-vegetarian</option>
        <option value="jain">Jain</option>
      </select>

      <input
        type="text"
        placeholder="Allergies (comma separated, optional)"
        value={allergens}
        onChange={(e) => setAllergens(e.target.value)}
      />

      <input
        type="text"
        placeholder="City"
        value={city}
        onChange={(e) => setCity(e.target.value)}
      />

      <input
        type="number"
        placeholder="Food budget (optional)"
        value={budget}
        onChange={(e) => setBudget(e.target.value)}
      />

      <input
        type="text"
        placeholder="Delivery address (optional)"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
      />
    </>
  )}

  <input
    type="email"
    placeholder="Email address"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
  />

  <div className="password-field">
  <input
    type={showPassword ? "text" : "password"}
    placeholder="Enter your password (minimum 8 characters)"
    value={password}
    onChange={(e) => setPassword(e.target.value)}
  />

  <button
    type="button"
    onClick={() => setShowPassword(!showPassword)}
  >
    {showPassword ? "Hide" : "Show"}
  </button>
</div>

  <button
    onClick={authMode === "login" ? handleLogin : handleSignup}
    disabled={loading}
  >
    {loading
      ? "Please wait..."
      : authMode === "login"
        ? "Sign in →"
        : "Create account →"}
  </button>

  <p>
    {authMode === "login" ? "New to Twiggy?" : "Already have an account?"}
    <button
      type="button"
      onClick={() => {
        setAuthMode(authMode === "login" ? "signup" : "login");
        setError("");
      }}
    >
      {authMode === "login" ? "Sign up" : "Sign in"}
    </button>
  </p>
</div>
            {error && <p className="error">{error}</p>}
          </div>

          <div className="food-illustration">
            <div className="food-circle">🥗</div>
            <span>Fresh choices, happy moments.</span>
          </div>
        </main>
      ) : page === "home" ? (
        <main className="hero">
          <div className="hero-content">
            <p className="tagline">YOUR FOOD, YOUR WAY</p>

            <h1>
              Hello, <span>{userName}!</span>
            </h1>

            <p className="description">
              What are you craving today? Ask Twiggy to discover restaurants and
              explore delicious menus.
            </p>

            <div className="chat-box">
              <input
                type="text"
                placeholder="Find Jain-friendly restaurants in Pune..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    void sendMessage(undefined, isVoiceMessage);
                  }
                }}
              />

              <button
                type="button"
                onClick={startVoiceInput}
                disabled={loading || isListening}
                className="voice-button"
              >
                {isListening ? "🎙️ Listening..." : "🎤 Speak"}
              </button>

              <button
                onClick={() => void sendMessage(undefined, isVoiceMessage)}
                disabled={loading}
              >
                {loading ? "Thinking..." : "Ask Twiggy ↗"}
              </button>
            </div>

            {voiceError && <p className="error">{voiceError}</p>}

            {isListening && (
              <p className="dish-count">🎙️ Twiggy is listening. Speak now...</p>
            )}

            {error && <p className="error">{error}</p>}

            {reply && (
              <div className="reply-box">
                <strong>🍃 Twiggy says:</strong>
                <p>{reply}</p>
              </div>
            )}

            <button className="explore-cart-link" onClick={loadCart}>
              View your cart <span>→</span>
            </button>
          </div>

          <div className="food-illustration">
            <div className="food-circle">🥗</div>
            <span>Fresh choices, happy moments.</span>
          </div>
        </main>
      ) : page === "restaurants" ? (
        <main className="restaurants-page">
          {selectedRestaurant ? (
            <>
              <div className="restaurants-header">
                <div>
                  <p className="tagline">EXPLORE THE MENU</p>
                  <h1>{selectedRestaurant.restaurant.name}</h1>

                  <p className="cart-subtitle">
                    📍 {selectedRestaurant.restaurant.city} ·{" "}
                    {selectedRestaurant.restaurant.cuisine}
                  </p>

                  <p className="cart-subtitle">
                    {selectedRestaurant.restaurant.is_open
                      ? "🟢 Open now"
                      : "🔴 Currently closed"}
                    {selectedRestaurant.restaurant.open_hours &&
                      ` · ${selectedRestaurant.restaurant.open_hours}`}
                  </p>
                </div>

                <button
                  className="continue-button"
                  onClick={backToRestaurants}
                >
                  ← Back to restaurants
                </button>
              </div>

              <div className="menu-profile">
                <span>🌿 Your dietary profile: </span>
                <strong>{selectedRestaurant.applied_profile.diet}</strong>
                <span>
                  {" · "}
                  {selectedRestaurant.count} dishes available
                </span>
              </div>

              {menuError && <p className="error">{menuError}</p>}

              {selectedRestaurant.dishes.length === 0 ? (
                <div className="empty-cart">
                  <div className="empty-cart-icon">🍽️</div>
                  <h2>No dishes available</h2>
                  <p>
                    No dishes match your current dietary preferences and
                    restrictions.
                  </p>
                </div>
              ) : (
                <div className="restaurant-grid menu-grid">
                  {selectedRestaurant.dishes.map((dish) => (
                    <article
                      className="restaurant-card dish-card"
                      key={dish.id}
                    >
                      <div className="restaurant-card-top">
                        <span className="restaurant-card-icon">
                          {dish.veg_type === "nonveg" ? "🍗" : "🥗"}
                        </span>

                        <span
                          className={
                            dish.veg_type === "nonveg"
                              ? "food-type nonveg"
                              : "food-type"
                          }
                        >
                          {dish.veg_type === "nonveg"
                            ? "Non-veg"
                            : dish.veg_type}
                        </span>
                      </div>

                      <h2>{dish.name}</h2>

                      <div className="restaurant-meta">
                        <span>⭐ {dish.rating}</span>
                        <span>🌶️ {dish.spice_level}</span>
                      </div>

                      <div className="restaurant-meta">
                        <span>⏱️ {dish.prep_minutes} min</span>
                        <span>₹{Number(dish.price).toFixed(2)}</span>
                      </div>

                      <p className="dish-count">
                        {dish.jain_friendly
                          ? "✓ Jain friendly"
                          : "Regular preparation"}
                      </p>

                      {dish.allergens.length > 0 && (
                        <p className="dish-count">
                          Allergens: {dish.allergens.join(", ")}
                        </p>
                      )}

                      <button
                        className="view-menu-button"
                        onClick={() => void addDishToCart(dish.id)}
                        disabled={addingDishId !== null}
                      >
                        {addingDishId === dish.id
                          ? "Adding..."
                          : "Add to cart +"}
                      </button>

                      {addCartMessage?.dishId === dish.id && (
                        <p
                          className={
                            addCartMessage.isError ? "error" : "dish-count"
                          }
                        >
                          {addCartMessage.text}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="restaurants-header">
                <div>
                  <p className="tagline">EXPLORE SOMETHING DELICIOUS</p>

                  <h1>
                    Discover <span>restaurants.</span>
                  </h1>

                  <p className="cart-subtitle">
                    Find delicious food made just for you.
                  </p>
                </div>

                <button className="continue-button" onClick={openHome}>
                  ← Back home
                </button>
              </div>

              <div className="restaurant-search">
                <input
                  type="text"
                  placeholder="Search restaurants..."
                  value={restaurantSearch}
                  onChange={(e) => setRestaurantSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void loadRestaurants(restaurantSearch);
                    }
                  }}
                />

                <button
                  onClick={() => void loadRestaurants(restaurantSearch)}
                  disabled={restaurantLoading}
                >
                  {restaurantLoading ? "Searching..." : "Search"}
                </button>
              </div>

              {restaurantLoading ? (
                <p className="restaurant-message">Loading restaurants...</p>
              ) : restaurantError ? (
                <p className="error restaurant-message">{restaurantError}</p>
              ) : restaurants.length === 0 ? (
                <div className="empty-cart">
                  <div className="empty-cart-icon">🍽️</div>
                  <h2>No restaurants found</h2>
                  <p>Try searching with another restaurant name.</p>
                </div>
              ) : (
                <>
                  <p className="restaurant-results-count">
                    Showing {restaurants.length} restaurants
                  </p>

                  <div className="restaurant-grid">
                    {restaurants.map((restaurant) => (
                      <article
                        className="restaurant-card"
                        key={restaurant.id}
                      >
                        <div className="restaurant-card-top">
                          <span className="restaurant-card-icon">🍴</span>

                          <span
                            className={
                              restaurant.is_open
                                ? "restaurant-status open"
                                : "restaurant-status closed"
                            }
                          >
                            {restaurant.is_open ? "Open now" : "Closed"}
                          </span>
                        </div>

                        <h2>{restaurant.name}</h2>

                        <p className="restaurant-description">
                          {restaurant.description}
                        </p>

                        <div className="restaurant-meta">
                          <span>📍 {restaurant.city}</span>
                          <span>⭐ {restaurant.rating}</span>
                        </div>

                        <div className="restaurant-meta">
                          <span>{restaurant.cuisine}</span>
                          <span>{"₹".repeat(restaurant.price_band)}</span>
                        </div>

                        <p className="dish-count">
                          {restaurant.dish_count} dishes available
                        </p>

                        <button
                          className="view-menu-button"
                          onClick={() => void loadRestaurantMenu(restaurant.id)}
                          disabled={menuLoading}
                        >
                          {menuLoading ? "Loading menu..." : "View menu →"}
                        </button>
                      </article>
                    ))}
                  </div>
                </>
              )}

              {menuError && (
                <p className="error restaurant-message">{menuError}</p>
              )}
            </>
          )}
        </main>
) : page === "orders" ? (
  <main className="cart-page">
    <div className="cart-heading">
      <div>
        <p className="tagline">YOUR FOOD JOURNEY</p>
              <h1>
                Your <span>orders.</span>
              </h1>
              <p className="cart-subtitle">
                Track your delicious moments with Twiggy.
              </p>
            </div>

            <button className="continue-button" onClick={openHome}>
              Back home
            </button>
          </div>

          {ordersLoading ? (
            <p className="cart-subtitle">Loading your orders...</p>
          ) : ordersError ? (
            <p className="error">{ordersError}</p>
          ) : orders.length === 0 ? (
            <div className="empty-cart">
              <div className="empty-cart-icon">🛍️</div>
              <h2>No orders yet</h2>
              <p>Your placed orders will appear here.</p>
              <button
                className="view-menu-button"
                onClick={() => void loadRestaurants()}
              >
                Explore restaurants
              </button>
            </div>
          ) : (
            <div className="restaurant-grid">
              {orders.map((order) => {
                const tracked = trackedOrders[order.order_id];
                const isTrackingThis = trackingOrderId === order.order_id;
                const displayOrder = tracked ?? order;

                return (
                  <article className="restaurant-card" key={order.order_id}>
                    <div className="restaurant-card-top">
                      <span className="restaurant-card-icon">🍽️</span>
                      <span
                        className={
                          displayOrder.status === "CANCELLED"
                            ? "restaurant-status closed"
                            : "restaurant-status open"
                        }
                      >
                        {displayOrder.status.replaceAll("_", " ")}
                      </span>
                    </div>

                    <h2>{order.restaurant.name}</h2>

                    <p className="restaurant-description">
                      {order.restaurant.city}
                    </p>

                    {order.items.map((item) => (
                      <div className="restaurant-meta" key={item.id}>
                        <span>
                          {item.dish_name} × {item.quantity}
                        </span>
                        <span>₹{item.line_total}</span>
                      </div>
                    ))}

                    <div className="restaurant-meta">
                      <strong>Total amount</strong>
                      <strong>₹{order.total_amount}</strong>
                    </div>

                    <p className="dish-count">
                      {order.estimated_eta_minutes != null
                        ? `Estimated delivery: ${order.estimated_eta_minutes} minutes`
                        : "Delivery estimate unavailable"}
                    </p>

                    <p className="dish-count">
                      {order.delivery_address ||
                        "Delivery address unavailable"}
                    </p>

                    <p className="dish-count">
                      Ordered:{" "}
                      {order.placed_at
                        ? new Date(order.placed_at).toLocaleString()
                        : "Not placed yet"}
                    </p>

                    <button
                      className="view-menu-button"
                      onClick={() => void loadOrderTracking(order.order_id)}
                      disabled={isTrackingThis}
                    >
                      {isTrackingThis ? "Tracking..." : "Track Order"}
                    </button>

                    {tracked && (
                      <div
                        className="order-tracking-card"
                        style={{ marginTop: "12px" }}
                      >
                        <div className="restaurant-card-top">
                          <p className="tagline" style={{ margin: 0 }}>
                            ORDER TRACKING
                          </p>
                          <span
                            className={
                              tracked.status === "CANCELLED"
                                ? "restaurant-status closed"
                                : "restaurant-status open"
                            }
                          >
                            {tracked.status.replaceAll("_", " ")}
                          </span>
                        </div>

                        <h3>{tracked.restaurant?.name ?? order.restaurant.name}</h3>
                        <p className="restaurant-description">
                          {tracked.restaurant?.city ?? order.restaurant.city}
                          {tracked.delivery_address
                            ? ` · ${tracked.delivery_address}`
                            : ""}
                        </p>

                        {tracked.status === "CANCELLED" ? (
                          <p className="error">
                            This order was cancelled. Delivery tracking has
                            stopped.
                          </p>
                        ) : tracked.status === "PENDING_CONFIRMATION" ? (
                          <p className="dish-count">
                            ⏳ Waiting for confirmation before the kitchen starts
                            preparing.
                          </p>
                        ) : (
                          <p className="dish-count">
                            ETA:{" "}
                            {tracked.estimated_eta_minutes != null
                              ? `${tracked.estimated_eta_minutes} minutes`
                              : "Calculating..."}
                          </p>
                        )}

                        {(Array.isArray(tracked.items)
                          ? tracked.items
                          : []
                        ).map((item) => (
                          <div className="restaurant-meta" key={item.id}>
                            <span>
                              {item.dish_name} × {item.quantity}
                            </span>
                            <span>₹{item.line_total}</span>
                          </div>
                        ))}

                        <div
                          className="restaurant-meta"
                          style={{ marginTop: "8px" }}
                        >
                          <strong>Total amount</strong>
                          <strong>₹{tracked.total_amount}</strong>
                        </div>

                        <button
                          type="button"
                          className="remove-button"
                          onClick={() => hideOrderTracking(order.order_id)}
                        >
                          Hide tracking
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
                    )}
        </main>
      ) : page === "profile" ? (
        <main className="cart-page">
          <div className="cart-heading">
            <div>
              <p className="tagline">YOUR PERSONAL DETAILS</p>
              <h1>
                Your <span>profile.</span>
              </h1>
              <p className="cart-subtitle">
                Manage your food preferences and delivery address.
              </p>
            </div>

            <button className="continue-button" onClick={openHome}>
              Back home
            </button>
          </div>

          {profileLoading ? (
            <p className="cart-subtitle">Loading your profile...</p>
          ) : (
            <div className="login-form">
              <select
                value={profileDiet}
                onChange={(e) => setProfileDiet(e.target.value)}
              >
                <option value="veg">Vegetarian</option>
                <option value="egg">Eggetarian</option>
                <option value="nonveg">Non-vegetarian</option>
                <option value="jain">Jain</option>
              </select>

              <input
                placeholder="Allergies (comma separated)"
                value={profileAllergens}
                onChange={(e) => setProfileAllergens(e.target.value)}
              />

              <input
                placeholder="City"
                value={profileCity}
                onChange={(e) => setProfileCity(e.target.value)}
              />

              <input
                type="number"
                placeholder="Food budget (₹)"
                value={profileBudget}
                onChange={(e) => setProfileBudget(e.target.value)}
              />

              <input
                placeholder="Delivery address"
                value={profileAddress}
                onChange={(e) => setProfileAddress(e.target.value)}
              />

              <input
                type="number"
                step="any"
                placeholder="Latitude"
                value={profileLat}
                onChange={(e) => setProfileLat(e.target.value)}
              />

              <input
                type="number"
                step="any"
                placeholder="Longitude"
                value={profileLng}
                onChange={(e) => setProfileLng(e.target.value)}
              />

              <button
                className="view-menu-button"
                onClick={() => void saveProfile()}
                disabled={profileSaving}
              >
                {profileSaving ? "Saving..." : "Save Profile"}
              </button>

              {profileMessage && (
                <p className="cart-subtitle">{profileMessage}</p>
              )}
            </div>
          )}
        </main>
      ) : (
        <main className="cart-page">
          <div className="cart-heading">
            <div>
              <p className="tagline">YOUR FOOD, YOUR WAY</p>

              <h1>
                Your <span>cart.</span>
              </h1>

              <p className="cart-subtitle">
                Good food is just a few steps away.
              </p>
            </div>

            <button className="continue-button" onClick={openHome}>
              ← Continue exploring
            </button>
          </div>

          {cartError && <p className="error cart-error">{cartError}</p>}

          {!cart ? (
            <div className="empty-cart">
              <div className="empty-cart-icon">🛍️</div>
              <h2>Your cart is waiting</h2>
              <p>Let's find something delicious for you.</p>
              <button onClick={openHome}>Explore with Twiggy →</button>
            </div>
          ) : cart.items.length === 0 ? (
            <div className="empty-cart">
              <div className="empty-cart-icon">🥗</div>
              <h2>Your cart is empty</h2>
              <p>Looks like you haven't added anything yet.</p>
              <button onClick={openHome}>Find something tasty →</button>
            </div>
          ) : (
            <div className="cart-layout">
              <section className="cart-items-section">
                <div className="cart-section-heading">
                  <div>
                    <h2>Your items</h2>
                    <p>{cart.item_count} items in your cart</p>
                  </div>

                  <span className="item-count-label">
                    {cart.item_count} ITEMS
                  </span>
                </div>

                {cart.restaurant && (
                  <div className="restaurant-strip">
                    <span className="restaurant-icon">🏠</span>

                    <div>
                      <strong>{cart.restaurant.name}</strong>
                      <p>{cart.restaurant.city}</p>
                    </div>

                    <span className="restaurant-status">
                      {cart.restaurant.is_open ? "Open" : "Closed"}
                    </span>
                  </div>
                )}

                <div className="cart-items">
                  {cart.items.map((item) => (
                    <article className="cart-item" key={item.id}>
                      <div className="dish-image">
                        {item.dish.veg_type === "nonveg" ? "🍗" : "🍽️"}
                      </div>

                      <div className="dish-details">
                        <div className="dish-title-row">
                          <h3>{item.name}</h3>

                          <span
                            className={
                              item.dish.veg_type === "nonveg"
                                ? "food-type nonveg"
                                : "food-type"
                            }
                            title={item.dish.veg_type}
                          >
                            {item.dish.veg_type === "nonveg" ? "N" : "V"}
                          </span>
                        </div>

                        <p className="dish-meta">
                          {item.dish.jain_friendly
                            ? "Jain friendly"
                            : "Freshly prepared"}
                          {" · "}
                          {item.dish.prep_minutes} min
                        </p>

                        <p className="dish-price">
                          ₹{Number(item.unit_price).toFixed(2)}
                        </p>

                        <button
                          className="remove-button"
                          onClick={() => void removeItem(item.id)}
                          disabled={updatingItem === item.id}
                        >
                          Remove
                        </button>
                      </div>

                      <div className="dish-quantity-area">
                        <div className="quantity-control">
                          <button
                            onClick={() =>
                              void changeQuantity(item, item.quantity - 1)
                            }
                            disabled={
                              item.quantity <= 1 || updatingItem === item.id
                            }
                            aria-label="Decrease quantity"
                          >
                            −
                          </button>

                          <span>{item.quantity}</span>

                          <button
                            onClick={() =>
                              void changeQuantity(item, item.quantity + 1)
                            }
                            disabled={
                              item.quantity >= 20 || updatingItem === item.id
                            }
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>

                        <strong className="item-subtotal">
                          ₹{Number(item.subtotal).toFixed(2)}
                        </strong>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <aside className="order-summary">
                <h2>Order summary</h2>

                <p className="summary-caption">
                  A little happiness, calculated.
                </p>

                <div className="summary-row">
                  <span>Items ({cart.item_count})</span>
                  <span>₹{Number(cart.total_amount).toFixed(2)}</span>
                </div>

                <div className="summary-row">
                  <span>Delivery fee</span>
                  <span className="fee-note">Calculated at checkout</span>
                </div>
              </aside>
            </div>
          )}
        </main>
      )}
    </div>
  );
}

export default App;

