import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE_CINEMATIC, SPRING_SNAPPY } from "./MotionPrimitives";

type VoiceLang = "en-IN" | "hi-IN";

type VoiceAssistantButtonProps = {
  isListening: boolean;
  isSpeaking: boolean;
  loading: boolean;
  onClick: () => void;
};

/**
 * Interactive Speak / Stop microphone button with expanding crimson/terracotta
 * ripple rings while listening and a subtle breathing glow while speaking.
 * Strictly driven by real `isListening` and `isSpeaking` states.
 */
export function VoiceAssistantButton({
  isListening,
  isSpeaking,
  loading,
  onClick,
}: VoiceAssistantButtonProps) {
  const reducedMotion = useReducedMotion();

  return (
    <div className="voice-btn-shell">
      <AnimatePresence>
        {isListening && !reducedMotion && (
          <>
            <motion.span
              key="ripple-1"
              className="voice-ripple-ring"
              aria-hidden="true"
              initial={{ scale: 0.9, opacity: 0.72 }}
              animate={{ scale: 2.05, opacity: 0 }}
              exit={{ scale: 0.95, opacity: 0, transition: { duration: 0.2 } }}
              transition={{
                duration: 1.55,
                repeat: Infinity,
                ease: "easeOut",
              }}
            />
            <motion.span
              key="ripple-2"
              className="voice-ripple-ring ring-delay"
              aria-hidden="true"
              initial={{ scale: 0.9, opacity: 0.65 }}
              animate={{ scale: 2.25, opacity: 0 }}
              exit={{ scale: 0.95, opacity: 0, transition: { duration: 0.2 } }}
              transition={{
                duration: 1.55,
                delay: 0.52,
                repeat: Infinity,
                ease: "easeOut",
              }}
            />
          </>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={onClick}
        disabled={loading}
        aria-pressed={isListening}
        aria-label={isListening ? "Stop voice input" : "Start voice input"}
        className={[
          "voice-button",
          isListening ? "voice-button-listening" : "",
          isSpeaking ? "voice-button-speaking" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        whileTap={reducedMotion ? undefined : { scale: 0.94 }}
        whileHover={reducedMotion ? undefined : { scale: 1.03 }}
        transition={SPRING_SNAPPY}
      >
        <span className="voice-mic-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {isListening ? (
              <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
            ) : (
              <>
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
                <path d="M12 18v3" />
                <path d="M8 21h8" />
              </>
            )}
          </svg>
        </span>

        {isListening && !reducedMotion ? (
          <span className="voice-eq-five" aria-hidden="true">
            {[
              { max: 14, dur: 0.52, delay: 0 },
              { max: 20, dur: 0.44, delay: 0.1 },
              { max: 16, dur: 0.62, delay: 0.18 },
              { max: 22, dur: 0.48, delay: 0.06 },
              { max: 12, dur: 0.56, delay: 0.14 },
            ].map((bar, idx) => (
              <motion.span
                key={idx}
                className="voice-eq-bar"
                animate={{ height: [5, bar.max, 6] }}
                transition={{
                  duration: bar.dur,
                  delay: bar.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            ))}
          </span>
        ) : (
          <span>{isListening ? "Stop" : "Speak"}</span>
        )}
      </motion.button>
    </div>
  );
}

/**
 * Sliding shared-layout EN / HI voice language pill toggle.
 */
export function VoiceLangToggle({
  value,
  disabled,
  onChange,
}: {
  value: VoiceLang;
  disabled: boolean;
  onChange: (next: VoiceLang) => void;
}) {
  const options: Array<{ code: VoiceLang; label: string }> = [
    { code: "en-IN", label: "EN" },
    { code: "hi-IN", label: "HI" },
  ];

  return (
    <div
      className="voice-lang-segmented"
      role="group"
      aria-label="Voice language"
    >
      {options.map((opt) => {
        const active = value === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            className={`voice-lang-opt ${active ? "active" : ""}`}
            onClick={() => onChange(opt.code)}
          >
            {active && (
              <motion.span
                layoutId="voice-lang-active-pill"
                className="voice-lang-pill"
                transition={SPRING_SNAPPY}
              />
            )}
            <span className="voice-lang-text">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Live status banner showing Listening equalizer + character-fade transcript,
 * Processing shimmer state, or Speaking harmonic waveform with Stop control.
 */
export function VoiceStatusPanel({
  isListening,
  isSpeaking,
  loading,
  voiceLang,
  interimTranscript,
  onStop,
}: {
  isListening: boolean;
  isSpeaking: boolean;
  loading: boolean;
  voiceLang: VoiceLang;
  interimTranscript: string;
  onStop: () => void;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait">
      {isListening && (
        <motion.div
          key="voice-listening"
          className="voice-status-card voice-status-listening"
          initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.28, ease: EASE_CINEMATIC }}
          aria-live="polite"
        >
          <div className="voice-status-head">
            <span className="voice-live-dot" aria-hidden="true" />
            <span>
              Listening ({voiceLang === "hi-IN" ? "Hindi" : "English"}) — speak
              your craving
            </span>
          </div>
          {interimTranscript && (
            <motion.p
              key={interimTranscript.length > 0 ? "has-text" : "empty"}
              className="voice-transcript-text"
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.22 }}
            >
              <strong>Twiggy hears:</strong>{" "}
              {interimTranscript.split(" ").map((word, idx) => (
                <motion.span
                  key={`${word}-${idx}`}
                  className="transcript-word"
                  initial={reducedMotion ? false : { opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.25) }}
                >
                  {word}{" "}
                </motion.span>
              ))}
            </motion.p>
          )}
        </motion.div>
      )}

      {!isListening && loading && (
        <motion.div
          key="voice-processing"
          className="voice-status-card"
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: EASE_CINEMATIC }}
        >
          <div className="voice-status-head">
            <span className="voice-processing-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>Twiggy Genie is crafting safe recommendations...</span>
          </div>
        </motion.div>
      )}

      {!isListening && !loading && isSpeaking && (
        <motion.div
          key="voice-speaking"
          className="voice-status-card voice-status-speaking"
          initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.3, ease: EASE_CINEMATIC }}
        >
          <div className="voice-status-head">
            <div className="voice-speaking-wave" aria-hidden="true">
              {[0.55, 0.85, 1, 0.72, 0.95, 0.65, 0.45].map((scale, idx) => (
                <motion.span
                  key={idx}
                  animate={
                    reducedMotion
                      ? undefined
                      : { scaleY: [0.35, scale, 0.35], opacity: [0.55, 1, 0.55] }
                  }
                  transition={{
                    duration: 0.95 + (idx % 3) * 0.14,
                    delay: idx * 0.08,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              ))}
            </div>
            <span>Twiggy is speaking...</span>
          </div>
          <motion.button
            type="button"
            className="voice-stop-speaking-btn"
            onClick={onStop}
            whileTap={reducedMotion ? undefined : { scale: 0.94 }}
          >
            Stop speaking
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
