import { describe, expect, it } from "vitest";
import { createProtectorPingState, transitionProtectorPing, triageMessage } from "../lib/scam-shield";

describe("private Check This triage", () => {
  it.each([
    "Koi police officer bol raha hai mera parcel pakda gaya hai",
    "The CBI has a warrant and wants me on a video call",
    "Customs says a parcel is linked to a case",
    "Your bank KYC expires today. Share your OTP now.",
    "Maa, accident ho gaya. Jaldi paise bhejo",
    "पुलिस कहती है कि मेरा पार्सल पकड़ा गया",
  ])("flags impersonation or urgent payment signs in %s", async text => {
    await expect(triageMessage({ text, language: "hinglish", channel: "call" })).resolves.toMatchObject({
      risk: "high_risk", routedTier: "tier3", routedModel: "Claude Sonnet 5.5", sharedWithFamily: false, helpline: "1930",
    });
  });

  it("never labels a check safe or shares it, and rejects empty checks", async () => {
    await expect(triageMessage({ text: "See you soon", language: "en", channel: "sms" })).resolves.toMatchObject({
      risk: "unclear", sharedWithFamily: false, routedTier: "tier0",
    });
    await expect(triageMessage({ text: "Here is a link", language: "en", channel: "sms" })).resolves.toMatchObject({
      risk: "caution", sharedWithFamily: false,
    });
    await expect(triageMessage({ text: "What’s the dosage?", language: "en", channel: "whatsapp" })).resolves.toMatchObject({
      risk: "unclear", headline: "Check with a qualified clinician", sharedWithFamily: false,
    });
    await expect(triageMessage({ text: " ", language: "en", channel: "sms" })).rejects.toThrow();
  });
});

describe("protector ping", () => {
  const at = "2026-12-25T10:00:00.000Z";
  it("distinguishes failure, retry, send, and acknowledgement", () => {
    const idle = createProtectorPingState("Arjun", "Mango");
    expect(transitionProtectorPing(idle, { type: "acknowledge", at })).toBe(idle);
    const sending = transitionProtectorPing(idle, { type: "send" });
    expect(sending.status).toBe("sending");
    const failed = transitionProtectorPing(sending, { type: "failed", error: "Offline" });
    expect(failed).toMatchObject({ status: "failed", error: "Offline", sentAt: null });
    const retry = transitionProtectorPing(failed, { type: "send" });
    expect(retry).toMatchObject({ status: "sending", error: null });
    const sent = transitionProtectorPing(retry, { type: "sent", at });
    expect(sent).toMatchObject({ status: "sent", sentAt: at, acknowledgedAt: null });
    expect(transitionProtectorPing(sent, { type: "acknowledge", at: "2026-12-25T09:59:59.000Z" })).toBe(sent);
    expect(transitionProtectorPing(sent, { type: "acknowledge", at })).toMatchObject({ status: "acknowledged", acknowledgedAt: at });
    expect(() => transitionProtectorPing(retry, { type: "sent", at: "" })).toThrow();
  });
});
