import { z } from "zod";
import { SPEND_CAP_USD } from "./config";

export type Task = "note-tagging" | "draft-cleanup" | "scam-screen" | "stt" | "tts" | "fast-route" |
  "recipe-structuring" | "story-follow-up" | "translation" | "scam-triage" | "orchestration";
type Tier = "tier0" | "tier1" | "tier2" | "tier3";
type Candidate = { tier: Tier; provider: string; model: string };
type RouteOptions = { language?: "en" | "hi" | "hinglish"; platform?: "ios" | "android" | "web" };
export type Route = Candidate & { fallbackChain: Candidate[]; reason: string };

const worker: Candidate[] = [
  { tier: "tier2", provider: "Anthropic", model: "Claude Haiku 5.5" },
  { tier: "tier2", provider: "OpenAI", model: "GPT-6 Luna" },
  { tier: "tier2", provider: "Meta", model: "Muse Ember" },
  { tier: "tier2", provider: "Google", model: "Gemini 3.5 Flash Lite" },
];
const frontier: Candidate[] = [
  { tier: "tier3", provider: "Anthropic", model: "Claude Sonnet 5.5" },
  { tier: "tier3", provider: "OpenAI", model: "GPT-6.2 Sol" },
];
const local: Candidate = { tier: "tier0", provider: "Nearer", model: "Local rules" };

export function selectRoute(task: Task, opts: RouteOptions = {}): Route {
  function plan(candidates: Candidate[], reason: string): Route {
    const [primary, ...fallbackChain] = candidates;
    return { ...primary, fallbackChain: fallbackChain.map(candidate => ({ ...candidate })), reason };
  }
  switch (task) {
    case "note-tagging":
    case "draft-cleanup":
    case "scam-screen":
      return plan(opts.platform === "ios"
        ? [{ tier: "tier0", provider: "Apple", model: "Foundation Models" }, local]
        : opts.platform === "android"
          ? [{ tier: "tier0", provider: "Google", model: "Gemini Nano" }, local]
          : [local], "Keep first-pass work on the device.");
    case "stt": {
      const indic: Candidate = { tier: "tier1", provider: "Sarvam", model: "saaras-v4" };
      const english: Candidate = { tier: "tier1", provider: "Deepgram", model: "nova-3" };
      return opts.language === "hi" || opts.language === "hinglish"
        ? plan([indic], "Indic and mixed-language speech.")
        : plan([english, indic], "Global English speech.");
    }
    case "tts":
      return plan([{ tier: "tier1", provider: "Sarvam", model: "bulbul-v4-flash" }], "Speech synthesis.");
    case "fast-route":
      return plan([{ tier: "tier1", provider: "Sarvam", model: "sarvam-prism-105b" }], "Low-latency classification.");
    case "recipe-structuring":
    case "story-follow-up":
    case "translation":
      return plan(worker, "Bounded structured text work.");
    case "scam-triage":
    case "orchestration":
      return plan(frontier, "High-stakes or multi-step work.");
  }
}

export const riskSchema = z.enum(["high_risk", "caution", "unclear"]);
const verdictSchema = z.object({ kind: z.literal("verdict"), risk: riskSchema, clinicalDisclaimer: z.string().min(1).optional() }).strict();
const safetySchema = z.union([
  verdictSchema,
  z.object({ kind: z.literal("clinical_deflection"), message: z.string().min(1) }).strict(),
]);
const outputSchema = z.union([
  safetySchema,
  z.object({ kind: z.literal("draft"), text: z.string().min(1) }).strict(),
  z.object({ kind: z.literal("unavailable") }).strict(),
]);
export const MAX_ROUTED_TEXT_LENGTH = 4000;
const inputSchema = z.string().trim().min(1).max(MAX_ROUTED_TEXT_LENGTH);
const clinical = /\b(?:diagnos\w*|dosage|doses?|how (?:much|many) .{0,64}(?:take|medicine|tablet|pills?|mg)|(?:should (?:i|we)|can i) .{0,35}(?:take|stop|start|change|increase|double) .{0,36}(?:medicine|tablet|pills?|mg|medication)|(?:dawai|dawa|goli|dava) .{0,30}(?:kitni|kitna|lun|loon)|(?:kitni|kitna) .{0,30}(?:dawai|dawa|goli|dava))\b|खुराक|निदान|कितनी\s+(?:दवा|गोली)|कौन सी\s+दवा/i;
const highRisk = [
  /digital arrest|डिजिटल अरेस्ट|डिजिटल गिरफ्तारी/i,
  /\b(?:police|cbi|ed|enforcement directorate|customs|officer|ncb)\b.{0,110}\b(?:parcel|arrest|warrant|custody|video call|fine|pay|payment|paise|pakda|case|transfer)\b/i,
  /\b(?:parcel|arrest|warrant|custody|fine|payment|paise|pakda)\b.{0,110}\b(?:police|cbi|ed|customs|officer)\b/i,
  /(?:पुलिस|सीबीआई|कस्टम|ईडी).{0,70}(?:पार्सल|गिरफ्तार|पैसे|हिरासत|वीडियो कॉल)|(?:पार्सल|गिरफ्तार|पैसे).{0,70}(?:पुलिस|सीबीआई|कस्टम|ईडी)/i,
  /\b(?:otp|one.time password|kyc)\b.{0,70}\b(?:urgent|today|now|expire\w*|block\w*|share|send|tell|batao|bhej\w*|do|update|verify)\b|\b(?:urgent|share|send|give|tell|batao|bhej\w*|update|verify)\b.{0,55}\b(?:otp|kyc)\b/i,
  /(?:ओटीपी|केवाईसी).{0,35}(?:भेजो|बताओ|आज|बंद)|(?:भेजो|बताओ).{0,35}(?:ओटीपी|केवाईसी)/,
  /\b(?:mom|dad|mum|mummy|maa|papa|beta|beti|son|daughter|brother|sister|accident|kidnap\w*|emergency|voice clone)\b.{0,110}\b(?:send money|transfer|pay|paise|paisa|upi|wire money)\b|\b(?:send money|transfer|pay|paise|paisa|upi)\b.{0,110}\b(?:accident|kidnap\w*|emergency|beta|beti|son|daughter)\b/i,
  /(?:माँ|पापा|बेटा|बेटी|एक्सीडेंट|अपहरण).{0,90}(?:पैसे|यूपीआई|भेजो)/,
];
const caution = /\b(?:otp|kyc|parcel|police|customs|loan|lottery|link|urgently|pay|money|refund|call back|forwarded)\b|पुलिस|ओटीपी|पार्सल|पैसे|लिंक|https?:\/\//i;

export function createRouteBudget(capUsd = SPEND_CAP_USD) {
  const cap = z.number().finite().min(0).max(SPEND_CAP_USD).parse(capUsd);
  let reservedMicros = 0;
  return {
    reserve(estimateUsd: number) {
      const estimate = z.number().finite().min(0).parse(estimateUsd);
      const units = Math.ceil(estimate * 1_000_000);
      if (reservedMicros + units > Math.floor(cap * 1_000_000)) return false;
      reservedMicros += units;
      return true;
    },
  };
}

type ExecutionOptions = RouteOptions & { mode?: "mock" | "offline"; budget?: ReturnType<typeof createRouteBudget> };
const estimates: Record<Tier, number> = { tier0: 0, tier1: 0.001, tier2: 0.005, tier3: 0.03 };
const mockBudget = createRouteBudget();
const cache = new Map<string, string>();

async function inputHash(value: string) {
  if (!globalThis.crypto?.subtle) return undefined;
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function executeRoutedTask(task: Task, input: string, opts: ExecutionOptions = {}) {
  const text = inputSchema.parse(input);
  const route = selectRoute(task, opts);
  const mode = opts.mode ?? "offline";
  const check = task === "scam-screen" || task === "scam-triage";
  const schema = check ? safetySchema : outputSchema;
  const normalized = text.replace(/\s+/g, " ");
  const risk = check
    ? highRisk.some(pattern => pattern.test(normalized)) ? "high_risk" : caution.test(normalized) ? "caution" : "unclear"
    : undefined;
  const clinicalDisclaimer = clinical.test(normalized)
    ? opts.language === "hi" ? "निदान या दवा की खुराक के लिए डॉक्टर या फार्मासिस्ट से पूछें।"
      : opts.language === "hinglish" ? "Diagnosis ya dawa ki khurak ke liye doctor ya pharmacist se poochhein."
      : "I can’t diagnose or advise on medication doses. Ask a qualified clinician or pharmacist."
    : undefined;
  if (clinicalDisclaimer && (!risk || risk === "unclear")) {
    return { route, mode, cached: false, output: schema.parse({ kind: "clinical_deflection", message: clinicalDisclaimer }) };
  }
  // Private checks never enter the cache, not even as hashes.
  const key = check ? undefined : await inputHash(JSON.stringify([task, mode, route.model, opts.language, text]));
  const previous = key ? cache.get(key) : undefined;
  if (previous) return { route, mode, cached: true, output: schema.parse(JSON.parse(previous)) };

  if (mode === "mock" && !(opts.budget ?? mockBudget).reserve(estimates[route.tier])) {
    throw new Error("Routing spend cap reached.");
  }
  const result = risk
    ? { kind: "verdict", risk, ...(clinicalDisclaimer ? { clinicalDisclaimer } : {}) }
    : task === "draft-cleanup" ? { kind: "draft", text: normalized } : { kind: "unavailable" };
  const output = schema.parse(result);
  if (key) {
    if (cache.size >= 64) cache.delete(cache.keys().next().value!);
    cache.set(key, JSON.stringify(output));
  }
  return { route, mode, cached: false, output };
}
