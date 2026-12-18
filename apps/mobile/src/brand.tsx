import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocale } from "./locale";
import { Icon, color, radius, space } from "./ui";

export function BrandTitle() {
  return <View accessibilityLabel="Jobodaya" accessible><Text style={styles.name}>Jobodaya<Text style={styles.dot}>.</Text></Text></View>;
}

export function LanguageButton() {
  const { language, toggleLanguage, text } = useLocale();
  return <Pressable accessibilityRole="button" accessibilityLabel={text.language} onPress={toggleLanguage} style={({ pressed }) => [styles.language, pressed && styles.pressed]}>
      <Icon name="language-outline" tint={color.brandDark} size={18} />
      <Text style={styles.languageText}>{language === "hi" ? "English" : "हिन्दी"}</Text>
    </Pressable>;
}

const styles = StyleSheet.create({
  name: { color: color.brandDark, fontWeight: "800", fontSize: 23, lineHeight: 32 },
  dot: { color: color.accent },
  language: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.full },
  languageText: { fontSize: 14, lineHeight: 22, fontWeight: "600", color: color.brandDark },
  pressed: { backgroundColor: color.panel },
});
