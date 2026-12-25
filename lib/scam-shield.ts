import { z } from "zod";
import { executeRoutedTask, MAX_ROUTED_TEXT_LENGTH, riskSchema } from "./ai-router";

export const MAX_TRIAGE_TEXT_LENGTH = MAX_ROUTED_TEXT_LENGTH;
const inputSchema = z.object({
  text: z.string().trim().min(1).max(MAX_TRIAGE_TEXT_LENGTH),
  language: z.enum(["en", "hi", "hinglish"]),
  channel: z.enum(["text", "sms", "whatsapp", "call", "voice"]),
}).strict();
export type TriageInput = z.input<typeof inputSchema>;

const resultSchema = z.object({
  risk: riskSchema,
  headline: z.string().min(1),
  guidance: z.string().min(1),
  steps: z.array(z.string().min(1)).min(1),
  helpline: z.literal("1930"),
  routedTier: z.enum(["tier0", "tier3"]),
  routedModel: z.string().min(1),
  sharedWithFamily: z.literal(false),
}).strict();
export type TriageResult = z.infer<typeof resultSchema>;

const copy = {
  en: {
    high_risk: ["High risk: stop and verify", "This matches a common impersonation or payment scam pattern."],
    caution: ["Pause and verify", "This contains warning signs. Don’t respond until you check independently."],
    unclear: ["We can’t verify this", "There isn’t enough information to verify this message."],
    clinical: "Check with a qualified clinician",
    steps: ["Hang up or stop replying. Do not pay, click a link, or share an OTP.", "Use a phone number you already trust to contact the person or institution directly.", "In India, call 1930 to report financial cyber fraud."],
    clinicalSteps: ["Do not change medication based on a forwarded message. Talk to a clinician or pharmacist."],
  },
  hinglish: {
    high_risk: ["Zyada khatra: ruk kar jaanch karein", "Yeh nakli pehchaan ya paise maangne wale scam jaisa lagta hai."],
    caution: ["Ruk kar jaanch karein", "Ismein kuchh khatre ke sanket hain. Pehle alag se jaanch karein."],
    unclear: ["Iski pushti nahi hui", "Is message ki jaanch ke liye poori jaankari nahi hai."],
    clinical: "Doctor ya pharmacist se poochhein",
    steps: ["Call kaat dein ya jawaab dena band karein. Paise na bhejein, link na kholein, aur OTP na bataayein.", "Apne paas ke bharosemand number se seedha baat karein.", "Bharat mein financial cyber fraud report karne ke liye 1930 par call karein."],
    clinicalSteps: ["Forward kiye message par dawa na badlein. Doctor ya pharmacist se baat karein."],
  },
  hi: {
    high_risk: ["ज़्यादा ख़तरा: रुकें और जाँचें", "यह किसी की नक़ली पहचान या पैसे माँगने वाली ठगी जैसा लगता है।"],
    caution: ["रुकें और जाँचें", "इसमें ख़तरे के संकेत हैं। जवाब देने से पहले अलग से जाँचें।"],
    unclear: ["इसकी पुष्टि नहीं हुई", "इस संदेश की पुष्टि के लिए पर्याप्त जानकारी नहीं है।"],
    clinical: "डॉक्टर या फ़ार्मासिस्ट से पूछें",
    steps: ["फ़ोन काटें या जवाब देना बंद करें। पैसे, लिंक या ओटीपी साझा न करें।", "अपने पास पहले से मौजूद भरोसेमंद नंबर पर सीधे बात करें।", "भारत में वित्तीय साइबर धोखाधड़ी की शिकायत के लिए 1930 पर कॉल करें।"],
    clinicalSteps: ["फ़ॉरवर्ड किए गए संदेश पर दवा न बदलें। डॉक्टर या फ़ार्मासिस्ट से पूछें।"],
  },
};

export async function triageMessage(input: TriageInput): Promise<TriageResult> {
  const { text, language } = inputSchema.parse(input);
  const screen = await executeRoutedTask("scam-screen", text, { language });
  const review = screen.output.kind === "verdict" && screen.output.risk === "high_risk"
    ? await executeRoutedTask("scam-triage", text, { language }) : screen;
  const labels = copy[language];
  const common = { helpline: "1930", routedTier: review.route.tier, routedModel: review.route.model, sharedWithFamily: false };
  if (review.output.kind === "clinical_deflection") {
    return resultSchema.parse({ ...common, risk: "unclear", headline: labels.clinical, guidance: review.output.message, steps: labels.clinicalSteps });
  }
  const risk = review.output.kind === "verdict" ? review.output.risk : "unclear";
  const [headline, guidance] = labels[risk];
  const disclaimer = review.output.kind === "verdict" ? review.output.clinicalDisclaimer : undefined;
  const steps = disclaimer ? [...labels.steps, disclaimer] : labels.steps;
  return resultSchema.parse({ ...common, risk, headline, guidance, steps });
}

const pingSchema = z.object({
  protectorName: z.string().trim().min(1),
  safeWord: z.string().trim().min(1),
  status: z.enum(["idle", "sending", "sent", "failed", "acknowledged"]),
  sentAt: z.string().datetime().nullable(),
  acknowledgedAt: z.string().datetime().nullable(),
  error: z.string().nullable(),
});
export type ProtectorPingState = z.infer<typeof pingSchema>;
export type ProtectorPingEvent =
  | { type: "send" }
  | { type: "sent"; at: string }
  | { type: "failed"; error: string }
  | { type: "acknowledge"; at: string };

export function createProtectorPingState(protectorName: string, safeWord: string): ProtectorPingState {
  return pingSchema.parse({ protectorName, safeWord, status: "idle", sentAt: null, acknowledgedAt: null, error: null });
}

export function transitionProtectorPing(state: ProtectorPingState, event: ProtectorPingEvent): ProtectorPingState {
  switch (event.type) {
    case "send":
      return state.status === "idle" || state.status === "failed" ? { ...state, status: "sending", error: null } : state;
    case "sent":
      return state.status === "sending" ? pingSchema.parse({ ...state, status: "sent", sentAt: event.at }) : state;
    case "failed":
      return state.status === "sending"
        ? { ...state, status: "failed", error: z.string().trim().min(1).parse(event.error) } : state;
    case "acknowledge": {
      if (state.status !== "sent" || !state.sentAt) return state;
      const at = z.string().datetime().parse(event.at);
      return Date.parse(at) >= Date.parse(state.sentAt) ? { ...state, status: "acknowledged", acknowledgedAt: at } : state;
    }
  }
}
