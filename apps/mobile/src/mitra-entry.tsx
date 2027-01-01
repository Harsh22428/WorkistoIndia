import { useMutation, useQuery } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { z } from "zod";
import { httpBase } from "./api";
import { useProfileCopy } from "./profile-copy";
import { useSession } from "./session";
import { Action, Notice } from "./ui";

const eligibility = z.object({ available: z.boolean(), eligible: z.boolean(), minimum_score: z.number(), score: z.number() });

export function MitraEntry({ accountId }: { accountId: number }) {
  const { candidateRequest } = useSession();
  const { language, profile, problem } = useProfileCopy();
  const router = useRouter();
  const hindi = language === "hi";
  const status = useQuery({ queryKey: ["candidate", accountId, "mitra"], queryFn: ({ signal }) => candidateRequest(accountId, "/api/candidate/mitra/status", eligibility, { signal }) });
  const handoff = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      const portal = `${httpBase(process.env.EXPO_PUBLIC_WEB_BASE_URL)}/mitra`;
      const { code } = await candidateRequest(accountId, "/api/candidate/mitra/web-handoff", z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }), { method: "POST" });
      await WebBrowser.openBrowserAsync(`${portal}#handoff=${encodeURIComponent(code)}`);
    },
  });
  if (!status.data?.available) return null;
  const message = handoff.error ? problem(handoff.error) : status.data.eligible
    ? (hindi ? "नामांकन और कमाई देखने के लिए Jobodaya वेबसाइट खोलें।" : "Open the Jobodaya website for enrollment and earnings.")
    : (hindi ? `जारी रखने के लिए अपनी प्रोफ़ाइल ${status.data.minimum_score}% तक पूरी करें।` : `Complete ${status.data.minimum_score}% of your profile to continue.`);
  return <Notice title="Jobodaya Mitra" description={message}>
    {status.data.eligible ? <Action label={hindi ? "Mitra खोलें" : "Open Mitra"} onPress={() => handoff.mutate()} secondary busy={handoff.isPending} />
      : <Action label={profile.edit} onPress={() => router.push("/onboarding")} secondary />}
  </Notice>;
}
