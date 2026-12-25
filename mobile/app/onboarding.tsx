import { useRouter } from "expo-router";
import { View } from "react-native";
import { roleAccess, roleNames, roles, sideNames, sides, currentScope, type Role } from "../src/state/nearerStore";
import { useNearer } from "../src/state/NearerProvider";
import { Action, Card, layout, Screen, Words } from "../src/ui";

const roleLabels: Record<Role, [string, string]> = {
  parent: ["Parent", "Maa"], sponsor: ["Sponsor", "Sanyojak"], sibling: ["Sibling", "Bhai-behen"], child: ["Grandchild", "Pota-poti"],
};

export default function Onboarding() {
  const router = useRouter();
  const { state, dispatch, t } = useNearer();
  const scope = currentScope(state);
  const { needsGuardian } = roleAccess(state.role);
  const name = roleNames[state.role];
  const sponsor = state.role === "sponsor";
  return <Screen page="onboarding" title={t("Welcome home", "Ghar mein swaagat")} subtitle={t("A gentle setup, one step at a time.", "Aaram se, ek kadam ek baar.")}>
    <Card>
      <Words kind="heading" heading>{t("View as a demo family member", "Demo parivaar ka sadasya chunein")}</Words>
      <View style={layout.row}>{roles.map(role => <Action key={role} selected={role === state.role}
        onPress={() => dispatch({ type: "role", role })}>{roleNames[role] + " · " + t(...roleLabels[role])}</Action>)}</View>
    </Card>
    <Card tone="warm">
      <Words kind="heading" heading>{t(`Hello, ${name}`, `Namaste, ${name}`)}</Words>
      {needsGuardian ? <>
        <Words>{t("Choose your age group. Ask your guardian before sharing any voice or photos.", "Apni umar chunein. Awaaz ya photo share karne se pehle guardian se poochhein.")}</Words>
        <View style={layout.row}>
          <Action selected={scope.ageGroup === "under13"} onPress={() => dispatch({ type: "age", ageGroup: "under13" })}>{t("Under 13", "13 se kam")}</Action>
          <Action selected={scope.ageGroup === "13plus"} onPress={() => dispatch({ type: "age", ageGroup: "13plus" })}>{t("13 or older", "13 ya usse zyada")}</Action>
        </View>
        {scope.ageGroup && <Words live="polite">{t("Guardian approval is pending. Voice and photos stay off.", "Guardian ki manzoori baaki hai. Awaaz aur photo band rahenge.")}</Words>}
      </> : sponsor ? <>
        <Words>{t("Set up this family circle and preview the invitation you’d send to Maa.", "Parivaar ka circle banaayein aur Maa ka nimantran dekhein.")}</Words>
        <Action primary onPress={() => dispatch({ type: "preview" })}>{scope.invitePreview ? t("Close invite preview", "Nimantran band karein") : t("Preview assisted invite link", "Nimantran link dekhein")}</Action>
        {scope.invitePreview && <View style={layout.stack}>
          <Words>{t(`Maa, join the ${sideNames[state.side]} on Nearer and confirm your home.`, `Maa, Nearer par ${sideNames[state.side]} se judein aur apna ghar pakka karein.`)}</Words>
          <Words kind="small">{`nearer://onboarding?side=${state.side} (preview only)`}</Words>
        </View>}
      </> : <>
        <Words>{state.role === "sibling" ? t("Confirm your home on this side.", "Is parivaar mein apna ghar pakka karein.")
          : t("Confirm which family home you’d like to see.", "Pakka karein ki aap kaunsa parivaar dekhna chahte hain.")}</Words>
        {scope.homeConfirmed
          ? <Words live="polite">{t("Home confirmed.", "Ghar pakka ho gaya.")}</Words>
          : <Action primary onPress={() => dispatch({ type: "confirm" })}>{t("Confirm home", "Ghar pakka karein")}</Action>}
      </>}
    </Card>
    <Card>
      <Words kind="heading" heading>{t("Two Sides", "Do parivaar")}</Words>
      <Words>{t("Each family has its own Window, shares, and privacy choices.", "Dono parivaar ki khidki, baatein aur privacy alag hain.")}</Words>
      <View style={layout.row}>{sides.map(side => <Action key={side} selected={side === state.side}
        onPress={() => dispatch({ type: "side", side })}>{sideNames[side]}</Action>)}</View>
    </Card>
    {!needsGuardian && <>
      <Card>
        <Words kind="heading" heading>{t("Voice sharing consent", "Awaaz share karne ki manzoori")}</Words>
        <Words>{t("Allow voice sharing on this side. You can withdraw consent here at any time.", "Is taraf awaaz share karne dein. Manzoori kabhi bhi waapas le sakte hain.")}</Words>
        <Action selected={scope.consent.voice} onPress={() => dispatch({ type: "consent", consent: "voice" })}>
          {scope.consent.voice ? t("Withdraw voice consent", "Awaaz ki manzoori waapas lein") : t("Allow voice sharing", "Awaaz share karne dein")}
        </Action>
      </Card>
      <Card>
        <Words kind="heading" heading>{t("Presence Lamp consent", "Diye ki manzoori")}</Words>
        <Words>{t("Allow ambient Lamp sharing on this side. A glow you send yourself is always deliberate.", "Is taraf Diya ki manzoori dein. Aapka bheja ujala hamesha aapki marzi se hai.")}</Words>
        <Action selected={scope.consent.presence} onPress={() => dispatch({ type: "consent", consent: "presence" })}>
          {scope.consent.presence ? t("Withdraw Lamp consent", "Diye ki manzoori waapas lein") : t("Allow Presence Lamp", "Diye ki manzoori dein")}
        </Action>
      </Card>
    </>}
    <Action primary onPress={() => router.replace("/")}>{t("Open my Window", "Apni khidki kholein")}</Action>
  </Screen>;
}
