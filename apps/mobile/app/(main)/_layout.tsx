import { Tabs, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BrandTitle, LanguageButton } from "../../src/brand";
import { useCandidateCopy } from "../../src/candidate-copy";
import { Icon, color, type IconName } from "../../src/ui";

const tabIcon = (outline: IconName, selected: IconName) => ({ focused }: { focused: boolean }) => (
  <Icon name={focused ? selected : outline} tint={focused ? color.brand : color.subtle} size={23} />
);
const jobsIcon = tabIcon("search-outline", "search");
const savedIcon = tabIcon("bookmark-outline", "bookmark");
const applicationsIcon = tabIcon("document-text-outline", "document-text");
const profileIcon = tabIcon("person-circle-outline", "person-circle");

export default function CandidateTabs() {
  const { copy } = useCandidateCopy();
  const router = useRouter();
  const inbox = () => (
    <Pressable accessibilityRole="button" accessibilityLabel={copy.inbox} onPress={() => router.push("/inbox")} style={({ pressed }) => [styles.inbox, pressed && styles.pressed]}>
      <Icon name="notifications-outline" tint={color.brand} size={21} />
      <Text style={styles.inboxLabel}>{copy.inbox}</Text>
    </Pressable>
  );
  return (
    <Tabs screenOptions={{
      headerTintColor: color.text,
      headerStyle: { backgroundColor: color.surface },
      headerShadowVisible: false,
      headerTitleStyle: { fontSize: 20, fontWeight: "700" },
      sceneStyle: { backgroundColor: color.page },
      tabBarActiveTintColor: color.brand,
      tabBarInactiveTintColor: color.subtle,
      tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.border, paddingTop: 7 },
      tabBarLabelStyle: { fontSize: 12, fontWeight: "600", marginBottom: 3 },
    }}>
      <Tabs.Screen name="index" options={{ title: copy.jobs, headerTitle: () => <BrandTitle />, headerRight: () => <View style={styles.headerActions}><LanguageButton /><Pressable accessibilityRole="button" accessibilityLabel={copy.inbox} onPress={() => router.push("/inbox")} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}><Icon name="notifications-outline" size={23} tint={color.text} /></Pressable></View>, tabBarIcon: jobsIcon }} />
      <Tabs.Screen name="saved" options={{ title: copy.saved, tabBarIcon: savedIcon }} />
      <Tabs.Screen name="applications" options={{ title: copy.applications, tabBarIcon: applicationsIcon, headerRight: inbox }} />
      <Tabs.Screen name="profile" options={{ title: copy.profile, tabBarIcon: profileIcon }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  inbox: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16 },
  inboxLabel: { color: color.brand, fontSize: 14, fontWeight: "600" },
  headerActions: { flexDirection: "row", alignItems: "center", paddingRight: 8 },
  iconButton: { minWidth: 48, minHeight: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  pressed: { backgroundColor: color.panel },
});
