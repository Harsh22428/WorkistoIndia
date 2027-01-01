import type { ConfigContext, ExpoConfig } from "expo/config";

export default function config({ config: base }: ConfigContext): Partial<ExpoConfig> {
  const value = process.env.EXPO_PUBLIC_WEB_BASE_URL?.trim();
  const googleServicesFile = process.env.JOBODAYA_GOOGLE_SERVICES_FILE?.trim();
  const url = value ? new URL(value) : null;
  if (url && (url.protocol !== "https:" || url.username || url.password || url.port || url.pathname !== "/" || url.search || url.hash)) {
    throw new Error("EXPO_PUBLIC_WEB_BASE_URL must be a plain HTTPS website origin");
  }

  return {
    ...base,
    extra: { ...base.extra, candidatePush: !!googleServicesFile },
    plugins: [
      ...(base.plugins ?? []),
      ["expo-image-picker", { cameraPermission: false, microphonePermission: false }],
      ["expo-location", { isAndroidBackgroundLocationEnabled: false, isAndroidForegroundServiceEnabled: false }],
      ...(googleServicesFile ? [["expo-notifications", { defaultChannel: "jobodaya-application-updates" }] as [string, object]] : []),
    ],
    android: {
      ...base.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
      ...(url ? { intentFilters: [
        { action: "VIEW", autoVerify: true, data: [{ scheme: "https", host: url.hostname, pathPrefix: "/jobs/" }, { scheme: "https", host: url.hostname, path: "/ref/candidate" }], category: ["BROWSABLE", "DEFAULT"] },
      ] } : {}),
    },
  };
}
