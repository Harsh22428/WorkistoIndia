import { useRouter } from "expo-router";
import { useState, type PropsWithChildren } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAccessCopy } from "../../src/access-copy";
import { AccountPage, AccountPanel } from "../../src/account-ui";
import { useProfileCopy } from "../../src/profile-copy";
import { PushPreferences } from "../../src/push-ui";
import { CandidateShareRewards } from "../../src/share-rewards";
import { MitraEntry } from "../../src/mitra-entry";
import { useSession } from "../../src/session";
import { Action, Icon, MenuRow, Notice, color } from "../../src/ui";

export default function ProfileScreen() {
  const { state, signOut } = useSession();
  const { copy, profile, problem } = useProfileCopy();
  const { access, language } = useAccessCopy();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const hindi = language === "hi";

  async function leave() {
    if (signingOut) return;
    setSigningOut(true);
    setFailure(null);
    try { await signOut(); }
    catch (error) { setFailure(error); }
    finally { setSigningOut(false); }
  }
  return (
    <AccountPage>
      {state.status === "candidate" ? (
        <>
          <View style={styles.identity}>
            <View style={styles.identityTop}>
              <View style={styles.avatar}><Icon name="person-outline" size={29} tint={color.brand} /></View>
              <View style={styles.identityText}>
                <Text accessibilityRole="header" style={styles.name}>{state.account.name || copy.profile}</Text>
                {state.account.email && <Text style={styles.email}>{state.account.email}</Text>}
              </View>
            </View>
            <Action label={profile.edit} icon="create-outline" onPress={() => router.push("/onboarding")} />
          </View>
          <Section title={hindi ? "आपका करियर" : "Your career"}>
            <MenuRow label={profile.manageResume} icon="document-text-outline" onPress={() => router.push("/resume")} />
            <Divider />
            <MenuRow label={hindi ? "करियर टूल" : "Career tools"} icon="build-outline" onPress={() => router.push("/career-tools")} />
            <Divider />
            <MenuRow label={profile.recommendations} icon="briefcase-outline" onPress={() => router.push("/recommendations")} />
          </Section>
          <Section title={hindi ? "आवेदन और सूचनाएँ" : "Applications and updates"}>
            <MenuRow label={copy.inbox} icon="notifications-outline" onPress={() => router.push("/inbox")} />
            <Divider />
            <MenuRow label={profile.interviewDetails} icon="calendar-outline" onPress={() => router.push("/interviews")} />
          </Section>
          <PushPreferences accountId={state.account.id} />
          <CandidateShareRewards key={state.account.id} accountId={state.account.id} />
          <MitraEntry accountId={state.account.id} />
          <Section title={hindi ? "खाता और सहायता" : "Account and support"}>
            <MenuRow label={hindi ? "मदद और गोपनीयता" : "Help and privacy"} icon="help-circle-outline" onPress={() => router.push("/support")} />
            <Divider />
            <MenuRow label={copy.signOut} icon="log-out-outline" busy={signingOut} onPress={() => void leave()} />
            <Divider />
            <MenuRow label={access.deleteAccount} icon="trash-outline" destructive onPress={() => router.push("/delete-account")} />
          </Section>
          {Boolean(failure) && <Notice title={problem(failure)} />}
        </>
      ) : <><AccountPanel /><MenuRow label={hindi ? "मदद और गोपनीयता" : "Help and privacy"} icon="help-circle-outline" onPress={() => router.push("/support")} /></>}
    </AccountPage>
  );
}

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
    <View style={styles.menu}>{children}</View>
  </View>;
}

function Divider() { return <View style={styles.divider} />; }

const styles = StyleSheet.create({
  identity: { gap: 20, paddingBottom: 6 },
  identityTop: { flexDirection: "row", gap: 15, alignItems: "center" },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: color.panel, alignItems: "center", justifyContent: "center" },
  identityText: { flex: 1, gap: 5, minWidth: 0 },
  name: { fontSize: 25, lineHeight: 34, color: color.text, fontWeight: "700" },
  email: { fontSize: 14, lineHeight: 21, color: color.subtle },
  section: { gap: 10 },
  sectionTitle: { color: color.subtle, fontSize: 14, lineHeight: 21, fontWeight: "600", paddingHorizontal: 2 },
  menu: { backgroundColor: color.surface },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: color.border, marginLeft: 60 },
});
