import { describe, expect, it } from "vitest";
import { triageMessage } from "../../lib/scam-shield";
import { currentScope, initialState, reduceNearer, roleAccess, scopeKey, windowView } from "../src/state/nearerStore";
import { MAX_TRIAGE_TEXT_LENGTH, transcriptInputStatus } from "../src/transcriptInput";

describe("Phase 1 mobile flows", () => {
  it("views the opposite home and limits review to the sponsor and checking to adults", () => {
    const sponsor = reduceNearer(initialState, { type: "role", role: "sponsor" });
    const sibling = reduceNearer(initialState, { type: "role", role: "sibling" });
    expect(windowView(initialState)).toMatchObject({ sky: { city: "Seattle" }, review: null });
    expect(windowView(sponsor)).toMatchObject({ sky: { city: "Chhapra" }, review: "Dinner for Maa" });
    expect(windowView(sibling)).toMatchObject({ review: null });
    expect(roleAccess("child")).toEqual({ canCheck: false, canReview: false, needsGuardian: true });
    expect(roleAccess("parent").canCheck).toBe(true);
  });

  it("blocks child consent and saves adult consent and withdrawal on the current side only", () => {
    const child = reduceNearer(initialState, { type: "role", role: "child" });
    const gated = reduceNearer(child, { type: "age", ageGroup: "under13" });
    expect(currentScope(gated)).toMatchObject({ ageGroup: "under13", consent: { voice: false, presence: false } });
    expect(reduceNearer(gated, { type: "consent", consent: "voice" })).toBe(gated);
    const allowed = reduceNearer(initialState, { type: "consent", consent: "voice" });
    const other = reduceNearer(allowed, { type: "side", side: "iyer" });
    expect(currentScope(allowed).consent.voice).toBe(true);
    expect(currentScope(other).consent.voice).toBe(false);
    expect(currentScope(reduceNearer(allowed, { type: "consent", consent: "voice" })).consent.voice).toBe(false);
  });

  it("isolates shares, glow, and async ping completion across sides", () => {
    const scope = scopeKey(initialState);
    const lamp = reduceNearer(initialState, { type: "lamp" });
    const sending = reduceNearer(lamp, { type: "ping", scope, event: { type: "send" } });
    const iyer = reduceNearer(sending, { type: "side", side: "iyer" });
    expect(windowView(iyer)).toEqual({ kind: "quiet", lamp: false, share: null, review: null });
    const completed = reduceNearer(iyer, { type: "ping", scope, event: { type: "failed", error: "Offline" } });
    expect(currentScope(completed).ping).toBeNull();
    const sharma = reduceNearer(completed, { type: "side", side: "sharma" });
    expect(currentScope(sharma)).toMatchObject({ lamp: true, ping: { status: "failed" } });
    const retry = reduceNearer(sharma, { type: "ping", scope, event: { type: "send" } });
    const at = "2026-12-25T10:00:00.000Z";
    const sent = reduceNearer(retry, { type: "ping", scope, event: { type: "sent", at } });
    const done = reduceNearer(sent, { type: "ping", scope, event: { type: "acknowledge", at } });
    expect(currentScope(done).ping).toMatchObject({ status: "acknowledged", error: null });
  });

  it("uses the private triage engine and rejects empty text", async () => {
    await expect(triageMessage({ text: "Koi police officer bol raha hai mera parcel pakda gaya hai", language: "hinglish", channel: "text" }))
      .resolves.toMatchObject({ risk: "high_risk", sharedWithFamily: false, routedTier: "tier3" });
    await expect(triageMessage({ text: "Hello", language: "en", channel: "text" })).resolves.toMatchObject({ risk: "unclear", sharedWithFamily: false });
    await expect(triageMessage({ text: "", language: "en", channel: "text" })).rejects.toThrow();
  });

  it("blocks over-limit transcripts without truncating scam signs at the end", () => {
    const tail = "Share your OTP now.";
    const atLimit = "x".repeat(MAX_TRIAGE_TEXT_LENGTH - tail.length) + tail;
    expect(transcriptInputStatus(atLimit)).toBe("ready");
    expect(transcriptInputStatus("x" + atLimit)).toBe("too_long");
    expect(transcriptInputStatus(" \n ")).toBe("empty");
  });

  it("returns the same private verdict with newly localized guidance after changing language", async () => {
    const input = { text: "Share your OTP now.", channel: "text" } as const;
    const english = await triageMessage({ ...input, language: initialState.language });
    const { language } = reduceNearer(initialState, { type: "language" });
    const hinglish = await triageMessage({ ...input, language });
    expect(hinglish).toMatchObject({ risk: english.risk, routedTier: english.routedTier, sharedWithFamily: false });
    expect(hinglish.headline).toBe("Zyada khatra: ruk kar jaanch karein");
    expect(hinglish.guidance).not.toBe(english.guidance);
    expect(hinglish.steps).not.toEqual(english.steps);
  });
});
