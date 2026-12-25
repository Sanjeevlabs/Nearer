import { createContext, type Dispatch, type ReactNode, useContext, useReducer } from "react";
import { initialState, reduceNearer, type NearerState } from "./nearerStore";

type Action = Parameters<typeof reduceNearer>[1];
const Context = createContext<{ state: NearerState; dispatch: Dispatch<Action> } | null>(null);

export function NearerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduceNearer, initialState);
  return <Context.Provider value={{ state, dispatch }}>{children}</Context.Provider>;
}

export function useNearer() {
  const context = useContext(Context);
  if (!context) throw new Error("NearerProvider is missing");
  const { state, dispatch } = context;
  const t = (en: string, hi: string) => state.language === "en" ? en : hi;
  return { state, dispatch, t };
}
