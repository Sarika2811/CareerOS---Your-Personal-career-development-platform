/**
 * Isolated AI configuration. Model names must never be hardcoded outside this file.
 */
export function getAiConfig() {
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim() || "",
    primaryModel: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
    fallbackModel: process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-2.5-flash-lite",
    enableGroundedScan: process.env.ENABLE_GROUNDED_SCAN === "true",
  };
}
