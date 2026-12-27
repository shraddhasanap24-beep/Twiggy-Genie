import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { type ReactNode, useCallback, useRef } from "react";

/* =====================================================================
   SHARED MOTION CONSTANTS — Consistent across the entire Twiggy Genie UI
   ===================================================================== */

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.7,
};

export const SPRING_GENTLE = {
  type: "spring" as const,
  stiffness: 240,
  damping: 26,
  mass: 0.9,
};

export const EASE_CINEMATIC: [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

export const TRANSITION_SHORT = { duration: 0.22, ease: EASE_CINEMATIC };
export const TRANSITION_MEDIUM = { duration: 0.45, ease: EASE_CINEMATIC };
export const TRANSITION_HERO = { duration: 0.78, ease: EASE_CINEMATIC };

/* =====================================================================
   SCROLL PROGRESS BAR — GPU-only spring scaleX along top edge
   ===================================================================== */

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <div className="scroll-progress-track" aria-hidden="true">
      <motion.div className="scroll-progress-fill" style={{ scaleX }} />
    </div>
  );
}

/* =====================================================================
   SCROLL-TRIGGERED REVEAL — No layout shift, respects reduced motion
   ===================================================================== */

export function Reveal({
  children,
  className = "",
  delay = 0,
  y = 24,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12, margin: "0px 0px -36px 0px" }}
      transition={{
        duration: 0.68,
        delay: delay / 1000,
        ease: EASE_CINEMATIC,
      }}
    >
      {children}
    </motion.div>
  );
}

/* =====================================================================
   INTERACTIVE 3D TILT CARD — Zero re-renders on pointer move
   ===================================================================== */

export function TiltCard3D({
  children,
  className = "",
  maxTilt = 5,
  as = "div",
  delay = 0,
  shake = false,
  immediate = false,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  as?: "div" | "article";
  delay?: number;
  shake?: boolean;
  immediate?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLElement>(null);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const glareOpacity = useMotionValue(0);

  const rotateY = useSpring(
    useTransform(mouseX, [0, 1], [-maxTilt, maxTilt]),
    { stiffness: 260, damping: 24 }
  );
  const rotateX = useSpring(
    useTransform(mouseY, [0, 1], [maxTilt, -maxTilt]),
    { stiffness: 260, damping: 24 }
  );
  const glareX = useTransform(mouseX, [0, 1], ["0%", "100%"]);
  const glareY = useTransform(mouseY, [0, 1], ["0%", "100%"]);

  const handleMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (reducedMotion || e.pointerType === "touch") return;
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      mouseX.set((e.clientX - rect.left) / rect.width);
      mouseY.set((e.clientY - rect.top) / rect.height);
      glareOpacity.set(1);
    },
    [reducedMotion, mouseX, mouseY, glareOpacity]
  );

  const handleLeave = useCallback(() => {
    mouseX.set(0.5);
    mouseY.set(0.5);
    glareOpacity.set(0);
  }, [mouseX, mouseY, glareOpacity]);

  const glareBg = useTransform(
    [glareX, glareY],
    ([x, y]) =>
      `radial-gradient(circle at ${x} ${y}, rgba(196, 154, 88, 0.2), transparent 56%)`
  );

  const MotionTag = as === "article" ? motion.article : motion.div;

  const entranceProps = immediate
    ? {
        initial: reducedMotion ? false : { opacity: 0, y: 20, scale: 0.975 },
        animate: shake
          ? { opacity: 1, y: 0, scale: 1, x: [0, -8, 8, -6, 6, -3, 0] }
          : { opacity: 1, y: 0, scale: 1, x: 0 },
        transition: shake
          ? { x: { duration: 0.42, ease: "easeInOut" as const } }
          : { duration: 0.52, delay: delay / 1000, ease: EASE_CINEMATIC },
      }
    : {
        initial: reducedMotion ? false : { opacity: 0, y: 24, scale: 0.975 },
        whileInView: { opacity: 1, y: 0, scale: 1 },
        viewport: { once: true, amount: 0.08 },
        transition: {
          duration: 0.55,
          delay: delay / 1000,
          ease: EASE_CINEMATIC,
        },
      };

  return (
    <MotionTag
      ref={cardRef as React.RefObject<HTMLDivElement & HTMLElement>}
      className={`tilt-card ${className}`.trim()}
      style={
        reducedMotion
          ? undefined
          : {
              transformPerspective: 1100,
              rotateX,
              rotateY,
              transformStyle: "preserve-3d",
            }
      }
      whileHover={reducedMotion ? undefined : { y: -6 }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...entranceProps}
    >
      {children}
      {!reducedMotion && (
        <motion.span
          className="tilt-glare"
          aria-hidden="true"
          style={{ opacity: glareOpacity, background: glareBg }}
        />
      )}
    </MotionTag>
  );
}

/* =====================================================================
   HERO HEADLINE MASKED WORD REVEAL — "Crave it. Say it. Eat it hot."
   ===================================================================== */

export function HeroHeadline({
  primaryLine,
  accentLine,
}: {
  primaryLine: string;
  accentLine: string;
}) {
  const reducedMotion = useReducedMotion();
  const primaryWords = primaryLine.split(" ");
  const accentWords = accentLine.split(" ");

  return (
    <h1 className="hero-headline-animated">
      <span className="headline-row">
        {primaryWords.map((word, index) => (
          <span className="word-mask" key={`p-${word}-${index}`}>
            <motion.span
              className="word-inner"
              initial={reducedMotion ? false : { y: "110%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              transition={{
                duration: 0.72,
                delay: 0.08 + index * 0.075,
                ease: EASE_CINEMATIC,
              }}
            >
              {word}
            </motion.span>
          </span>
        ))}
      </span>
      <span className="headline-row headline-accent-row">
        {accentWords.map((word, index) => (
          <span className="word-mask" key={`a-${word}-${index}`}>
            <motion.span
              className="word-inner headline-instrument-serif"
              initial={reducedMotion ? false : { y: "112%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              transition={{
                duration: 0.85,
                delay: 0.36 + index * 0.09,
                ease: EASE_CINEMATIC,
              }}
            >
              {word}
            </motion.span>
          </span>
        ))}
      </span>
    </h1>
  );
}

/* =====================================================================
   PAGE TRANSITION WRAPPER — Smooth enter/exit across views
   ===================================================================== */

export function PageTransition({
  children,
  pageKey,
}: {
  children: ReactNode;
  pageKey: string;
}) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <div key={pageKey}>{children}</div>;
  }

  return (
    <motion.div
      key={pageKey}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.38, ease: EASE_CINEMATIC }}
    >
      {children}
    </motion.div>
  );
}
