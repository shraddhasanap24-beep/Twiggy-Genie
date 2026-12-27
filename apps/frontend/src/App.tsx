import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import {
  Footer,
  type FeaturedRestaurantSummary,
  LandingSections,
} from "./components/LandingSections";
import {
  EASE_CINEMATIC,
  HeroHeadline,
  PageTransition,
  SPRING_SNAPPY,
  ScrollProgressBar,
  TiltCard3D,
} from "./components/MotionPrimitives";
import {
  VoiceAssistantButton,
  VoiceLangToggle,
  VoiceStatusPanel,
} from "./components/VoiceAssistant";
import { TwiggyLogo } from "./components/TwiggyLogo";
import {
  ALLERGEN_CHOICES,
  CITY_CHOICES,
  CUISINE_CHOICES,
  FOOD_IMAGES,
  getDishImage,
  getFoodImage,
  getRestaurantImage,
} from "./lib/foodMedia";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: {
    results: ArrayLike<
      ArrayLike<{ transcript: string }> & { isFinal: boolean }
    >;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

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

type MatchingDish = {
  id: string;
  name: string;
  price: number;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  prep_minutes: number;
  rating: number;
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
  estimated_eta_minutes?: number;
  matching_dishes?: MatchingDish[];
};

type OrderPreviewData = {
  order: {
    id: string;
    restaurant: { id: string; name: string };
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
    status: string;
  };
  confirmation: {
    confirmation_id: string;
    expires_at: string;
    requires_second_confirmation: boolean;
  };
  message: string;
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

type Conversation = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

function HeroVideoLayer() {
  const [videoFailed, setVideoFailed] = useState(false);

  if (videoFailed) {
    return (
      <img
        src={FOOD_IMAGES.heroPoster}
        alt=""
        aria-hidden="true"
        className="hero-background-video hero-media-drift"
      />
    );
  }

  return (
    <video
      className="hero-background-video hero-media-drift"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      poster={FOOD_IMAGES.heroPoster}
      onError={() => setVideoFailed(true)}
    >
      <source src="/hero-food.mp4" type="video/mp4" />
    </video>
  );
}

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
  const [isSpeaking, setIsSpeaking] = useState(false);
 const [voiceLang, setVoiceLang] = useState<"en-IN" | "hi-IN">("hi-IN");
  const [isVoiceMessage, setIsVoiceMessage] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [chatHistory, setChatHistory] = useState<
    { role: "user" | "model"; content: string }[]
  >([]);

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [, setConversations] = useState<Conversation[]>([]);
  const [, setConversationsLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [page, setPage] = useState<
    "home" | "cart" | "restaurants" | "orders" | "profile"
  >("home");

  // Saved delivery profile (structured address — no latitude/longitude exposed to users)
  const [profileDiet, setProfileDiet] = useState("veg");
  const [profileAllergens, setProfileAllergens] = useState<string[]>([]);
  const [profileHouse, setProfileHouse] = useState("");
  const [profileStreet, setProfileStreet] = useState("");
  const [profileCity, setProfileCity] = useState("Pune");
  const [profileState, setProfileState] = useState("Maharashtra");
  const [profilePin, setProfilePin] = useState("");
  const [profileInstructions, setProfileInstructions] = useState("");
  const [profileBudget, setProfileBudget] = useState("");

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [trackedOrders, setTrackedOrders] = useState<Record<string, Order>>({});
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [simulatingOrderId, setSimulatingOrderId] = useState<string | null>(null);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [restaurantTotal, setRestaurantTotal] = useState(0);
  const [featuredRestaurants, setFeaturedRestaurants] = useState<
    FeaturedRestaurantSummary[]
  >([]);
  const [featuredLoading, setFeaturedLoading] = useState(false);
  const [restaurantSearch, setRestaurantSearch] = useState("");
  const [filterCity, setFilterCity] = useState("");
  const [filterCuisine, setFilterCuisine] = useState("");
  const [filterVegType, setFilterVegType] = useState("");
  const [filterJain, setFilterJain] = useState(false);
  const [filterPriceBand, setFilterPriceBand] = useState("");
  const [filterMaxPrice, setFilterMaxPrice] = useState("");
  const [filterMinRating, setFilterMinRating] = useState("");
  const [filterMaxEta, setFilterMaxEta] = useState("");
  const [filterOpenOnly, setFilterOpenOnly] = useState(false);
  const [restaurantLoading, setRestaurantLoading] = useState(false);
  const [restaurantError, setRestaurantError] = useState("");

  const [selectedRestaurant, setSelectedRestaurant] =
    useState<RestaurantMenu | null>(null);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [menuSearch, setMenuSearch] = useState("");
  const [menuVegType, setMenuVegType] = useState("");
  const [menuJain, setMenuJain] = useState(false);
  const [menuMaxSpice, setMenuMaxSpice] = useState("");
  const [menuMaxPrice, setMenuMaxPrice] = useState("");
  const [menuExcludedAllergens, setMenuExcludedAllergens] = useState<string[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState("");

  const [cart, setCart] = useState<Cart | null>(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState("");
  const [updatingItem, setUpdatingItem] = useState<string | null>(null);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);
  const [orderPreview, setOrderPreview] = useState<OrderPreviewData | null>(null);
  const [secondConfirmation, setSecondConfirmation] = useState<{
    confirmation_id: string;
    amount: number;
  } | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState("");

  const [navScrolled, setNavScrolled] = useState(false);
  const [heroParallax, setHeroParallax] = useState({ x: 0, y: 0 });
  const [cartPopKey, setCartPopKey] = useState(0);
  const reducedMotion = useReducedMotion();
  const conversationsInitialized = useRef(false);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const authEmailRef = useRef<HTMLInputElement>(null);

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 10;
    setHeroParallax({ x, y });
  };

  const [addCartMessage, setAddCartMessage] = useState<{
    dishId: string;
    text: string;
    isError: boolean;
  } | null>(null);

  // Subtle navbar elevation on scroll
  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Load 4 live featured restaurants for the editorial landing page
  useEffect(() => {
    let active = true;
    async function loadFeatured() {
      setFeaturedLoading(true);
      try {
        const res = await fetch(
          `${API_URL}/restaurants?page=1&limit=4&is_open=true&min_rating=4.2`
        );
        if (!res.ok) return;
        const json = await res.json();
        if (active && Array.isArray(json.data)) {
          setFeaturedRestaurants(json.data.slice(0, 4));
        }
      } catch {
        // Keep landing page calm if backend is temporarily offline.
      } finally {
        if (active) setFeaturedLoading(false);
      }
    }
    void loadFeatured();
    return () => {
      active = false;
    };
  }, []);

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

    void restoreSession();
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
          const createResponse = await fetch(`${API_URL}/chat/conversations`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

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
      } catch (err) {
        conversationsInitialized.current = false;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load conversations."
        );
      } finally {
        setConversationsLoading(false);
      }
    }

    void loadConversations();
  }, [token]);

  function toggleProfileAllergen(allergenId: string) {
    setProfileAllergens((prev) =>
      prev.includes(allergenId)
        ? prev.filter((item) => item !== allergenId)
        : [...prev, allergenId]
    );
  }

  function parseStructuredAddress(raw: string, fallbackCity: string) {
    if (!raw) {
      setProfileHouse("");
      setProfileStreet("");
      setProfileCity(fallbackCity);
      setProfileState("");
      setProfilePin("");
      setProfileInstructions("");
      return;
    }
    const [addrMain, instrPart] = raw.split(/\s*\|\s*Instructions:\s*/i);
    setProfileInstructions(instrPart?.trim() ?? "");
    const parts = addrMain.split(",").map((p) => p.trim()).filter(Boolean);
    setProfileHouse(parts[0] ?? "");
    setProfileStreet(parts[1] ?? "");
    setProfileCity(parts[2] ?? fallbackCity);
    const statePin = parts[3] ?? "";
    const pinMatch = statePin.match(/(\d{6})/);
    if (pinMatch) {
      setProfilePin(pinMatch[1]);
      setProfileState(statePin.replace(pinMatch[1], "").replace(/[-\s]+$/, "").trim());
    } else {
      setProfileState(statePin);
      setProfilePin(parts[4] ?? "");
    }
  }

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
        Array.isArray(profile.allergens) ? profile.allergens : []
      );
      setProfileCity(profile.city || "Pune");
      setProfileBudget(profile.budget?.toString() || "");
      parseStructuredAddress(profile.address || "", profile.city || "Pune");
    } catch (err) {
      setProfileMessage(
        err instanceof Error ? err.message : "Unable to load profile."
      );
    } finally {
      setProfileLoading(false);
    }
  }

  async function saveProfile() {
    if (!token) return;

    const cityTrimmed = profileCity.trim();
    const houseTrimmed = profileHouse.trim();
    const streetTrimmed = profileStreet.trim();
    const stateTrimmed = profileState.trim();
    const pinTrimmed = profilePin.trim();
    const instrTrimmed = profileInstructions.trim();

    if (!houseTrimmed || !streetTrimmed || !cityTrimmed) {
      setProfileMessage(
        "Please enter house/flat number, street or area, and city."
      );
      return;
    }

    if (pinTrimmed && !/^\d{6}$/.test(pinTrimmed)) {
      setProfileMessage("PIN code should be a 6-digit number.");
      return;
    }

    const formattedStatePin = [stateTrimmed, pinTrimmed].filter(Boolean).join(" - ");
    const baseAddress = [houseTrimmed, streetTrimmed, cityTrimmed, formattedStatePin]
      .filter(Boolean)
      .join(", ");
    const fullAddress = instrTrimmed
      ? `${baseAddress} | Instructions: ${instrTrimmed}`
      : baseAddress;

    setProfileSaving(true);
    setProfileMessage("");

    try {
      const payload = {
        diet: profileDiet,
        allergens: profileAllergens,
        city: cityTrimmed,
        ...(profileBudget.trim() ? { budget: Number(profileBudget) } : {}),
        address: fullAddress,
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
    } catch (err) {
      setProfileMessage(
        err instanceof Error ? err.message : "Unable to save profile."
      );
    } finally {
      setProfileSaving(false);
    }
  }

  function stopVoiceActivity() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors on inactive recognition instances.
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript("");
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }

  function speakAssistantText(rawText: string, lang: "en-IN" | "hi-IN") {
    if (!("speechSynthesis" in window)) return;
    const cleanText = rawText
      .replace(/[*_`#>-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleanText) return;

    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang;
    utterance.rate = 1;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())
      );
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }

  useEffect(() => {
    return () => {
      stopVoiceActivity();
    };
  }, []);

  function handleLogout() {
    localStorage.removeItem("twiggy_token");
    stopVoiceActivity();
    setToken("");
    setUserName("");
    setChatHistory([]);
    setReply("");
    setMessage("");
    setError("");
    setOrderPreview(null);
    setSecondConfirmation(null);
    setCheckoutMessage("");
    setPage("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function ensureConversationId(): Promise<string> {
    if (conversationId) return conversationId;
    const res = await fetch(`${API_URL}/chat/conversations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok || !data.data?.id) {
      throw new Error(data.message || "Unable to start a conversation.");
    }
    const newId = data.data.id as string;
    setConversationId(newId);
    setConversations((prev) => [data.data, ...prev]);
    return newId;
  }

  async function sendMessage(voiceMessage?: string, speakResponse = false) {
    const currentMessage = (voiceMessage ?? message).trim();

    if (!currentMessage || loading || !token) return;

    setLoading(true);
    setError("");
    setReply("");

    try {
      const activeConvId = await ensureConversationId();

      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: currentMessage,
          conversationId: activeConvId,
          history: chatHistory.slice(-20),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to get a reply");
      }

      const assistantReply = data.data.reply;

      setReply(assistantReply);

      if (speakResponse) {
        speakAssistantText(assistantReply, voiceLang);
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
  setInterimTranscript("");

  if (isListening) {
    stopVoiceActivity();
    return;
  }

  const speechWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

  const SpeechRecognitionAPI =
    speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

  if (!SpeechRecognitionAPI) {
    setVoiceError(
      "Voice recognition is not supported in this browser. Please use Google Chrome or Edge."
    );
    return;
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }

  const recognition = new SpeechRecognitionAPI();
  recognitionRef.current = recognition;

  recognition.lang = voiceLang;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const results = Array.from(event.results);

    const finalTranscript = results
      .filter((result) => result.isFinal)
      .map((result) => result[0]?.transcript ?? "")
      .join(" ")
      .trim();

    const liveTranscript = results
      .map((result) => result[0]?.transcript ?? "")
      .join(" ")
      .trim();

    setInterimTranscript(liveTranscript);

    if (finalTranscript) {
      setIsListening(false);
      setInterimTranscript("");
      recognitionRef.current = null;

      setMessage(finalTranscript);
      setIsVoiceMessage(true);

      void sendMessage(finalTranscript, true);
    }
  };

  recognition.onerror = (event) => {
    setIsListening(false);
    setInterimTranscript("");

    if (recognitionRef.current === recognition) {
      recognitionRef.current = null;
    }

    const friendlyErrors: Record<string, string> = {
      "not-allowed":
        "Microphone access was blocked. Please allow microphone permission in your browser settings.",
      "service-not-allowed":
        "Speech service is blocked. Please use Chrome over localhost or HTTPS.",
      "no-speech":
        "I couldn't hear you. Tap Speak and try again, speaking clearly near your microphone.",
      "audio-capture":
        "No microphone was found. Check your microphone connection.",
      network:
        "Network error while transcribing speech. Check your internet connection.",
      aborted: "",
    };

    const friendly =
      friendlyErrors[event.error] ?? `Microphone error: ${event.error}`;

    if (friendly) {
      setVoiceError(friendly);
    }
  };

  recognition.onend = () => {
    setIsListening(false);
    setInterimTranscript("");

    if (recognitionRef.current === recognition) {
      recognitionRef.current = null;
    }
  };

  try {
    setIsListening(true);
    recognition.start();
  } catch {
    setIsListening(false);
    setInterimTranscript("");
    recognitionRef.current = null;
    setVoiceError("Unable to start microphone. Please try again.");
  }
}

  async function loadRestaurants(
    searchOverride?: string,
    overrides?: {
      city?: string;
      cuisine?: string;
      veg_type?: string;
      jain_friendly?: boolean;
      price_band?: string;
      max_price?: string;
      min_rating?: string;
      max_eta?: string;
      is_open?: boolean;
    }
  ) {
    const activeSearch = searchOverride ?? restaurantSearch;
    const cityVal = overrides?.city ?? filterCity;
    const cuisineVal = overrides?.cuisine ?? filterCuisine;
    const vegVal = overrides?.veg_type ?? filterVegType;
    const jainVal = overrides?.jain_friendly ?? filterJain;
    const priceBandVal = overrides?.price_band ?? filterPriceBand;
    const maxPriceVal = overrides?.max_price ?? filterMaxPrice;
    const minRatingVal = overrides?.min_rating ?? filterMinRating;
    const maxEtaVal = overrides?.max_eta ?? filterMaxEta;
    const openOnlyVal = overrides?.is_open ?? filterOpenOnly;

    setPage("restaurants");
    setSelectedRestaurant(null);
    setSelectedRestaurantId(null);
    setMenuError("");
    if (searchOverride !== undefined) {
      setRestaurantSearch(searchOverride);
    }
    setRestaurantLoading(true);
    setRestaurantError("");
    window.scrollTo({ top: 0, behavior: "smooth" });

    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "120",
      });

      if (activeSearch.trim()) params.set("search", activeSearch.trim());
      if (cityVal) params.set("city", cityVal);
      if (cuisineVal) params.set("cuisine", cuisineVal);
      if (vegVal) params.set("veg_type", vegVal);
      if (jainVal) params.set("jain_friendly", "true");
      if (priceBandVal) params.set("price_band", priceBandVal);
      if (maxPriceVal) params.set("max_price", maxPriceVal);
      if (minRatingVal) params.set("min_rating", minRatingVal);
      if (maxEtaVal) params.set("max_eta", maxEtaVal);
      if (openOnlyVal) params.set("is_open", "true");

      const response = await fetch(
        `${API_URL}/restaurants?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to load restaurants");
      }

      setRestaurants(data.data);
      setRestaurantTotal(data.pagination?.total ?? data.data.length);
    } catch (err) {
      setRestaurantError(
        err instanceof Error ? err.message : "Unable to load restaurants"
      );
    } finally {
      setRestaurantLoading(false);
    }
  }

  function clearRestaurantFilters() {
    setRestaurantSearch("");
    setFilterCity("");
    setFilterCuisine("");
    setFilterVegType("");
    setFilterJain(false);
    setFilterPriceBand("");
    setFilterMaxPrice("");
    setFilterMinRating("");
    setFilterMaxEta("");
    setFilterOpenOnly(false);
    void loadRestaurants("", {
      city: "",
      cuisine: "",
      veg_type: "",
      jain_friendly: false,
      price_band: "",
      max_price: "",
      min_rating: "",
      max_eta: "",
      is_open: false,
    });
  }

  async function loadRestaurantMenu(
    restaurantId: string,
    overrides?: {
      search?: string;
      veg_type?: string;
      jain_friendly?: boolean;
      max_spice?: string;
      max_price?: string;
      exclude_allergen?: string[];
    }
  ) {
    const searchVal = overrides?.search ?? menuSearch;
    const vegVal = overrides?.veg_type ?? menuVegType;
    const jainVal = overrides?.jain_friendly ?? menuJain;
    const spiceVal = overrides?.max_spice ?? menuMaxSpice;
    const priceVal = overrides?.max_price ?? menuMaxPrice;
    const excludedVal = overrides?.exclude_allergen ?? menuExcludedAllergens;

    setPage("restaurants");
    setSelectedRestaurantId(restaurantId);
    setMenuLoading(true);
    setMenuError("");
    if (!overrides) {
      setSelectedRestaurant(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    try {
      const params = new URLSearchParams();
      if (searchVal.trim()) params.set("search", searchVal.trim());
      if (vegVal) params.set("veg_type", vegVal);
      if (jainVal) params.set("jain_friendly", "true");
      if (spiceVal !== "") params.set("max_spice", spiceVal);
      if (priceVal) params.set("max_price", priceVal);
      if (excludedVal.length > 0) {
        params.set("exclude_allergen", excludedVal.join(","));
      }
      const qs = params.toString();

      const response = await fetch(
        `${API_URL}/restaurants/${restaurantId}/menu${qs ? `?${qs}` : ""}`,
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
    window.scrollTo({ top: 0, behavior: "smooth" });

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
    window.scrollTo({ top: 0, behavior: "smooth" });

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

  async function simulateNextOrderStatus(orderId: string) {
    setSimulatingOrderId(orderId);
    setOrdersError("");
    try {
      const response = await fetch(`${API_URL}/orders/${orderId}/simulate-status`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to simulate next status");
      }
      const updatedOrder: Order = data.data;
      setTrackedOrders((prev) => ({ ...prev, [orderId]: updatedOrder }));
      setOrders((prev) =>
        prev.map((o) =>
          o.order_id === orderId ? { ...o, status: updatedOrder.status } : o
        )
      );
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : "Unable to update order status"
      );
    } finally {
      setSimulatingOrderId(null);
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
      setCartPopKey((prev) => prev + 1);
      setAddCartMessage({
        dishId,
        text: "Added to cart successfully",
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function backToRestaurants() {
    setSelectedRestaurant(null);
    setMenuError("");
  }

  function handleTalkToTwiggy(prompt?: string) {
    setPage("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (token) {
      if (prompt) {
        setMessage(prompt);
        setIsVoiceMessage(false);
      }
      window.setTimeout(() => chatInputRef.current?.focus(), 300);
    } else {
      window.setTimeout(() => authEmailRef.current?.focus(), 300);
    }
  }

  async function handlePreviewOrder() {
    if (!token || checkoutBusy) return;
    setCheckoutBusy(true);
    setCartError("");
    setCheckoutMessage("");
    setSecondConfirmation(null);

    try {
      const response = await fetch(`${API_URL}/orders/preview`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to preview order");
      }
      setOrderPreview(data.data);
    } catch (err) {
      setCartError(
        err instanceof Error ? err.message : "Unable to preview order"
      );
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function handlePlaceConfirmedOrder() {
    if (!token || !orderPreview || checkoutBusy) return;
    setCheckoutBusy(true);
    setCartError("");

    try {
      const payload = {
        confirmation_id: orderPreview.confirmation.confirmation_id,
        ...(secondConfirmation
          ? { second_confirmation_id: secondConfirmation.confirmation_id }
          : {}),
      };
      const response = await fetch(`${API_URL}/orders/place`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || "Unable to place order");
      }

      if (data.data?.requires_second_confirmation) {
        setSecondConfirmation({
          confirmation_id: data.data.second_confirmation.confirmation_id,
          amount: data.data.amount,
        });
        setCheckoutMessage(
          `Order exceeds ₹2,000 (₹${data.data.amount}). Please confirm a second time to place it.`
        );
        return;
      }

      setOrderPreview(null);
      setSecondConfirmation(null);
      setCart(null);
      setCheckoutMessage(
        `Order ${data.data.order.id} placed successfully!`
      );
      await loadOrderHistory();
    } catch (err) {
      setCartError(
        err instanceof Error ? err.message : "Unable to place order"
      );
    } finally {
      setCheckoutBusy(false);
    }
  }

  function handleStartVoiceFromLanding() {
    setPage("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (token) {
      window.setTimeout(() => startVoiceInput(), 350);
    } else {
      window.setTimeout(() => authEmailRef.current?.focus(), 300);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="app">
      <ScrollProgressBar />

      <header className={navScrolled ? "navbar navbar-scrolled" : "navbar"}>
        <motion.button
          className="brand"
          onClick={openHome}
          whileTap={reducedMotion ? undefined : { scale: 0.96 }}
        >
          <TwiggyLogo size={38} />
          <span>Twiggy Genie</span>
        </motion.button>

        <div className="navbar-right">
          {token ? (
            <nav className="nav-links" aria-label="Primary navigation">
              {[
                { key: "home", label: "Home", onClick: openHome, disabled: false },
                {
                  key: "restaurants",
                  label: "Restaurants",
                  onClick: () => void loadRestaurants(),
                  disabled: restaurantLoading,
                },
                {
                  key: "cart",
                  label: "Cart",
                  onClick: () => void loadCart(),
                  disabled: cartLoading,
                },
                {
                  key: "orders",
                  label: "Orders",
                  onClick: () => void loadOrderHistory(),
                  disabled: ordersLoading,
                },
                {
                  key: "profile",
                  label: "Profile",
                  onClick: () => {
                    setPage("profile");
                    void loadProfile();
                  },
                  disabled: false,
                },
              ].map((tab) => {
                const isActive = page === tab.key;
                return (
                  <button
                    key={tab.key}
                    className={isActive ? "nav-link nav-link-motion active" : "nav-link nav-link-motion"}
                    onClick={tab.onClick}
                    disabled={tab.disabled}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="active-nav-pill"
                        className="nav-active-pill"
                        transition={SPRING_SNAPPY}
                      />
                    )}
                    <span className="nav-link-label">
                      {tab.label}
                      {tab.key === "cart" && cart && cart.item_count > 0 && (
                        <motion.span
                          key={`cart-pop-${cartPopKey}-${cart.item_count}`}
                          className="cart-count"
                          initial={reducedMotion ? false : { scale: 0.5, opacity: 0.5 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={SPRING_SNAPPY}
                        >
                          {cart.item_count}
                        </motion.span>
                      )}
                    </span>
                  </button>
                );
              })}

              <button className="nav-link" onClick={handleLogout}>
                Logout
              </button>
            </nav>
          ) : (
            <nav className="nav-links" aria-label="Explore navigation">
              <a className="nav-link" href="#categories">
                Categories
              </a>
              <a className="nav-link" href="#popular-dishes">
                Dishes
              </a>
              <button
                className="nav-link"
                onClick={() => void loadRestaurants()}
              >
                Restaurants
              </button>
              <motion.button
                className="nav-link active"
                whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                onClick={() => handleTalkToTwiggy()}
              >
                Sign in
              </motion.button>
            </nav>
          )}
        </div>
      </header>

      <AnimatePresence mode="wait">
      {!token && page === "home" ? (
        <PageTransition pageKey="landing-guest">
          <main
            className="hero hero-auth-split"
            onPointerMove={handleHeroPointerMove}
            onPointerLeave={() => setHeroParallax({ x: 0, y: 0 })}
          >
            <motion.div
              className="hero-media-parallax"
              animate={
                reducedMotion
                  ? undefined
                  : { x: heroParallax.x * -0.8, y: heroParallax.y * -0.8 }
              }
              transition={{ type: "spring", stiffness: 120, damping: 24 }}
            >
              <HeroVideoLayer />
            </motion.div>
            <div className="hero-video-overlay" aria-hidden="true" />

            <div className="hero-content">
              <motion.p
                className="tagline"
                initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: EASE_CINEMATIC }}
              >
                TWIGGY GENIE · EST. 2026
              </motion.p>

              <HeroHeadline
                primaryLine="Crave it. Say it."
                accentLine="Eat it hot."
              />

              <motion.p
                className="description"
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.48, ease: EASE_CINEMATIC }}
              >
                Your cravings, one conversation away. Discover delicious food
                and order it effortlessly with Twiggy Genie.
              </motion.p>

              <motion.div
                className="hero-cta-row"
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.58, ease: EASE_CINEMATIC }}
              >
                <motion.button
                  type="button"
                  className="btn-primary-terracotta"
                  whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => void loadRestaurants()}
                >
                  Explore Restaurants
                </motion.button>
                <motion.button
                  type="button"
                  className="btn-outline-terracotta"
                  whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => handleTalkToTwiggy()}
                >
                  Talk to Twiggy
                </motion.button>
              </motion.div>
            </div>

            <div className="auth-panel">
                <div className="login-form">
                  <div className="login-form-header">
                    <h3>
                      {authMode === "login"
                        ? "Sign in to order"
                        : "Create your dining profile"}
                    </h3>
                    <p>
                      Save your dietary preferences, allergens, and delivery
                      address.
                    </p>
                  </div>

                  {authMode === "signup" && (
                    <>
                      <input
                        type="text"
                        placeholder="Full name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />

                      <div className="signup-grid">
                        <select
                          value={diet}
                          onChange={(e) => setDiet(e.target.value)}
                        >
                          <option value="veg">Vegetarian</option>
                          <option value="egg">Eggetarian</option>
                          <option value="nonveg">Non-vegetarian</option>
                          <option value="jain">Jain</option>
                        </select>

                        <input
                          type="text"
                          placeholder="City"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                        />
                      </div>

                      <div className="signup-grid">
                        <input
                          type="text"
                          placeholder="Allergies (comma separated)"
                          value={allergens}
                          onChange={(e) => setAllergens(e.target.value)}
                        />

                        <input
                          type="number"
                          placeholder="Budget (₹, optional)"
                          value={budget}
                          onChange={(e) => setBudget(e.target.value)}
                        />
                      </div>

                      <input
                        type="text"
                        placeholder="Delivery address (optional)"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </>
                  )}

                  <input
                    ref={authEmailRef}
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />

                  <div className="password-field">
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Password (minimum 8 characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && authMode === "login") {
                          void handleLogin();
                        }
                      }}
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
                    {authMode === "login"
                      ? "New to Twiggy?"
                      : "Already have an account?"}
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
          </main>

          <LandingSections
            featuredRestaurants={featuredRestaurants}
            featuredLoading={featuredLoading}
            isAuthenticated={false}
            isListening={isListening}
            isSpeaking={isSpeaking}
            onExploreRestaurants={(q) => void loadRestaurants(q ?? "")}
            onOpenRestaurantMenu={(id) => void loadRestaurantMenu(id)}
            onTalkToTwiggy={handleTalkToTwiggy}
            onStartVoiceOrder={handleStartVoiceFromLanding}
          />
          <Footer
            onExploreRestaurants={() => void loadRestaurants("")}
            onTalkToTwiggy={() => handleTalkToTwiggy()}
          />
        </PageTransition>
      ) : page === "home" ? (
        <PageTransition pageKey="landing-auth">
          <main
            className="hero"
            onPointerMove={handleHeroPointerMove}
            onPointerLeave={() => setHeroParallax({ x: 0, y: 0 })}
          >
            <motion.div
              className="hero-media-parallax"
              animate={
                reducedMotion
                  ? undefined
                  : { x: heroParallax.x * -0.8, y: heroParallax.y * -0.8 }
              }
              transition={{ type: "spring", stiffness: 120, damping: 24 }}
            >
              <HeroVideoLayer />
            </motion.div>
            <div className="hero-video-overlay" aria-hidden="true" />

            <div className="hero-content">
              <motion.span
                className="hero-greeting"
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, ease: EASE_CINEMATIC }}
              >
                Welcome back, {userName || "Guest"}
              </motion.span>

              <HeroHeadline
                primaryLine="Crave it. Say it."
                accentLine="Eat it hot."
              />

              <motion.p
                className="description"
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.45, ease: EASE_CINEMATIC }}
              >
                Your cravings, one conversation away. Discover delicious food
                and order it effortlessly with Twiggy Genie.
              </motion.p>

              <motion.div
                className="hero-cta-row"
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.54, ease: EASE_CINEMATIC }}
              >
                <motion.button
                  type="button"
                  className="btn-primary-terracotta"
                  whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => void loadRestaurants()}
                >
                  Explore Restaurants
                </motion.button>
                <motion.button
                  type="button"
                  className="btn-outline-terracotta"
                  whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => handleTalkToTwiggy()}
                >
                  Talk to Twiggy
                </motion.button>
              </motion.div>

              <div
                className={[
                  "chat-box",
                  isListening ? "chat-box-listening" : "",
                  isSpeaking ? "chat-box-speaking" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <input
                  ref={chatInputRef}
                  type="text"
                  placeholder={
                    voiceLang === "hi-IN"
                      ? "पुणे में जैन या वेज खाना ढूंढें..."
                      : "Find Jain-friendly restaurants or dishes..."
                  }
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (isVoiceMessage) setIsVoiceMessage(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void sendMessage(undefined, isVoiceMessage);
                    }
                  }}
                />

                <VoiceLangToggle
                  value={voiceLang}
                  disabled={isListening || loading}
                  onChange={setVoiceLang}
                />

                <VoiceAssistantButton
                  isListening={isListening}
                  isSpeaking={isSpeaking}
                  loading={loading}
                  onClick={startVoiceInput}
                />

                <motion.button
                  onClick={() => void sendMessage(undefined, isVoiceMessage)}
                  disabled={loading}
                  whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                >
                  {loading ? "Thinking..." : "Ask Twiggy ↗"}
                </motion.button>
              </div>

              {voiceError && <p className="error">{voiceError}</p>}

              <VoiceStatusPanel
                isListening={isListening}
                isSpeaking={isSpeaking}
                loading={loading}
                voiceLang={voiceLang}
                interimTranscript={interimTranscript}
                onStop={stopVoiceActivity}
              />

              {error && <p className="error">{error}</p>}

              {reply && (
                <div className="reply-box">
                  <strong>Twiggy Genie says:</strong>
                  <p>{reply}</p>
                </div>
              )}

              <button className="explore-cart-link" onClick={() => void loadCart()}>
                View your cart <span>→</span>
              </button>
            </div>
          </main>

          <LandingSections
            featuredRestaurants={featuredRestaurants}
            featuredLoading={featuredLoading}
            isAuthenticated={true}
            isListening={isListening}
            isSpeaking={isSpeaking}
            onExploreRestaurants={(q) => void loadRestaurants(q ?? "")}
            onOpenRestaurantMenu={(id) => void loadRestaurantMenu(id)}
            onTalkToTwiggy={handleTalkToTwiggy}
            onStartVoiceOrder={handleStartVoiceFromLanding}
          />
          <Footer
            onExploreRestaurants={() => void loadRestaurants("")}
            onTalkToTwiggy={() => handleTalkToTwiggy()}
          />
        </PageTransition>
      ) : page === "restaurants" ? (
        <PageTransition pageKey={selectedRestaurant ? `menu-${selectedRestaurant.restaurant.id}` : "restaurants-list"}>
          <main className="restaurants-page page-transition">
            {selectedRestaurant ? (
              <>
                <div className="restaurants-header">
                  <div>
                    <p className="tagline">EXPLORE THE MENU</p>
                    <h1>{selectedRestaurant.restaurant.name}</h1>

                    <p className="cart-subtitle">
                      {selectedRestaurant.restaurant.city} ·{" "}
                      {selectedRestaurant.restaurant.cuisine}
                    </p>

                    <p className="cart-subtitle">
                      {selectedRestaurant.restaurant.is_open
                        ? "Open now"
                        : "Currently closed"}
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
                  <span>Dietary profile:</span>
                  <strong>{selectedRestaurant.applied_profile.diet}</strong>
                  <span>· {selectedRestaurant.count} dishes available</span>
                  {selectedRestaurant.applied_profile.excluded_allergens.length > 0 && (
                    <span>
                      · Blocking allergens:{" "}
                      {selectedRestaurant.applied_profile.excluded_allergens.join(", ")}
                    </span>
                  )}
                </div>

                {/* Working menu filters */}
                <div className="filter-panel">
                  <div className="filter-grid">
                    <div className="filter-field">
                      <label htmlFor="menu-search">Search dishes</label>
                      <input
                        id="menu-search"
                        type="text"
                        placeholder="e.g. Dosa, Biryani..."
                        value={menuSearch}
                        onChange={(e) => setMenuSearch(e.target.value)}
                      />
                    </div>
                    <div className="filter-field">
                      <label htmlFor="menu-veg">Food type</label>
                      <select
                        id="menu-veg"
                        value={menuVegType}
                        onChange={(e) => setMenuVegType(e.target.value)}
                      >
                        <option value="">All allowed</option>
                        <option value="veg">Vegetarian</option>
                        <option value="egg">Egg</option>
                        <option value="nonveg">Non-veg</option>
                      </select>
                    </div>
                    <div className="filter-field">
                      <label htmlFor="menu-spice">Max spice (0–5)</label>
                      <select
                        id="menu-spice"
                        value={menuMaxSpice}
                        onChange={(e) => setMenuMaxSpice(e.target.value)}
                      >
                        <option value="">Any spice</option>
                        <option value="0">0 — Mildest</option>
                        <option value="1">≤ 1</option>
                        <option value="2">≤ 2</option>
                        <option value="3">≤ 3</option>
                        <option value="4">≤ 4</option>
                        <option value="5">≤ 5 — Fiery</option>
                      </select>
                    </div>
                    <div className="filter-field">
                      <label htmlFor="menu-price">Max price (₹)</label>
                      <input
                        id="menu-price"
                        type="number"
                        min={1}
                        placeholder="e.g. 350"
                        value={menuMaxPrice}
                        onChange={(e) => setMenuMaxPrice(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="allergen-picker">
                    <span className="allergen-picker-label">
                      Exclude extra allergens
                    </span>
                    <div className="allergen-chips">
                      {ALLERGEN_CHOICES.map((opt) => {
                        const selected = menuExcludedAllergens.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            className={`toggle-chip ${selected ? "selected" : ""}`}
                            onClick={() =>
                              setMenuExcludedAllergens((prev) =>
                                prev.includes(opt.id)
                                  ? prev.filter((a) => a !== opt.id)
                                  : [...prev, opt.id]
                              )
                            }
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="filter-toggles-row">
                    <button
                      type="button"
                      className={`toggle-chip ${menuJain ? "selected" : ""}`}
                      onClick={() => setMenuJain((v) => !v)}
                    >
                      Jain-friendly only
                    </button>
                    <div className="filter-toggle-group">
                      <button
                        type="button"
                        className="continue-button"
                        onClick={() => {
                          setMenuSearch("");
                          setMenuVegType("");
                          setMenuJain(false);
                          setMenuMaxSpice("");
                          setMenuMaxPrice("");
                          setMenuExcludedAllergens([]);
                          if (selectedRestaurantId) {
                            void loadRestaurantMenu(selectedRestaurantId, {
                              search: "",
                              veg_type: "",
                              jain_friendly: false,
                              max_spice: "",
                              max_price: "",
                              exclude_allergen: [],
                            });
                          }
                        }}
                      >
                        Clear filters
                      </button>
                      <button
                        type="button"
                        className="btn-primary-terracotta"
                        disabled={menuLoading}
                        onClick={() =>
                          selectedRestaurantId &&
                          void loadRestaurantMenu(selectedRestaurantId, {})
                        }
                      >
                        {menuLoading ? "Filtering..." : "Apply menu filters"}
                      </button>
                    </div>
                  </div>
                </div>

                {menuError && <p className="error">{menuError}</p>}

                {selectedRestaurant.dishes.length === 0 ? (
                  <div className="empty-cart">
                    <img
                      src={FOOD_IMAGES.heroPoster}
                      alt="Empty menu"
                      className="empty-cart-photo"
                    />
                    <h2>No dishes available</h2>
                    <p>
                      No dishes match your current dietary preferences and
                      restrictions.
                    </p>
                  </div>
                ) : (
                  <div className="restaurant-grid menu-grid">
                    {selectedRestaurant.dishes.map((dish, dishIdx) => {
                      const hasConflict =
                        addCartMessage?.dishId === dish.id && addCartMessage.isError;
                      const isAdded =
                        addCartMessage?.dishId === dish.id && !addCartMessage.isError;

                      return (
                      <TiltCard3D
                        as="article"
                        className={`restaurant-card dish-card ${hasConflict ? "dish-card-conflict" : ""}`}
                        key={dish.id}
                        maxTilt={4}
                        delay={Math.min(dishIdx * 65, 520)}
                        immediate={true}
                        shake={hasConflict}
                      >
                        <div className="restaurant-card-media">
                          <img
                            src={getDishImage(
                              dish.id,
                              dish.name,
                              selectedRestaurant.restaurant.cuisine
                            )}
                            alt={dish.name}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src = FOOD_IMAGES.heroPoster;
                            }}
                          />
                          <div className="card-media-overlay" aria-hidden="true" />
                          <span
                            className={
                              dish.veg_type === "nonveg"
                                ? "restaurant-status closed"
                                : "restaurant-status open"
                            }
                          >
                            {dish.veg_type === "nonveg"
                              ? "Non-veg"
                              : dish.veg_type}
                          </span>
                        </div>

                        <div className="restaurant-card-content">
                          <h2>{dish.name}</h2>

                          <div className="restaurant-meta">
                            <span>★ {dish.rating}</span>
                            <span>Spice {dish.spice_level}/5</span>
                          </div>

                          <div className="restaurant-meta">
                            <span>{dish.prep_minutes} min</span>
                            <strong className="price-figure">
                              ₹{Number(dish.price).toFixed(0)}
                            </strong>
                          </div>

                          <p className="dish-count">
                            {dish.jain_friendly
                              ? "Jain friendly"
                              : "Regular preparation"}
                          </p>

                          {dish.allergens.length > 0 && (
                            <p
                              className={`restaurant-description ${
                                hasConflict ? "allergen-conflict-highlight" : ""
                              }`}
                            >
                              Allergens: {dish.allergens.join(", ")}
                            </p>
                          )}

                          <motion.button
                            className={`view-menu-button ${isAdded ? "btn-added-success" : ""}`}
                            whileTap={reducedMotion ? undefined : { scale: 0.94 }}
                            transition={SPRING_SNAPPY}
                            onClick={() => void addDishToCart(dish.id)}
                            disabled={addingDishId !== null}
                          >
                            {addingDishId === dish.id
                              ? "Adding..."
                              : isAdded
                                ? "✓ Added"
                                : "Add to cart +"}
                          </motion.button>

                          {addCartMessage?.dishId === dish.id && (
                            <motion.p
                              initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              className={
                                addCartMessage.isError ? "error" : "dish-count"
                              }
                            >
                              {addCartMessage.text}
                            </motion.p>
                          )}
                        </div>
                      </TiltCard3D>
                      );
                    })}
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
                      120 curated kitchens across Bengaluru, Mumbai, Delhi,
                      Hyderabad, Chennai, and Pune.
                    </p>
                  </div>

                  <button className="continue-button" onClick={openHome}>
                    ← Back home
                  </button>
                </div>

                <div className="restaurant-search">
                  <input
                    type="text"
                    placeholder="Search restaurants, cuisines, or cities..."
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

                {/* Working restaurant filters */}
                <div className="filter-panel">
                  <div className="filter-grid">
                    <div className="filter-field">
                      <label htmlFor="rf-city">City</label>
                      <select
                        id="rf-city"
                        value={filterCity}
                        onChange={(e) => setFilterCity(e.target.value)}
                      >
                        <option value="">All cities</option>
                        {CITY_CHOICES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="filter-field">
                      <label htmlFor="rf-cuisine">Cuisine</label>
                      <select
                        id="rf-cuisine"
                        value={filterCuisine}
                        onChange={(e) => setFilterCuisine(e.target.value)}
                      >
                        <option value="">All cuisines</option>
                        {CUISINE_CHOICES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="filter-field">
                      <label htmlFor="rf-veg">Serves</label>
                      <select
                        id="rf-veg"
                        value={filterVegType}
                        onChange={(e) => setFilterVegType(e.target.value)}
                      >
                        <option value="">All types</option>
                        <option value="veg">Vegetarian</option>
                        <option value="egg">Egg</option>
                        <option value="nonveg">Non-veg</option>
                      </select>
                    </div>
                    <div className="filter-field">
                      <label htmlFor="rf-price">Price band</label>
                      <select
                        id="rf-price"
                        value={filterPriceBand}
                        onChange={(e) => setFilterPriceBand(e.target.value)}
                      >
                        <option value="">Any price</option>
                        <option value="1">₹ Budget</option>
                        <option value="2">₹₹ Moderate</option>
                        <option value="3">₹₹₹ Premium</option>
                      </select>
                    </div>
                    <div className="filter-field">
                      <label htmlFor="rf-budget">Max dish ₹</label>
                      <input
                        id="rf-budget"
                        type="number"
                        min={1}
                        placeholder="e.g. 300"
                        value={filterMaxPrice}
                        onChange={(e) => setFilterMaxPrice(e.target.value)}
                      />
                    </div>
                    <div className="filter-field">
                      <label htmlFor="rf-rating">Min rating</label>
                      <select
                        id="rf-rating"
                        value={filterMinRating}
                        onChange={(e) => setFilterMinRating(e.target.value)}
                      >
                        <option value="">Any rating</option>
                        <option value="3.5">3.5+</option>
                        <option value="4">4.0+</option>
                        <option value="4.5">4.5+</option>
                      </select>
                    </div>
                    <div className="filter-field">
                      <label htmlFor="rf-eta">Max ETA (min)</label>
                      <input
                        id="rf-eta"
                        type="number"
                        min={10}
                        max={180}
                        placeholder="e.g. 45"
                        value={filterMaxEta}
                        onChange={(e) => setFilterMaxEta(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="filter-toggles-row">
                    <div className="filter-toggle-group">
                      <button
                        type="button"
                        className={`toggle-chip ${filterOpenOnly ? "selected" : ""}`}
                        onClick={() => setFilterOpenOnly((v) => !v)}
                      >
                        Open now only
                      </button>
                      <button
                        type="button"
                        className={`toggle-chip ${filterJain ? "selected" : ""}`}
                        onClick={() => setFilterJain((v) => !v)}
                      >
                        Jain-friendly
                      </button>
                    </div>
                    <div className="filter-toggle-group">
                      <button
                        type="button"
                        className="continue-button"
                        onClick={clearRestaurantFilters}
                      >
                        Clear filters
                      </button>
                      <button
                        type="button"
                        className="btn-primary-terracotta"
                        disabled={restaurantLoading}
                        onClick={() => void loadRestaurants()}
                      >
                        {restaurantLoading ? "Filtering..." : "Apply filters"}
                      </button>
                    </div>
                  </div>
                </div>

                {restaurantLoading ? (
                  <div className="restaurant-grid" aria-busy="true">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="skeleton-card" />
                    ))}
                  </div>
                ) : restaurantError ? (
                  <p className="error restaurant-message">{restaurantError}</p>
                ) : restaurants.length === 0 ? (
                  <div className="empty-cart">
                    <img
                      src={FOOD_IMAGES.heroPoster}
                      alt="No restaurants found"
                      className="empty-cart-photo"
                    />
                    <h2>No restaurants found</h2>
                    <p>Try searching with another restaurant name or cuisine.</p>
                  </div>
                ) : (
                  <>
                    <p className="restaurant-results-count">
                      Showing {restaurants.length} of {restaurantTotal} restaurants
                    </p>

                    <div className="restaurant-grid">
                      {restaurants.map((restaurant, restIdx) => (
                        <TiltCard3D
                          as="article"
                          className="restaurant-card"
                          key={restaurant.id}
                          maxTilt={4}
                          delay={Math.min(restIdx * 55, 440)}
                          immediate={true}
                        >
                          <div className="restaurant-card-media">
                            <img
                              src={getRestaurantImage(
                                restaurant.id,
                                restaurant.name,
                                restaurant.cuisine
                              )}
                              alt={restaurant.name}
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.src = FOOD_IMAGES.heroPoster;
                              }}
                            />
                            <div className="card-media-overlay" aria-hidden="true">
                              <span className="overlay-cta-hint">
                                {token ? "Open menu →" : "Sign in to order →"}
                              </span>
                            </div>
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

                          <div className="restaurant-card-content">
                            <h2>{restaurant.name}</h2>

                            <p className="restaurant-description">
                              {restaurant.description}
                            </p>

                            <div className="restaurant-meta">
                              <span>{restaurant.city}</span>
                              <span>★ {restaurant.rating}</span>
                            </div>

                            <div className="restaurant-meta">
                              <span>{restaurant.cuisine}</span>
                              <span>{"₹".repeat(restaurant.price_band)}</span>
                            </div>

                            <p className="dish-count">
                              {restaurant.dish_count} dishes available
                              {restaurant.estimated_eta_minutes != null
                                ? ` · ~${restaurant.estimated_eta_minutes} min ETA`
                                : ""}
                            </p>

                            {restaurant.matching_dishes &&
                              restaurant.matching_dishes.length > 0 && (
                                <div className="matching-dishes-box">
                                  <span className="allergen-picker-label">
                                    Matching dishes
                                  </span>
                                  {restaurant.matching_dishes.map((md) => (
                                    <div key={md.id} className="matching-dish-row">
                                      <span>{md.name}</span>
                                      <strong>₹{md.price}</strong>
                                    </div>
                                  ))}
                                </div>
                              )}

                            <button
                              className="view-menu-button"
                              onClick={() =>
                                token
                                  ? void loadRestaurantMenu(restaurant.id)
                                  : handleTalkToTwiggy()
                              }
                              disabled={menuLoading}
                            >
                              {menuLoading
                                ? "Loading menu..."
                                : token
                                  ? "View menu →"
                                  : "Sign in to view menu →"}
                            </button>
                          </div>
                        </TiltCard3D>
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
          <Footer
            onExploreRestaurants={() => void loadRestaurants("")}
            onTalkToTwiggy={() => handleTalkToTwiggy()}
          />
        </PageTransition>
      ) : page === "orders" ? (
        <PageTransition pageKey="orders">
          <main className="cart-page page-transition">
            <div className="cart-heading">
              <div>
                <p className="tagline">YOUR FOOD JOURNEY</p>
                <h1>
                  Your <span>orders.</span>
                </h1>
                <p className="cart-subtitle">
                  Track your freshly prepared orders with Twiggy Genie.
                </p>
              </div>

              <button className="continue-button" onClick={openHome}>
                ← Back home
              </button>
            </div>

            {ordersLoading ? (
              <p className="cart-subtitle">Loading your orders...</p>
            ) : ordersError ? (
              <p className="error">{ordersError}</p>
            ) : orders.length === 0 ? (
              <div className="empty-cart">
                <img
                  src={FOOD_IMAGES.biryani}
                  alt="No orders yet"
                  className="empty-cart-photo"
                />
                <h2>No orders yet</h2>
                <p>Your placed orders will appear here.</p>
                <button onClick={() => void loadRestaurants()}>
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
                    <TiltCard3D
                      as="article"
                      className="restaurant-card"
                      key={order.order_id}
                      maxTilt={3}
                    >
                      <div className="order-card-inner">
                        <div className="restaurant-card-top">
                          <span className="cuisine-label">
                            {order.restaurant.city}
                          </span>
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

                        <p className="restaurant-description">
                          {order.delivery_address ||
                            "Delivery address unavailable"}
                          <br />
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
                          <div className="order-tracking-card">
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

                            <h3>
                              {tracked.restaurant?.name ?? order.restaurant.name}
                            </h3>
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
                                Waiting for confirmation before the kitchen
                                starts preparing.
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

                            <div className="restaurant-meta">
                              <strong>Total amount</strong>
                              <strong>₹{tracked.total_amount}</strong>
                            </div>

                            {(tracked.status === "CONFIRMED" ||
                              tracked.status === "PREPARING" ||
                              tracked.status === "OUT_FOR_DELIVERY") && (
                              <button
                                type="button"
                                className="simulate-btn"
                                disabled={simulatingOrderId === order.order_id}
                                onClick={() =>
                                  void simulateNextOrderStatus(order.order_id)
                                }
                              >
                                {simulatingOrderId === order.order_id
                                  ? "Updating..."
                                  : "Advance status (simulate) →"}
                              </button>
                            )}

                            <button
                              type="button"
                              className="remove-button"
                              onClick={() => hideOrderTracking(order.order_id)}
                            >
                              Hide tracking
                            </button>
                          </div>
                        )}
                      </div>
                    </TiltCard3D>
                  );
                })}
              </div>
            )}
          </main>
          <Footer
            onExploreRestaurants={() => void loadRestaurants("")}
            onTalkToTwiggy={() => handleTalkToTwiggy()}
          />
        </PageTransition>
      ) : page === "profile" ? (
        <PageTransition pageKey="profile">
          <main className="cart-page page-transition">
            <div className="cart-heading">
              <div>
                <p className="tagline">YOUR PERSONAL DETAILS</p>
                <h1>
                  Your <span>profile.</span>
                </h1>
                <p className="cart-subtitle">
                  Manage your food preferences, allergen guards, and delivery
                  address.
                </p>
              </div>

              <button className="continue-button" onClick={openHome}>
                ← Back home
              </button>
            </div>

            {profileLoading ? (
              <p className="cart-subtitle">Loading your profile...</p>
            ) : (
              <div className="login-form profile-card">
                <div className="signup-grid">
                  <div className="filter-field">
                    <label htmlFor="pf-diet">Dietary preference</label>
                    <select
                      id="pf-diet"
                      value={profileDiet}
                      onChange={(e) => setProfileDiet(e.target.value)}
                    >
                      <option value="veg">Vegetarian</option>
                      <option value="egg">Eggetarian</option>
                      <option value="nonveg">Non-vegetarian</option>
                      <option value="jain">Jain</option>
                    </select>
                  </div>

                  <div className="filter-field">
                    <label htmlFor="pf-budget">Default budget (₹)</label>
                    <input
                      id="pf-budget"
                      type="number"
                      min={1}
                      placeholder="e.g. 500"
                      value={profileBudget}
                      onChange={(e) => setProfileBudget(e.target.value)}
                    />
                  </div>
                </div>

                <div className="allergen-picker">
                  <span className="allergen-picker-label">
                    Allergy preferences (enforced by backend)
                  </span>
                  <div className="allergen-chips">
                    {ALLERGEN_CHOICES.map((opt) => {
                      const selected = profileAllergens.some(
                        (a) =>
                          a.toLowerCase() === opt.id ||
                          (opt.id === "peanuts" && a.toLowerCase() === "peanut") ||
                          (opt.id === "tree_nuts" && a.toLowerCase() === "tree_nut")
                      );
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`toggle-chip ${selected ? "selected" : ""}`}
                          aria-pressed={selected}
                          onClick={() => toggleProfileAllergen(opt.id)}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="signup-grid">
                  <input
                    placeholder="House / flat number"
                    value={profileHouse}
                    onChange={(e) => setProfileHouse(e.target.value)}
                  />
                  <input
                    placeholder="Street or area"
                    value={profileStreet}
                    onChange={(e) => setProfileStreet(e.target.value)}
                  />
                </div>

                <div className="signup-grid">
                  <input
                    placeholder="City"
                    value={profileCity}
                    onChange={(e) => setProfileCity(e.target.value)}
                  />
                  <input
                    placeholder="State"
                    value={profileState}
                    onChange={(e) => setProfileState(e.target.value)}
                  />
                </div>

                <div className="signup-grid">
                  <input
                    placeholder="PIN code (6 digits)"
                    maxLength={6}
                    value={profilePin}
                    onChange={(e) => setProfilePin(e.target.value)}
                  />
                  <input
                    placeholder="Delivery instructions (optional)"
                    value={profileInstructions}
                    onChange={(e) => setProfileInstructions(e.target.value)}
                  />
                </div>

                <button
                  onClick={() => void saveProfile()}
                  disabled={profileSaving}
                >
                  {profileSaving ? "Saving..." : "Save Profile"}
                </button>

                {profileMessage && (
                  <p className="dish-count">{profileMessage}</p>
                )}
              </div>
            )}
          </main>
          <Footer
            onExploreRestaurants={() => void loadRestaurants("")}
            onTalkToTwiggy={() => handleTalkToTwiggy()}
          />
        </PageTransition>
      ) : (
        <PageTransition pageKey="cart">
          <main className="cart-page page-transition">
            <div className="cart-heading">
              <div>
                <p className="tagline">YOUR FOOD, YOUR WAY</p>
                <h1>
                  Your <span>cart.</span>
                </h1>
                <p className="cart-subtitle">
                  Good food is just a confirmation away.
                </p>
              </div>

              <button className="continue-button" onClick={openHome}>
                ← Continue exploring
              </button>
            </div>

            {cartError && <p className="error">{cartError}</p>}

            {!cart ? (
              <div className="empty-cart">
                <img
                  src={FOOD_IMAGES.momos}
                  alt="Waiting cart"
                  className="empty-cart-photo"
                />
                <h2>Your cart is waiting</h2>
                <p>Let&apos;s find something delicious for you.</p>
                <button onClick={openHome}>Explore with Twiggy →</button>
              </div>
            ) : cart.items.length === 0 ? (
              <div className="empty-cart">
                <img
                  src={FOOD_IMAGES.pizza}
                  alt="Empty cart"
                  className="empty-cart-photo"
                />
                <h2>Your cart is empty</h2>
                <p>Looks like you haven&apos;t added anything yet.</p>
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
                      <div className="restaurant-strip-info">
                        <img
                          src={getFoodImage(cart.restaurant.name)}
                          alt={cart.restaurant.name}
                          className="restaurant-strip-thumb"
                        />
                        <div>
                          <strong>{cart.restaurant.name}</strong>
                          <p>{cart.restaurant.city}</p>
                        </div>
                      </div>

                      <span
                        className={
                          cart.restaurant.is_open
                            ? "restaurant-status open"
                            : "restaurant-status closed"
                        }
                      >
                        {cart.restaurant.is_open ? "Open" : "Closed"}
                      </span>
                    </div>
                  )}

                  <div className="cart-items">
                    <AnimatePresence initial={false}>
                    {cart.items.map((item) => (
                      <motion.article
                        className="cart-item"
                        key={item.id}
                        layout
                        initial={reducedMotion ? false : { opacity: 0, y: 14, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={reducedMotion ? undefined : { opacity: 0, x: -24, height: 0, paddingTop: 0, paddingBottom: 0, overflow: "hidden" }}
                        transition={{ duration: 0.28, ease: EASE_CINEMATIC }}
                      >
                        <div className="dish-image">
                          <img
                            src={getFoodImage(item.name)}
                            alt={item.name}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src = FOOD_IMAGES.heroPoster;
                            }}
                          />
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
                            <motion.button
                              whileTap={reducedMotion ? undefined : { scale: 0.86 }}
                              onClick={() =>
                                void changeQuantity(item, item.quantity - 1)
                              }
                              disabled={
                                item.quantity <= 1 || updatingItem === item.id
                              }
                              aria-label="Decrease quantity"
                            >
                              −
                            </motion.button>

                            <motion.span
                              key={`qty-${item.id}-${item.quantity}`}
                              initial={reducedMotion ? false : { scale: 1.35, opacity: 0.6 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={SPRING_SNAPPY}
                            >
                              {item.quantity}
                            </motion.span>

                            <motion.button
                              whileTap={reducedMotion ? undefined : { scale: 0.86 }}
                              onClick={() =>
                                void changeQuantity(item, item.quantity + 1)
                              }
                              disabled={
                                item.quantity >= 20 || updatingItem === item.id
                              }
                              aria-label="Increase quantity"
                            >
                              +
                            </motion.button>
                          </div>

                          <motion.strong
                            key={`sub-${item.id}-${item.subtotal}`}
                            initial={reducedMotion ? false : { opacity: 0.5, y: -3 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="item-subtotal"
                          >
                            ₹{Number(item.subtotal).toFixed(2)}
                          </motion.strong>
                        </div>
                      </motion.article>
                    ))}
                    </AnimatePresence>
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

                  <button
                    type="button"
                    className="summary-continue"
                    disabled={checkoutBusy}
                    onClick={() => void handlePreviewOrder()}
                  >
                    {checkoutBusy ? "Preparing preview..." : "Preview & Confirm Order →"}
                  </button>

                  <button
                    type="button"
                    className="simulate-btn"
                    onClick={() =>
                      handleTalkToTwiggy("Please preview and confirm my cart order")
                    }
                  >
                    Ask Twiggy to confirm via chat
                  </button>

                  {checkoutMessage && (
                    <p className="dish-count">{checkoutMessage}</p>
                  )}

                  <AnimatePresence>
                  {orderPreview && (
                    <motion.div
                      key="order-preview-panel"
                      className="order-tracking-card"
                      initial={reducedMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reducedMotion ? undefined : { opacity: 0, y: -10, scale: 0.97 }}
                      transition={SPRING_SNAPPY}
                    >
                      <p className="tagline" style={{ marginBottom: "8px" }}>
                        ORDER PREVIEW
                      </p>
                      <h3>{orderPreview.order.restaurant.name}</h3>
                      {orderPreview.order.items.map((pi) => (
                        <div className="restaurant-meta" key={pi.id}>
                          <span>
                            {pi.dish_name} × {pi.quantity}
                          </span>
                          <span>₹{pi.line_total}</span>
                        </div>
                      ))}
                      <div className="restaurant-meta">
                        <strong>Total</strong>
                        <strong>₹{orderPreview.order.total_amount}</strong>
                      </div>
                      <p className="dish-count">
                        ETA:{" "}
                        {orderPreview.order.estimated_eta_minutes != null
                          ? `${orderPreview.order.estimated_eta_minutes} minutes`
                          : "Calculating..."}
                        {orderPreview.order.delivery_address
                          ? ` · ${orderPreview.order.delivery_address}`
                          : ""}
                      </p>
                      <button
                        type="button"
                        className="view-menu-button"
                        disabled={checkoutBusy}
                        onClick={() => void handlePlaceConfirmedOrder()}
                      >
                        {checkoutBusy
                          ? "Placing order..."
                          : secondConfirmation
                            ? `Confirm High-Value Order (₹${secondConfirmation.amount})`
                            : "Confirm & Place Order"}
                      </button>
                      <button
                        type="button"
                        className="remove-button"
                        onClick={() => {
                          setOrderPreview(null);
                          setSecondConfirmation(null);
                          setCheckoutMessage("");
                        }}
                      >
                        Cancel preview
                      </button>
                    </motion.div>
                  )}
                  </AnimatePresence>
                </aside>
              </div>
            )}
          </main>
          <Footer
            onExploreRestaurants={() => void loadRestaurants("")}
            onTalkToTwiggy={() => handleTalkToTwiggy()}
          />
        </PageTransition>
      )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}

export default App;
