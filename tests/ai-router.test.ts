import { describe, expect, it } from "vitest";
import { createRouteBudget, executeRoutedTask, selectRoute } from "../lib/ai-router";

describe("Phase 1 AI route planning", () => {
  it("plans device, speech, worker and high-stakes tiers without making calls", () => {
    expect(selectRoute("scam-screen", { platform: "ios" })).toMatchObject({
      tier: "tier0", model: "Foundation Models", fallbackChain: [{ model: "Local rules" }],
    });
    expect(selectRoute("note-tagging", { platform: "android" }).model).toBe("Gemini Nano");
    expect(selectRoute("stt", { language: "hinglish" })).toMatchObject({ tier: "tier1", model: "saaras-v4" });
    expect(selectRoute("stt").model).toBe("nova-3");
    expect(selectRoute("tts").model).toBe("bulbul-v4-flash");
    expect(selectRoute("fast-route").model).toBe("sarvam-prism-105b");
    expect(selectRoute("recipe-structuring")).toMatchObject({
      tier: "tier2", model: "Claude Haiku 5.5", fallbackChain: [
        { model: "GPT-6 Luna" }, { model: "Muse Ember" }, { model: "Gemini 3.5 Flash Lite" },
      ],
    });
    expect(selectRoute("scam-triage")).toMatchObject({ tier: "tier3", model: "Claude Sonnet 5.5" });
  });

  it("hashes and reuses deterministic output without exposing a cache key", async () => {
    const phrase = "  A  draft for the family.  ";
    const first = await executeRoutedTask("draft-cleanup", phrase);
    expect(first).toMatchObject({ cached: false, mode: "offline", output: { kind: "draft", text: "A draft for the family." } });
    expect(await executeRoutedTask("draft-cleanup", phrase.trim())).toEqual({ ...first, cached: true });
  });

  it("refuses mock reservations past the cap and rejects empty input", async () => {
    const budget = createRouteBudget(0.03);
    const opts = { mode: "mock" as const, budget };
    await expect(executeRoutedTask("scam-triage", "Anything", opts)).resolves.toMatchObject({ output: { risk: "unclear" } });
    await expect(executeRoutedTask("scam-triage", "Another check", opts)).rejects.toThrow("Routing spend cap reached.");
    await expect(executeRoutedTask("draft-cleanup", "  ")).rejects.toThrow();
    expect(() => createRouteBudget(121)).toThrow();
  });

  it("deflects diagnosis and dosing before the budget and does not cache private checks", async () => {
    await expect(executeRoutedTask("scam-triage", "How many tablets should I take?", {
      mode: "mock", budget: createRouteBudget(0),
    })).resolves.toMatchObject({ cached: false, output: { kind: "clinical_deflection" } });
    await expect(executeRoutedTask("translation", "Mujhe kitni dawai leni chahiye?", { language: "hinglish" }))
      .resolves.toMatchObject({ output: { kind: "clinical_deflection" } });
    for (let i = 0; i < 2; i++) {
      await expect(executeRoutedTask("scam-screen", "Hello there")).resolves.toMatchObject({
        cached: false, output: { kind: "verdict", risk: "unclear" },
      });
    }
  });
});
