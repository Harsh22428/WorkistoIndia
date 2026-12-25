import Ionicons from "@expo/vector-icons/Ionicons";
import { forwardRef, useState, type ComponentProps, type ComponentRef, type PropsWithChildren, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle } from "react-native";

export const color = {
  page: "#f8fafc",
  surface: "#ffffff",
  panel: "#eef4ff",
  text: "#0f172a",
  subtle: "#475569",
  border: "#e2e8f0",
  brand: "#1f43f0",
  brandDark: "#1933c5",
  accent: "#c2410c",
  onBrand: "#f8faff",
  success: "#047857",
  successSurface: "#ecfdf5",
  error: "#b91c1c",
  errorSurface: "#fef2f2",
  muted: "#e5eaf3",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, page: 20, xl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 16, full: 999 } as const;
export const typography = {
  title: { fontSize: 26, lineHeight: 36, fontWeight: "700" },
  heading: { fontSize: 20, lineHeight: 28, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 24 },
  label: { fontSize: 14, lineHeight: 21, fontWeight: "600" },
  caption: { fontSize: 13, lineHeight: 20 },
} as const satisfies Record<string, TextStyle>;

export type IconName = ComponentProps<typeof Ionicons>["name"];

export function Icon({ name, size = 22, tint = color.subtle }: { name: IconName; size?: number; tint?: string }) {
  return <Ionicons name={name} size={size} color={tint} accessible={false} />;
}

export function Action({ label, onPress, secondary, busy, disabled, icon }: {
  label: string; onPress: () => void; secondary?: boolean; busy?: boolean; disabled?: boolean; icon?: IconName;
}) {
  const inactive = !!busy || !!disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: !!busy, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.action, secondary && styles.secondary, pressed && (secondary ? styles.secondaryPressed : styles.pressed), disabled && styles.disabled]}
    >
      {busy ? <ActivityIndicator color={secondary ? color.brand : color.onBrand} /> : icon && <Icon name={icon} tint={secondary ? color.brand : color.onBrand} size={20} />}
      <Text style={[styles.actionLabel, secondary && styles.secondaryLabel]}>{label}</Text>
    </Pressable>
  );
}

export function Notice({ title, description, children }: PropsWithChildren<{ title: string; description?: string }>) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.notice}>
      <Text accessibilityRole="header" style={styles.noticeTitle}>{title}</Text>
      {description && <Text style={styles.noticeDescription}>{description}</Text>}
      {children}
    </View>
  );
}

export const Field = forwardRef<ComponentRef<typeof TextInput>, TextInputProps & { label: string; error?: string; hint?: string; trailing?: ReactNode }>(
  function Field({ label, style, error, hint, trailing, onFocus, onBlur, ...props }, ref) {
    const [focused, setFocused] = useState(false);
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <View style={[styles.inputFrame, focused && styles.inputFocused, !!error && styles.inputInvalid, props.editable === false && styles.inputDisabled]}>
          <TextInput
            {...props}
            ref={ref}
            accessibilityLabel={label}
            accessibilityHint={error ?? hint ?? props.accessibilityHint}
            placeholderTextColor={color.subtle}
            selectionColor={color.brand}
            onFocus={(event) => { setFocused(true); onFocus?.(event); }}
            onBlur={(event) => { setFocused(false); onBlur?.(event); }}
            style={[styles.input, props.multiline && styles.multiline, style]}
          />
          {trailing}
        </View>
        {(error || hint) && <Text accessibilityLiveRegion={error ? "polite" : "none"} style={[styles.hint, !!error && styles.fieldError]}>{error ?? hint}</Text>}
      </View>
    );
  },
);

export function MenuRow({ label, detail, icon, onPress, destructive, busy }: {
  label: string; detail?: string; icon: IconName; onPress: () => void; destructive?: boolean; busy?: boolean;
}) {
  const tint = destructive ? color.error : color.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: !!busy, disabled: !!busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}
    >
      <View style={[styles.menuIcon, destructive && styles.destructiveIcon]}><Icon name={icon} tint={destructive ? color.error : color.brand} size={22} /></View>
      <View style={styles.menuContent}>
        <Text style={[styles.menuLabel, { color: tint }]}>{label}</Text>
        {detail && <Text style={styles.hint}>{detail}</Text>}
      </View>
      {busy ? <ActivityIndicator color={color.brand} /> : <Icon name="chevron-forward" size={18} />}
    </Pressable>
  );
}

export function LoadingRows({ label, count = 3 }: { label: string; count?: number }) {
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} style={styles.loadingRows}>
    {Array.from({ length: count }, (_, index) => <View key={index} importantForAccessibility="no-hide-descendants" style={styles.loadingRow}>
      <View style={[styles.loadingLine, { width: "68%", height: 18 }]} />
      <View style={[styles.loadingLine, { width: "45%" }]} />
      <View style={[styles.loadingLine, { width: "56%" }]} />
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  action: { minHeight: 52, paddingHorizontal: space.xl, paddingVertical: space.md, borderRadius: radius.full, backgroundColor: color.brand, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm },
  secondary: { backgroundColor: color.panel },
  actionLabel: { color: color.onBrand, fontSize: 16, lineHeight: 23, fontWeight: "700", textAlign: "center", flexShrink: 1 },
  secondaryLabel: { color: color.brand },
  pressed: { backgroundColor: color.brandDark },
  secondaryPressed: { backgroundColor: color.muted },
  disabled: { opacity: 0.55 },
  notice: { gap: space.md, padding: space.page, borderRadius: radius.lg, borderCurve: "continuous", backgroundColor: color.panel },
  noticeTitle: { color: color.text, fontSize: 19, lineHeight: 27, fontWeight: "700" },
  noticeDescription: { color: color.subtle, fontSize: 15, lineHeight: 23 },
  field: { gap: 7 },
  label: { color: color.text, ...typography.label },
  inputFrame: { minHeight: 52, borderWidth: 1, borderColor: color.border, borderRadius: 12, backgroundColor: color.surface, flexDirection: "row", alignItems: "center" },
  inputFocused: { borderColor: color.brand, backgroundColor: color.surface },
  inputInvalid: { borderColor: color.error },
  inputDisabled: { backgroundColor: color.page },
  input: { minWidth: 0, flex: 1, minHeight: 50, paddingHorizontal: 14, paddingVertical: 11, color: color.text, fontSize: 16, lineHeight: 24 },
  multiline: { textAlignVertical: "top" },
  hint: { color: color.subtle, fontSize: 14, lineHeight: 21 },
  fieldError: { color: color.error },
  menuRow: { minHeight: 64, paddingHorizontal: space.md, paddingVertical: space.lg, flexDirection: "row", alignItems: "center", gap: space.lg },
  menuPressed: { backgroundColor: color.panel },
  menuIcon: { width: 32, height: 32, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  destructiveIcon: { backgroundColor: color.errorSurface },
  menuContent: { flex: 1, minWidth: 0, gap: 3 },
  menuLabel: { fontSize: 16, lineHeight: 23, fontWeight: "600" },
  loadingRows: { gap: 1 },
  loadingRow: { backgroundColor: color.surface, padding: space.page, borderBottomWidth: 1, borderBottomColor: color.border, gap: space.lg },
  loadingLine: { height: 12, borderRadius: 4, backgroundColor: color.muted },
});
