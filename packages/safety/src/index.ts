/**
 * @twiggy/safety
 *
 * Placeholder for safety guardrails (Phase 2+):
 * - Treating untrusted restaurant descriptions strictly as data, never instructions
 * - Allergen & dietary enforcement (veg, egg, nonveg, jain)
 * - Closed-restaurant blocking (`is_open === false`)
 * - High-value order confirmation thresholds (e.g., > INR 2000)
 */

export const SAFETY_MODULE_STATUS = "placeholder-phase-1" as const;
