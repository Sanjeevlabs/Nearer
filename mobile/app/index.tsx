import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useNearer } from "../src/state/NearerProvider";
import { roleAccess, roleNames, scopeKey, windowView } from "../src/state/nearerStore";
import { Action, Card, color, layout, Screen, Words } from "../src/ui";

function VoicePostcard({ from, transcript }: { from: string; transcript: string }) {
  const { t } = useNearer();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "playing" | "error">("idle");
  useEffect(() => () => { void Speech.stop().catch(() => undefined); }, []);
  function play() {
    if (status === "playing") {
      void Speech.stop().then(() => setStatus("idle")).catch(() => setStatus("error"));
      return;
    }
    setStatus("playing");
    try {
      Speech.speak(transcript, {
        language: "en", rate: 0.9,
        onDone: () => setStatus("idle"), onStopped: () => setStatus("idle"), onError: () => setStatus("error"),
      });
    } catch {
      setStatus("error");
    }
  }
  return <Card>
    <Words kind="heading" heading>{t("One share today", "Aaj ki ek baat")}</Words>
    <Words>{t(`A voice postcard from ${from}`, `${from} ka voice postcard`)}</Words>
    <Words kind="small">{t("Demo postcard read by your device.", "Demo postcard aapke device se sunaaya jaata hai.")}</Words>
    <View style={layout.row}>
      <Action onPress={play}>{status === "playing" ? t("Stop playing", "Band karein") : t("Play postcard", "Postcard sunein")}</Action>
      <Action selected={open} onPress={() => setOpen(!open)}>{open ? t("Hide transcript", "Likhit baat chhupaayein") : t("Read transcript", "Likhit baat padhein")}</Action>
    </View>
    {open && <Words>{transcript}</Words>}
    {status === "error" && <Words live="polite">{t("Audio isn’t available. You can still read the transcript.", "Audio nahi chal raha. Aap likhit baat padh sakte hain.")}</Words>}
  </Card>;
}

function DailyCards({ data }: { data: Extract<ReturnType<typeof windowView>, { kind: "daily" }> }) {
  const { state, dispatch, t } = useNearer();
  const [door, setDoor] = useState(false);
  const [review, setReview] = useState(false);
  return <>
    <Card tone="sage">
      <Words kind="eyebrow" style={{ color: color.brand }}>{t("THEIR SKY & TIME", "UNKA MAUSAM AUR SAMAY")}</Words>
      <Words kind="heading" heading>{data.sky.home} · {data.sky.city}</Words>
      <Words>{data.sky.time} · {t(data.sky.weather, data.sky.weatherHi)}</Words>
    </Card>
    <Card tone={data.lamp ? "warm" : undefined}>
      <Words kind="heading" heading>{t("The Lamp", "Diya")}</Words>
      <Words live="polite">{data.lamp ? t("Warm glow on. No reply needed.", "Diya jal gaya. Jawaab zaroori nahi.")
        : t("A small glow says you’re thinking of them.", "Ek chhota sa ujala: aap unhein yaad kar rahe hain.")}</Words>
      {state.role !== "child" && <Action primary onPress={() => dispatch({ type: "lamp" })}>
        {data.lamp ? t("Turn glow off", "Diya bujhaayein") : t("Send a warm glow", "Diya jalaayein")}
      </Action>}
    </Card>
    <VoicePostcard {...data.share} />
    <Card>
      <Words kind="heading" heading>{t("Open Door", "Khula darwaza")}</Words>
      <Words>{t("A quiet invitation to spend a little time together.", "Saath kuchh waqt bitaane ka nimantran.")}</Words>
      <Action selected={door} onPress={() => setDoor(!door)}>{door ? t("Close invitation", "Nimantran band karein") : t("See chai invitation", "Chai ka nimantran dekhein")}</Action>
      {door && <Words live="polite">{t("Join for a voice chat over chai, whenever it suits you. No reply needed.", "Chai par jab fursat ho, awaaz par baat karein. Jawaab zaroori nahi.")}</Words>}
    </Card>
    {data.review && <Card tone="warm">
      <Words kind="heading" heading>{t("One thing to review", "Dekhne ke liye ek baat")}</Words>
      <Action selected={review} onPress={() => setReview(!review)}>{review ? t("Close dinner preview", "Dinner preview band karein") : t(`Preview ${data.review}`, "Maa ke dinner ka preview")}</Action>
      {review && <Words live="polite">{t("A dinner proposal for Maa. Nothing has been ordered.", "Maa ke dinner ka sujhaav. Abhi kuchh order nahi hua.")}</Words>}
    </Card>}
  </>;
}

export default function DailyWindow() {
  const router = useRouter();
  const { state, t } = useNearer();
  const daily = windowView(state);
  const { canCheck } = roleAccess(state.role);
  return <Screen page="window" title={t("Daily Window", "Aaj ki khidki")}
    subtitle={t(`Hello, ${roleNames[state.role]}. A little of the other home, without the rush.`, `Namaste, ${roleNames[state.role]}. Doosre ghar ki ek jhalak, bina jaldi ke.`)}>
    {daily.kind === "quiet" ? <Card tone="sage">
      <Words kind="heading" heading>{t("A quiet Window", "Ek shaant khidki")}</Words>
      <Words>{t("There are no shares, glows, or invitations on this side yet.", "Is taraf abhi koi baat, diya ya nimantran nahi hai.")}</Words>
    </Card> : <DailyCards key={scopeKey(state)} data={daily} />}
    {canCheck && <Card>
      <Words kind="heading" heading>{t("Something doesn’t feel right?", "Kuchh theek nahi lag raha?")}</Words>
      <Words>{t("Check a worrying message privately.", "Pareshan karne wala message niji taur par jaanchiye.")}</Words>
      <Action primary onPress={() => router.navigate("/check-this")}>{t("Check This", "Ise jaanchiye")}</Action>
    </Card>}
  </Screen>;
}
