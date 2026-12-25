import { MAX_TRIAGE_TEXT_LENGTH } from "../../lib/scam-shield";

export { MAX_TRIAGE_TEXT_LENGTH };

export function transcriptInputStatus(text: string) {
  if (text.length > MAX_TRIAGE_TEXT_LENGTH) return "too_long";
  return text.trim() ? "ready" : "empty";
}
