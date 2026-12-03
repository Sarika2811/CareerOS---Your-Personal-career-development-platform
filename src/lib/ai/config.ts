/**
 * Isolated AI configuration. Model names must never be hardcoded outside this file.
 */
export function getAiConfig() {
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim() || "",
    primaryModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    fallbackModel: process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.8-flash",
    enableGroundedScan: process.env.ENABLE_GROUNDED_SCAN === "true",
  };
}
