import { createProtectorPingState, transitionProtectorPing, type ProtectorPingEvent, type ProtectorPingState } from "../../../lib/scam-shield";

export const roles = ["parent", "sponsor", "sibling", "child"] as const;
export type Role = typeof roles[number];
export const sides = ["sharma", "iyer"] as const;
export type Side = typeof sides[number];
export type Language = "en" | "hinglish";
export const roleNames: Record<Role, string> = { parent: "Maa", sponsor: "Arjun", sibling: "Riya", child: "Tara" };
export const sideNames: Record<Side, string> = { sharma: "Sharma family", iyer: "Iyer family" };
type Consent = "voice" | "presence";
type Scope = {
  homeConfirmed: boolean;
  invitePreview: boolean;
  ageGroup: "under13" | "13plus" | null;
  consent: Record<Consent, boolean>;
  lamp: boolean;
  ping: ProtectorPingState | null;
};
export type NearerState = {
  role: Role;
  side: Side;
  language: Language;
  large: boolean;
  scopes: Partial<Record<`${Role}:${Side}`, Scope>>;
};

const emptyScope: Scope = {
  homeConfirmed: false, invitePreview: false, ageGroup: null,
  consent: { voice: false, presence: false }, lamp: false, ping: null,
};
export const initialState: NearerState = { role: "parent", side: "sharma", language: "en", large: false, scopes: {} };

export function scopeKey(state: Pick<NearerState, "role" | "side">) {
  return `${state.role}:${state.side}` as const;
}

export function roleAccess(role: Role) {
  return { canCheck: role !== "child", canReview: role === "sponsor", needsGuardian: role === "child" };
}

export function currentScope(state: NearerState): Scope {
  return state.scopes[scopeKey(state)] ?? {
    ...emptyScope,
    ping: state.side === "sharma" && roleAccess(state.role).canCheck
      ? createProtectorPingState(state.role === "sponsor" ? "Riya" : "Arjun", "Mango") : null,
  };
}

const postcard = "I made some chai this morning and thought of you. I hope you have a lovely day.";
export function windowView(state: NearerState) {
  const scope = currentScope(state);
  if (state.side === "iyer") return { kind: "quiet" as const, lamp: false, share: null, review: null };
  return {
    kind: "daily" as const,
    sky: state.role === "parent"
      ? { home: "Arjun’s home", city: "Seattle", time: "6:40 AM", weather: "Cloudy", weatherHi: "Baadal" }
      : { home: "Maa’s home", city: "Chhapra", time: "7:10 PM", weather: "Clear evening", weatherHi: "Saaf shaam" },
    lamp: scope.lamp,
    share: state.role === "parent" ? { from: "Arjun", transcript: postcard } : { from: "Maa", transcript: postcard },
    review: roleAccess(state.role).canReview ? "Dinner for Maa" : null,
  };
}

type Action =
  | { type: "role"; role: Role }
  | { type: "side"; side: Side }
  | { type: "language" }
  | { type: "large" }
  | { type: "confirm" }
  | { type: "preview" }
  | { type: "age"; ageGroup: NonNullable<Scope["ageGroup"]> }
  | { type: "consent"; consent: Consent }
  | { type: "lamp" }
  | { type: "ping"; scope: ReturnType<typeof scopeKey>; event: ProtectorPingEvent };

export function reduceNearer(state: NearerState, action: Action): NearerState {
  if (action.type === "role") return { ...state, role: action.role };
  if (action.type === "side") return { ...state, side: action.side };
  if (action.type === "language") return { ...state, language: state.language === "en" ? "hinglish" : "en" };
  if (action.type === "large") return { ...state, large: !state.large };
  const key = action.type === "ping" ? action.scope : scopeKey(state);
  const scope = action.type === "ping" && key !== scopeKey(state) ? state.scopes[key] : currentScope(state);
  if (!scope) return state;
  let next: Scope;
  switch (action.type) {
    case "confirm":
      if (state.role !== "parent" && state.role !== "sibling") return state;
      next = { ...scope, homeConfirmed: true };
      break;
    case "preview":
      if (state.role !== "sponsor") return state;
      next = { ...scope, invitePreview: !scope.invitePreview };
      break;
    case "age":
      if (state.role !== "child") return state;
      next = { ...scope, ageGroup: action.ageGroup };
      break;
    case "consent": {
      if (state.role === "child") return state;
      const allowed = !scope.consent[action.consent];
      next = { ...scope, consent: { ...scope.consent, [action.consent]: allowed }, lamp: action.consent === "presence" && !allowed ? false : scope.lamp };
      break;
    }
    case "lamp":
      if (state.side !== "sharma" || (state.role === "child" && !scope.consent.presence)) return state;
      next = { ...scope, lamp: !scope.lamp };
      break;
    case "ping":
      if (!scope.ping) return state;
      next = { ...scope, ping: transitionProtectorPing(scope.ping, action.event) };
      break;
  }
  return { ...state, scopes: { ...state.scopes, [key]: next } };
}
