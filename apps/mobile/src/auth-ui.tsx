import { forwardRef, useState, type ComponentRef, type PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { useAccessCopy } from "./access-copy";
import { Field, Icon, color, radius, space, typography } from "./ui";

export function AuthIntro({ title, description, verified = false }: { title?: string; description: string; verified?: boolean }) {
  return <View style={styles.intro}>
    {verified && <View style={styles.verified}><Icon name="checkmark-circle-outline" tint={color.success} size={32} /></View>}
      {title && <Text accessibilityRole="header" style={styles.title}>{title}</Text>}
      <Text style={styles.description}>{description}</Text>
  </View>;
}

export function AuthForm({ children }: PropsWithChildren) {
  return <View style={styles.form}>{children}</View>;
}

export function AuthSteps({ verifying }: { verifying: boolean }) {
  const { access } = useAccessCopy();
  return <View accessibilityLabel={verifying ? access.verificationStep : access.detailsStep} accessible style={styles.steps}>
    {[access.detailsStep, access.verificationStep].map((label, index) => {
      const active = index === (verifying ? 1 : 0);
      return <View key={label} style={styles.step}>
        <View style={[styles.stepNumber, active && styles.activeStep]}><Text style={[styles.stepNumberText, active && styles.activeStepText]}>{index + 1}</Text></View>
        <Text style={[styles.stepLabel, active && styles.activeStepLabel]}>{label}</Text>
      </View>;
    })}
  </View>;
}

export const PasswordField = forwardRef<ComponentRef<typeof TextInput>, TextInputProps & { label: string; error?: string; hint?: string }>(
  function PasswordField(props, ref) {
    const [visible, setVisible] = useState(false);
    const { access } = useAccessCopy();
    return <Field {...props} ref={ref} autoCapitalize="none" autoCorrect={false} secureTextEntry={!visible}
      trailing={<Pressable accessibilityRole="button" accessibilityLabel={visible ? access.hidePassword : access.showPassword} accessibilityState={{ selected: visible, disabled: props.editable === false }} disabled={props.editable === false} onPress={() => setVisible((value) => !value)} style={styles.visibility}>
        <Icon name={visible ? "eye-off-outline" : "eye-outline"} />
      </Pressable>}
    />;
  },
);

const styles = StyleSheet.create({
  intro: { gap: space.sm, paddingTop: space.sm, paddingBottom: space.sm },
  verified: { width: 56, height: 56, borderRadius: radius.full, backgroundColor: color.successSurface, alignItems: "center", justifyContent: "center", marginBottom: space.sm },
  title: { ...typography.title, color: color.text },
  description: { ...typography.body, color: color.subtle },
  form: { gap: space.page },
  steps: { flexDirection: "row", gap: space.xl, flexWrap: "wrap", paddingVertical: space.sm },
  step: { flexDirection: "row", gap: 8, alignItems: "center" },
  stepNumber: { minWidth: 28, minHeight: 28, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 14, backgroundColor: color.muted, justifyContent: "center", alignItems: "center" },
  stepNumberText: { color: color.subtle, fontSize: 13, fontWeight: "700" },
  activeStep: { backgroundColor: color.brand },
  activeStepText: { color: color.onBrand },
  stepLabel: { color: color.subtle, fontSize: 14, lineHeight: 22 },
  activeStepLabel: { color: color.brandDark, fontWeight: "600" },
  visibility: { minHeight: 48, minWidth: 48, alignItems: "center", justifyContent: "center" },
});
