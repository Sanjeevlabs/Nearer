import { useRef, useState } from "react";
import { Linking, StyleSheet, TextInput, View } from "react-native";
import { triageMessage, type TriageResult } from "../../lib/scam-shield";
import { useNearer } from "../src/state/NearerProvider";
import { currentScope, roleAccess, scopeKey } from "../src/state/nearerStore";
import { Action, Card, color, layout, Screen, Words } from "../src/ui";

const parcel = "Koi police officer bol raha hai mera parcel pakda gaya hai.";
const bank = "Your bank KYC expires today. Share your OTP now to avoid a block.";

function Protector() {
  const { state, dispatch, t } = useNearer();
  const ping = currentScope(state).ping;
  function send(fail: boolean) {
    if (!ping || (ping.status !== "idle" && ping.status !== "failed")) return;
    const scope = scopeKey(state);
    dispatch({ type: "ping", scope, event: { type: "send" } });
    setTimeout(() => {
      dispatch({ type: "ping", scope, event: fail
        ? { type: "failed", error: "Simulated connection failure." }
        : { type: "sent", at: new Date().toISOString() } });
    }, 600);
  }
  return <Card tone="warm">
    <Words kind="heading" heading>{t("Ping Protector", "Apne protector ko bataayein")}</Words>
    {ping ? <>
      <Words>{t(`Protector: ${ping.protectorName} · Family safe word: ${ping.safeWord}`, `Protector: ${ping.protectorName} · Parivaar ka safe word: ${ping.safeWord}`)}</Words>
      <Words kind="small">{t("This demo simulates delivery. Your original message and check are never included.", "Yeh sirf demo ping hai. Aapka message aur niji jaanch ismein nahi jaati.")}</Words>
      {ping.status === "idle" && <View style={layout.row}>
        <Action primary onPress={() => send(false)}>{t("Send Safe-Word Ping", "Safe-word ping bhejein")}</Action>
        <Action onPress={() => send(true)}>{t("Simulate network error", "Network error ka demo")}</Action>
      </View>}
      {ping.status === "sending" && <Words live="polite">{t("Sending…", "Bhej rahe hain…")}</Words>}
      {ping.status === "failed" && <>
        <Words live="assertive" style={{ color: color.danger }}>{t("Not sent. Try again or contact your protector directly.", "Nahi bheja gaya. Dobara koshish karein ya seedha protector ko bulayein.")}</Words>
        <Action primary onPress={() => send(false)}>{t("Retry ping", "Dobara bhejein")}</Action>
      </>}
      {ping.status === "sent" && <>
        <Words live="polite">{t(`Sent to ${ping.protectorName} (demo). Waiting for acknowledgement.`, `${ping.protectorName} ko bheja (demo). Pushti ka intezaar hai.`)}</Words>
        <Action onPress={() => dispatch({ type: "ping", scope: scopeKey(state), event: { type: "acknowledge", at: new Date().toISOString() } })}>{t("Mark Acknowledged", "Pushti darj karein")}</Action>
      </>}
      {ping.status === "acknowledged" && <Words live="polite">{t(`${ping.protectorName} acknowledged the ping (demo).`, `${ping.protectorName} ne ping ki pushti ki (demo).`)}</Words>}
    </> : <Words>{t("No protector is set up for this side yet.", "Is taraf abhi koi protector nahi hai.")}</Words>}
  </Card>;
}

function PrivateTray() {
  const { state, t } = useNearer();
  const [text, setText] = useState("");
  const [result, setResult] = useState<TriageResult | null>(null);
  const [status, setStatus] = useState<"idle" | "checking" | "error">("idle");
  const [callError, setCallError] = useState(false);
  const request = useRef(0);
  const ping = currentScope(state).ping;
  function edit(value: string) {
    request.current++;
    setText(value);
    setResult(null);
    setStatus("idle");
    setCallError(false);
  }
  async function check() {
    if (!text.trim()) return;
    const run = ++request.current;
    setStatus("checking");
    setResult(null);
    try {
      const verdict = await triageMessage({ text, language: state.language, channel: "text" });
      if (request.current !== run) return;
      setResult(verdict);
      setStatus("idle");
    } catch {
      if (request.current === run) setStatus("error");
    }
  }
  return <>
    <Card>
      <Words kind="heading" heading>{t("Private verification tray", "Niji jaanch")}</Words>
      <Words>{t("Only you can see this check. Nothing is sent to family until you ask.", "Yeh jaanch sirf aap dekhte hain. Aapke kahe bina parivaar ko kuchh nahi bheja jaata.")}</Words>
      <Words kind="small">{t("Checks run locally in this demo.", "Demo mein jaanch isi device par hoti hai.")}</Words>
      <Words>{t("Paste a message or call transcript", "Message ya call ki likhit baat daalein")}</Words>
      <TextInput
        accessibilityLabel={t("Message or call transcript", "Message ya call ki likhit baat")}
        placeholder={t("Paste or type here", "Yahaan likhein ya paste karein")}
        placeholderTextColor={color.muted} value={text} onChangeText={edit} multiline maxLength={4000} autoCorrect={false}
        style={[styles.input, { fontSize: state.large ? 32 : 16 }]}
      />
      <View style={layout.row}>
        <Action onPress={() => edit(parcel)}>{t("Try a parcel call", "Parcel call ka namoona")}</Action>
        <Action onPress={() => edit(bank)}>{t("Try a bank KYC message", "Bank KYC ka namoona")}</Action>
      </View>
      <View style={layout.row}>
        <Action primary disabled={!text.trim() || status === "checking"} onPress={() => { void check(); }}>
          {status === "checking" ? t("Checking…", "Jaanch ho rahi hai…") : t("Check message", "Message jaanchiye")}
        </Action>
        <Action disabled={!text} onPress={() => edit("")}>{t("Clear private check", "Niji jaanch hataayein")}</Action>
      </View>
      {status === "error" && <Words live="assertive">{t("We couldn’t complete the check. Try again, and verify independently in the meantime.", "Jaanch poori nahi hui. Dobara koshish karein aur khud bhi pushti karein.")}</Words>}
    </Card>
    {result && <Card tone={result.risk === "high_risk" ? "danger" : "sage"}>
      <Words kind="heading" heading live="polite">{result.headline}</Words>
      <Words>{result.guidance}</Words>
      {result.steps.map((step, i) => <Words key={step}>{i + 1}. {step}</Words>)}
      <Words kind="small">{t("Offline rules · Planned route", "Offline niyam · Yojit route")}: {result.routedTier.toUpperCase()} · {result.routedModel}</Words>
      <Action onPress={() => { void Linking.openURL(`tel:${result.helpline}`).catch(() => setCallError(true)); }}>{t("Call India cyber-fraud helpline", "Bharat cyber fraud helpline") + ` · ${result.helpline}`}</Action>
      {callError && <Words live="polite">{t("This device can’t place the call. Dial 1930 on your phone.", "Is device se call nahi ho paayi. Apne phone par 1930 milaayein.")}</Words>}
    </Card>}
    {(result || (ping && ping.status !== "idle")) && <Protector />}
  </>;
}

export default function CheckThis() {
  const { state, t } = useNearer();
  const child = !roleAccess(state.role).canCheck;
  return <Screen page="check" title={t("Check This", "Ise jaanchiye")}
    subtitle={t("Take a breath. We can look at it together.", "Ek saans lein. Hum saath mein dekh sakte hain.")}>
    {child ? <Card tone="sage">
      <Words kind="heading" heading>{t("Ask a grown-up", "Kisi bade se poochhein")}</Words>
      <Words>{t("This tray is for adults.", "Yeh niji jaanch badon ke liye hai.")}</Words>
    </Card> : <PrivateTray key={scopeKey(state)} />}
  </Screen>;
}

const styles = StyleSheet.create({
  input: { minHeight: 120, textAlignVertical: "top", borderWidth: 1, borderColor: color.muted, borderRadius: 12,
    color: color.ink, backgroundColor: color.paper, padding: 12 },
});
