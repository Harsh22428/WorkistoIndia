import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { Image, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { httpBase } from "./api";
import { ok } from "./candidate-data";
import { useProfileCopy } from "./profile-copy";
import { useSession } from "./session";
import { Action, color } from "./ui";

function permittedPhoto(value: string | null | undefined) {
  if (!value) return null;
  try {
    const origin = new URL(httpBase(process.env.EXPO_PUBLIC_SUPABASE_URL)).origin;
    const url = new URL(value);
    return url.origin === origin && url.pathname.startsWith("/storage/v1/object/sign/") ? value : null;
  } catch { return null; }
}

export function ProfilePhoto({ accountId, photo }: { accountId: number; photo?: string | null }) {
  const { profile, problem } = useProfileCopy();
  const { candidateRequest } = useSession();
  const cache = useQueryClient();
  const uri = permittedPhoto(photo);
  const change = useMutation({
    mutationFn: async (action: "choose" | "remove") => {
      if (action === "remove") {
        await candidateRequest(accountId, "/api/candidate/photo", ok, { method: "DELETE" });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (picked.canceled) return;
      const image = picked.assets[0];
      if (!image || (image.fileSize ?? 0) > 3 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(image.mimeType ?? "image/jpeg")) {
        throw new Error("photo_limit");
      }
      const body = new FormData();
      body.append("file", { uri: image.uri, name: "profile-photo", type: image.mimeType ?? "image/jpeg" } as unknown as Blob);
      await candidateRequest(accountId, "/api/candidate/photo-upload", z.object({ photo_url: z.string().nullable() }), { method: "POST", body, timeoutMs: 45_000 });
    },
    onSettled: () => Promise.all([
      cache.invalidateQueries({ queryKey: ["candidate", accountId, "profile"] }),
      cache.invalidateQueries({ queryKey: ["candidate", accountId, "mitra"] }),
    ]),
  });

  return <View style={styles.box}>
    {uri && <Image source={{ uri, cache: "reload" }} accessibilityLabel={profile.photo} style={styles.image} />}
    <Action label={profile.uploadPhoto} secondary busy={change.isPending} onPress={() => change.mutate("choose")} />
    {photo && !change.isPending && <Action label={profile.removePhoto} secondary onPress={() => change.mutate("remove")} />}
    {change.error && <Text accessibilityLiveRegion="polite" style={styles.detail}>{change.error.message === "photo_limit" ? profile.photoLimit : problem(change.error)}</Text>}
  </View>;
}

const styles = StyleSheet.create({ box: { gap: 8 }, image: { width: 72, height: 72, borderRadius: 36 }, detail: { fontSize: 15, color: color.subtle } });
