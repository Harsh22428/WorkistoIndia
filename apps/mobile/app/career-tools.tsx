import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Image, Share, StyleSheet, Text } from "react-native";
import { z } from "zod";
import { AccountPage, AccountPanel } from "../src/account-ui";
import { httpBase } from "../src/api";
import { useProfileCopy } from "../src/profile-copy";
import { useShareRewards } from "../src/share-rewards";
import { useSession } from "../src/session";
import { Action, Notice, color } from "../src/ui";

const analysisShape = z.object({
  score: z.number(), has_resume: z.boolean(),
  analysis: z.object({ factors: z.record(z.number()), suggestions: z.array(z.string()) }).nullable(),
});
const viewsShape = z.object({ total: z.number().nullable(), views: z.array(z.object({ created_at: z.string() })) });
const templates = { simple: ["Simple", "साधारण"], modern: ["Modern", "आधुनिक"], corporate: ["Corporate", "कॉर्पोरेट"], ats: ["ATS-friendly", "ATS के अनुकूल"] } as const;
const factors = [
  { key: "keyword_match", max: 30, en: "Keywords", hi: "कीवर्ड" },
  { key: "skills_section", max: 20, en: "Skills", hi: "कौशल" },
  { key: "experience_clarity", max: 20, en: "Experience", hi: "अनुभव" },
  { key: "formatting", max: 15, en: "Formatting", hi: "फ़ॉर्मैट" },
  { key: "summary_section", max: 15, en: "Summary", hi: "सारांश" },
];

export default function CareerToolsScreen() {
  const { state } = useSession();
  return <AccountPage>{state.status === "candidate" ? <CareerTools key={state.account.id} accountId={state.account.id} /> : <AccountPanel />}</AccountPage>;
}

function CareerTools({ accountId }: { accountId: number }) {
  const router = useRouter();
  const { candidateRequest } = useSession();
  const { copy, language, locale, profile, problem, text } = useProfileCopy();
  const hindi = language === "hi";
  const [template, setTemplate] = useState<keyof typeof templates>("simple");
  const analysis = useQuery({ queryKey: ["candidate", accountId, "resume-analysis"], queryFn: ({ signal }) => candidateRequest(accountId, "/api/candidate/analyze-resume", analysisShape, { signal }) });
  const views = useQuery({ queryKey: ["candidate", accountId, "profile-views"], queryFn: ({ signal }) => candidateRequest(accountId, "/api/candidate/profile-views", viewsShape, { signal }) });
  const rewards = useShareRewards(accountId);
  const preview = useMutation({
    gcTime: 0,
    mutationFn: () => candidateRequest(accountId, "/api/candidate/generate-resume", z.object({
      image: z.string().startsWith("data:image/jpeg;base64,"), width: z.number().positive(), height: z.number().positive(),
    }), { method: "POST", body: { template, preview: true }, timeoutMs: 60_000 }),
  });
  const generate = useMutation({
    gcTime: 0,
    mutationFn: async (action: "download" | "share") => {
      const { url } = await candidateRequest(accountId, "/api/candidate/generate-resume", z.object({ url: z.string().url() }), { method: "POST", body: { template }, timeoutMs: 60_000 });
      const signed = new URL(url);
      const storage = new URL(httpBase(process.env.EXPO_PUBLIC_SUPABASE_URL));
      if (signed.origin !== storage.origin || !signed.pathname.startsWith("/storage/v1/object/sign/")) throw new Error("resume_link_unavailable");
      if (action === "share") await Share.share({ message: signed.href });
      else await WebBrowser.openBrowserAsync(signed.href);
    },
  });
  const format = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  const days = new Map<string, number>();
  for (const row of views.data?.views ?? []) {
    const time = Date.parse(row.created_at);
    if (Number.isFinite(time)) {
      const day = date.format(time);
      days.set(day, (days.get(day) ?? 0) + 1);
    }
  }

  return <>
    <Notice title={hindi ? "रिज़्यूमे बनाएँ" : "Generate resume"} description={hindi ? "अपनी प्रोफ़ाइल से PDF बनाएँ।" : "Create a PDF using your saved profile."}>
      {(Object.keys(templates) as (keyof typeof templates)[]).map((key) => {
        const selected = key === template;
        return <Action key={key} secondary={!selected} disabled={generate.isPending || preview.isPending} label={`${selected ? "✓ " : ""}${templates[key][hindi ? 1 : 0]}`} onPress={() => { setTemplate(key); preview.reset(); generate.reset(); }} />;
      })}
      <Action label={hindi ? "प्रीव्यू देखें" : "Preview resume"} busy={preview.isPending} disabled={generate.isPending} onPress={() => preview.mutate()} />
      {preview.error && <Text accessibilityLiveRegion="polite" style={styles.error}>{problem(preview.error)}</Text>}
      {preview.data && <Image accessible accessibilityLabel={hindi ? "आपके रिज़्यूमे का प्रीव्यू" : "Your resume preview"} resizeMode="contain" source={{ uri: preview.data.image }} style={{ width: "100%", aspectRatio: preview.data.width / preview.data.height }} />}
      {rewards.isPending ? <Text style={styles.line}>{copy.loading}</Text> : rewards.isError ?
        <><Text accessibilityLiveRegion="polite" style={styles.error}>{problem(rewards.error)}</Text><Action label={text.retry} secondary onPress={() => void rewards.refetch()} /></> :
        rewards.data.resume_unlocked ? <>
          <Action label={hindi ? "PDF डाउनलोड करें" : "Open PDF to download"} busy={generate.isPending && generate.variables === "download"} disabled={generate.isPending && generate.variables !== "download"} onPress={() => generate.mutate("download")} />
          <Action label={hindi ? "अस्थायी PDF लिंक शेयर करें" : "Share a temporary PDF link"} secondary busy={generate.isPending && generate.variables === "share"} disabled={generate.isPending && generate.variables !== "share"} onPress={() => generate.mutate("share")} />
          {generate.error && <Text accessibilityLiveRegion="polite" style={styles.error}>{problem(generate.error)}</Text>}
        </> : <Text accessibilityLiveRegion="polite" style={styles.line}>{hindi
          ? `डाउनलोड और शेयर करने के लिए ${format.format(5)} योग्य रेफ़रल चाहिए। अभी ${format.format(rewards.data.qualified)}/${format.format(5)} हैं।`
          : `Download and sharing unlock at ${format.format(5)} qualified referrals. Your progress: ${format.format(rewards.data.qualified)}/${format.format(5)}.`}</Text>}
    </Notice>
    <Notice title={hindi ? "ATS रिज़्यूमे जाँच" : "ATS resume analysis"}>
      {analysis.isPending && <Text style={styles.line}>{copy.loading}</Text>}
      {analysis.isError && <><Text style={styles.line}>{problem(analysis.error)}</Text><Action label={text.retry} secondary onPress={() => void analysis.refetch()} /></>}
      {analysis.data?.analysis && <>
        <Text style={styles.score}>{format.format(analysis.data.score)} / 100</Text>
        {factors.map((factor) => <Text key={factor.key} style={styles.line}>{factor[language]} · {format.format(analysis.data?.analysis?.factors[factor.key] ?? 0)} / {format.format(factor.max)}</Text>)}
        {analysis.data.analysis.suggestions.map((suggestion, index) => <Text key={index} style={styles.line}>• {suggestion}</Text>)}
      </>}
      {analysis.data && !analysis.data.analysis && <Text style={styles.line}>{analysis.data.has_resume
        ? hindi ? "इस PDF में पढ़ने योग्य टेक्स्ट नहीं मिला। टेक्स्ट वाला PDF अपलोड करें।" : "This PDF has no readable text. Upload a text-based PDF for analysis."
        : hindi ? "जाँच के लिए PDF रिज़्यूमे अपलोड करें।" : "Upload a PDF resume to see an analysis."}</Text>}
      <Action label={profile.manageResume} secondary onPress={() => router.push("/resume")} />
    </Notice>
    <Notice title={hindi ? "प्रोफ़ाइल व्यू" : "Profile views"}>
      {views.isPending && <Text style={styles.line}>{copy.loading}</Text>}
      {views.isError && <><Text style={styles.line}>{problem(views.error)}</Text><Action label={text.retry} secondary onPress={() => void views.refetch()} /></>}
      {views.data && <>
        <Text style={styles.score}>{format.format(views.data.total ?? 0)}</Text>
        {!!days.size && <Text style={styles.line}>{hindi ? "पिछले 50 व्यू, तारीख के अनुसार" : "Latest 50 views by date"}</Text>}
        {[...days].map(([day, count]) => <Text key={day} style={styles.line}>{day} · {format.format(count)}</Text>)}
      </>}
    </Notice>
  </>;
}

const styles = StyleSheet.create({
  line: { color: color.subtle, fontSize: 15, lineHeight: 22 },
  error: { color: color.error, fontSize: 15, lineHeight: 22 },
  score: { color: color.brand, fontSize: 23, lineHeight: 30, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
