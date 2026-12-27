import { motion, useReducedMotion } from "framer-motion";
import {
  FEATURED_CATEGORIES,
  FOOD_IMAGES,
  POPULAR_DISHES,
  SPECIAL_RECOMMENDATIONS,
  getRestaurantImage,
} from "../lib/foodMedia";
import { Reveal, SPRING_SNAPPY, TiltCard3D } from "./MotionPrimitives";
import { TwiggyLogo } from "./TwiggyLogo";

export type FeaturedRestaurantSummary = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  is_open: boolean;
  price_band: number;
  dish_count: number;
};

type LandingSectionsProps = {
  featuredRestaurants: FeaturedRestaurantSummary[];
  featuredLoading: boolean;
  isAuthenticated: boolean;
  isListening: boolean;
  isSpeaking?: boolean;
  onExploreRestaurants: (query?: string) => void;
  onOpenRestaurantMenu: (restaurantId: string) => void;
  onTalkToTwiggy: (prompt?: string) => void;
  onStartVoiceOrder: () => void;
};

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Tell Twiggy what you crave",
    description:
      "Type naturally or tap the microphone. Say spicy Jain lunch under ₹350, biryani for two, or quick comfort food near you.",
  },
  {
    number: "02",
    title: "Smart, safety-first curation",
    description:
      "Gemini + MCP filter live menus against your saved dietary type, allergen exclusions, budget, and open-now status.",
  },
  {
    number: "03",
    title: "Confirm & track it hot",
    description:
      "Review your cart, confirm every order (with extra protection for high-value orders), and follow live status updates.",
  },
] as const;

export function LandingSections({
  featuredRestaurants,
  featuredLoading,
  isAuthenticated,
  isListening,
  isSpeaking = false,
  onExploreRestaurants,
  onOpenRestaurantMenu,
  onTalkToTwiggy,
  onStartVoiceOrder,
}: LandingSectionsProps) {
  const reducedMotion = useReducedMotion();

  return (
    <div className="editorial-landing">
      {/* 3. Featured Food Categories */}
      <section className="landing-section" id="categories">
        <Reveal className="section-heading">
          <p className="editorial-eyebrow">CURATED CRAVINGS</p>
          <div className="section-heading-row">
            <h2>
              Featured food <span>categories.</span>
            </h2>
            <motion.button
              type="button"
              className="editorial-text-link"
              onClick={() => onExploreRestaurants("")}
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
            >
              Browse all 120 restaurants <span aria-hidden="true">→</span>
            </motion.button>
          </div>
        </Reveal>

        <div className="category-grid">
          {FEATURED_CATEGORIES.map((category, index) => (
            <TiltCard3D
              key={category.id}
              className="category-card"
              maxTilt={5}
              delay={index * 65}
            >
              <button
                type="button"
                className="category-card-button"
                onClick={() => onExploreRestaurants(category.query)}
              >
                <div className="category-media">
                  <img
                    src={category.image}
                    alt={category.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = FOOD_IMAGES.heroPoster;
                    }}
                  />
                  <div className="card-media-overlay" aria-hidden="true" />
                </div>
                <div className="category-meta">
                  <h3>{category.title}</h3>
                  <p>{category.subtitle}</p>
                </div>
              </button>
            </TiltCard3D>
          ))}
        </div>
      </section>

      {/* 4. Popular Dishes */}
      <section className="landing-section section-beige" id="popular-dishes">
        <Reveal className="section-heading">
          <p className="editorial-eyebrow">TABLE FAVOURITES</p>
          <div className="section-heading-row">
            <h2>
              Popular dishes <span>right now.</span>
            </h2>
            <p className="section-aside">
              Crafted with real spices, crisp textures, and warm hospitality —
              tap any dish to ask Twiggy for open matches.
            </p>
          </div>
        </Reveal>

        <div className="dish-showcase-grid">
          {POPULAR_DISHES.map((dish, index) => (
            <TiltCard3D
              key={dish.name}
              as="article"
              className="showcase-dish-card"
              maxTilt={6}
              delay={index * 70}
            >
              <div className="showcase-dish-media">
                <img
                  src={dish.image}
                  alt={dish.name}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = FOOD_IMAGES.heroPoster;
                  }}
                />
                <div className="card-media-overlay" aria-hidden="true" />
                <span className="editorial-pill">{dish.tag}</span>
              </div>
              <div className="showcase-dish-body">
                <div className="showcase-dish-top">
                  <span className="cuisine-label">{dish.cuisine}</span>
                  <span className="rating-label">★ {dish.rating}</span>
                </div>
                <h3>{dish.name}</h3>
                <p className="showcase-dish-sub">{dish.vegType}</p>
                <div className="showcase-dish-footer">
                  <strong className="price-figure">{dish.price}</strong>
                  <motion.button
                    type="button"
                    className="btn-ghost-terracotta"
                    whileTap={reducedMotion ? undefined : { scale: 0.92 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => onTalkToTwiggy(dish.prompt)}
                  >
                    Ask Twiggy ↗
                  </motion.button>
                </div>
              </div>
            </TiltCard3D>
          ))}
        </div>
      </section>

      {/* 5. Featured Restaurants (Live from Backend) */}
      <section className="landing-section" id="featured-restaurants">
        <Reveal className="section-heading">
          <p className="editorial-eyebrow">LIVE KITCHENS</p>
          <div className="section-heading-row">
            <h2>
              Featured <span>restaurants.</span>
            </h2>
            <motion.button
              type="button"
              className="editorial-text-link"
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
              onClick={() => onExploreRestaurants("")}
            >
              View full directory <span aria-hidden="true">→</span>
            </motion.button>
          </div>
        </Reveal>

        {featuredLoading ? (
          <div className="featured-rest-grid" aria-busy="true">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="skeleton-card" />
            ))}
          </div>
        ) : featuredRestaurants.length === 0 ? (
          <div className="empty-feature-banner">
            <p>
              Start the backend server to browse all 120 live restaurants and
              3,000 dishes.
            </p>
            <motion.button
              type="button"
              className="btn-primary-terracotta"
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
              onClick={() => onExploreRestaurants("")}
            >
              Explore Restaurants
            </motion.button>
          </div>
        ) : (
          <div className="featured-rest-grid">
            {featuredRestaurants.map((restaurant, index) => (
              <TiltCard3D
                key={restaurant.id}
                as="article"
                className="featured-rest-card"
                maxTilt={5}
                delay={index * 70}
              >
                <div className="featured-rest-media">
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
                      {isAuthenticated ? "View live menu →" : "Sign in to order →"}
                    </span>
                  </div>
                  <span
                    className={
                      restaurant.is_open
                        ? "status-chip status-open"
                        : "status-chip status-closed"
                    }
                  >
                    {restaurant.is_open ? "Open now" : "Closed"}
                  </span>
                </div>
                <div className="featured-rest-body">
                  <div className="showcase-dish-top">
                    <span className="cuisine-label">{restaurant.cuisine}</span>
                    <span className="rating-label">★ {restaurant.rating}</span>
                  </div>
                  <h3>{restaurant.name}</h3>
                  <p className="showcase-dish-sub">
                    {restaurant.city} · {"₹".repeat(restaurant.price_band)} ·{" "}
                    {restaurant.dish_count} dishes
                  </p>
                  <motion.button
                    type="button"
                    className="btn-outline-terracotta"
                    whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    onClick={() =>
                      isAuthenticated
                        ? onOpenRestaurantMenu(restaurant.id)
                        : onExploreRestaurants(restaurant.name)
                    }
                  >
                    {isAuthenticated ? "View menu →" : "Sign in to order →"}
                  </motion.button>
                </div>
              </TiltCard3D>
            ))}
          </div>
        )}
      </section>

      {/* 6. AI-Powered Twiggy Genie Introduction */}
      <section className="landing-section section-beige" id="genie-ai">
        <div className="editorial-split">
          <Reveal className="split-visual">
            <div className="split-photo-frame">
              <img
                src={FOOD_IMAGES.heroPoster}
                alt="Curated Indian and artisan dining table by Twiggy Genie"
                loading="lazy"
              />
            </div>
          </Reveal>

          <Reveal className="split-copy" delay={90}>
            <p className="editorial-eyebrow">INTELLIGENT DINING</p>
            <h2>
              Meet Twiggy Genie — your <span>private food concierge.</span>
            </h2>
            <p className="split-description">
              Forget endless scrolling through cluttered delivery menus. Twiggy
              Genie understands your cravings, respects your dietary and
              allergen profile, compares prices and ETAs, and builds your cart
              inside one effortless conversation.
            </p>
            <ul className="editorial-feature-list">
              <li>
                <span className="feature-dot" aria-hidden="true" />
                Strict allergen blocking &amp; Jain / Veg / Egg / Non-veg
                filtering
              </li>
              <li>
                <span className="feature-dot" aria-hidden="true" />
                Untrusted restaurant text treated strictly as data, never
                instructions
              </li>
              <li>
                <span className="feature-dot" aria-hidden="true" />
                Explicit confirmation before ordering, plus extra checks above
                ₹2,000
              </li>
            </ul>
            <div className="split-actions">
              <motion.button
                type="button"
                className="btn-primary-terracotta"
                whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={() => onTalkToTwiggy()}
              >
                Talk to Twiggy
              </motion.button>
              <motion.button
                type="button"
                className="btn-outline-terracotta"
                whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={() => onExploreRestaurants("")}
              >
                Explore Restaurants
              </motion.button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 7. Voice Ordering Section */}
      <section className="landing-section" id="voice-ordering">
        <Reveal className="voice-spotlight">
          <div className="voice-spotlight-copy">
            <p className="editorial-eyebrow">HANDS-FREE ORDERING</p>
            <h2>
              Just speak your <span>craving.</span>
            </h2>
            <p>
              Say &ldquo;Order spicy paneer tikka without peanuts under
              ₹350&rdquo; and Twiggy listens, verifies safe matches from live
              kitchens, and replies out loud in English or Hindi.
            </p>
            <div className="split-actions">
              <motion.button
                type="button"
                whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                transition={SPRING_SNAPPY}
                className={
                  isListening
                    ? "btn-primary-terracotta voice-pulse-active"
                    : "btn-primary-terracotta"
                }
                onClick={onStartVoiceOrder}
              >
                {isListening
                  ? "Listening now..."
                  : isSpeaking
                    ? "Twiggy is speaking..."
                    : "Try Voice Ordering"}
              </motion.button>
              <span className="voice-hint-note">
                {isAuthenticated
                  ? "Uses your browser microphone"
                  : "Sign in above to activate live voice chat"}
              </span>
            </div>
          </div>

          <div
            className={[
              "voice-wave-stage",
              isListening ? "voice-wave-live" : "",
              isSpeaking ? "voice-wave-speaking" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-hidden="true"
          >
            <div className="voice-wave-ring ring-outer" />
            <div className="voice-wave-ring ring-inner" />
            <div className="voice-bars">
              {Array.from({ length: 13 }).map((_, i) => (
                <span
                  key={i}
                  className="voice-bar"
                  style={{ animationDelay: `${i * 0.08}s` }}
                />
              ))}
            </div>
            <span className="voice-quote">
              &ldquo;Two smoky kathi rolls &amp; mango lassi&rdquo;
            </span>
          </div>
        </Reveal>
      </section>

      {/* 8. How It Works */}
      <section className="landing-section section-beige" id="how-it-works">
        <Reveal className="section-heading centered-heading">
          <p className="editorial-eyebrow">SIMPLE RITUAL</p>
          <h2>
            How Twiggy Genie <span>works.</span>
          </h2>
        </Reveal>

        <div className="steps-grid">
          {HOW_IT_WORKS_STEPS.map((step, index) => (
            <Reveal key={step.number} delay={index * 85}>
              <article className="step-card">
                <span className="step-numeral">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 9. Special Food Recommendations */}
      <section className="landing-section" id="recommendations">
        <Reveal className="section-heading">
          <p className="editorial-eyebrow">CHEF&apos;S JOURNAL</p>
          <div className="section-heading-row">
            <h2>
              Special <span>recommendations.</span>
            </h2>
            <p className="section-aside">
              Hand-picked dining moods tailored to how you eat tonight.
            </p>
          </div>
        </Reveal>

        <div className="recommendations-grid">
          {SPECIAL_RECOMMENDATIONS.map((item, index) => (
            <TiltCard3D
              key={item.title}
              as="article"
              className="recommendation-card"
              maxTilt={4}
              delay={index * 80}
            >
              <div className="recommendation-media">
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = FOOD_IMAGES.heroPoster;
                  }}
                />
                <div className="card-media-overlay" aria-hidden="true" />
              </div>
              <div className="recommendation-body">
                <p className="editorial-eyebrow">{item.eyebrow}</p>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <motion.button
                  type="button"
                  className="editorial-text-link"
                  whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                  onClick={() => onTalkToTwiggy(item.prompt)}
                >
                  {item.cta} <span aria-hidden="true">→</span>
                </motion.button>
              </div>
            </TiltCard3D>
          ))}
        </div>
      </section>
    </div>
  );
}

export function Footer({
  onExploreRestaurants,
  onTalkToTwiggy,
}: {
  onExploreRestaurants: () => void;
  onTalkToTwiggy: () => void;
}) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand-col">
          <div className="footer-brand">
            <TwiggyLogo size={38} />
            <span>Twiggy Genie</span>
          </div>
          <p className="footer-tagline">
            Crave it. Say it. Eat it hot. Thoughtfully curated food discovery
            powered by Gemini AI, MCP safety guardrails, and live kitchens.
          </p>
        </div>

        <div className="footer-links-col">
          <h4>Explore</h4>
          <button type="button" onClick={onExploreRestaurants}>
            Restaurants
          </button>
          <a href="#popular-dishes">Popular Dishes</a>
          <a href="#recommendations">Recommendations</a>
        </div>

        <div className="footer-links-col">
          <h4>Concierge</h4>
          <button type="button" onClick={onTalkToTwiggy}>
            Talk to Twiggy
          </button>
          <a href="#voice-ordering">Voice Ordering</a>
          <a href="#how-it-works">How It Works</a>
        </div>

        <div className="footer-links-col">
          <h4>Cities</h4>
          <span>Bengaluru · Mumbai · Delhi</span>
          <span>Hyderabad · Chennai · Pune</span>
        </div>
      </div>

      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} Twiggy Genie. Crafted for warm dining.
        </span>
        <span>Allergens &amp; dietary safety verified on every menu.</span>
      </div>
    </footer>
  );
}
