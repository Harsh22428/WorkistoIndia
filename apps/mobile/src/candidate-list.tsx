import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCandidateCopy } from "./candidate-copy";
import { Action, Icon, LoadingRows, Notice, color } from "./ui";

type Row = { id: number; jobId?: number; title: string; details?: string; status?: string; messageLabel?: string };

export function CandidateList({ rows, empty, pending, error, refreshing, refresh, footer }: {
  rows: Row[]; empty: string; pending: boolean; error: unknown; refreshing: boolean; refresh: () => void; footer?: ReactElement;
}) {
  const { copy, text, problem } = useCandidateCopy();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  return (
    <FlatList
      data={rows}
      keyExtractor={(item) => String(item.id)}
      refreshing={refreshing}
      onRefresh={refresh}
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.list, { paddingBottom: bottom + 24 }]}
      ItemSeparatorComponent={() => <View style={styles.divider} />}
      ListEmptyComponent={pending ? <LoadingRows label={copy.loading} /> : error ? (
        <Notice title={copy.failed} description={problem(error)}><Action label={text.retry} onPress={refresh} /></Notice>
      ) : <Notice title={empty}><Action label={copy.browse} secondary onPress={() => router.navigate("/")} /></Notice>}
      ListHeaderComponent={rows.length && error ? <Text style={styles.error} accessibilityLiveRegion="polite">{problem(error)}</Text> : undefined}
      ListFooterComponent={footer}
      renderItem={({ item }) => {
        const content = (
          <>
            <Text style={styles.title}>{item.title}</Text>
            {item.details && <Text style={styles.details}>{item.details}</Text>}
            {item.status && <View style={styles.statusPill}><Text style={styles.status}>{item.status}</Text></View>}
          </>
        );
        return <View style={styles.row}>
          {item.jobId ? <Pressable accessibilityRole="link" style={({ pressed }) => [styles.link, pressed && styles.pressed]} onPress={() => router.push({ pathname: "/jobs/[id]", params: { id: String(item.jobId) } })}><View style={styles.content}>{content}</View><Icon name="chevron-forward" size={18} /></Pressable> : content}
          {item.messageLabel && <Action label={item.messageLabel} secondary onPress={() => router.push({ pathname: "/application-chat", params: { application: String(item.id) } })} />}
        </View>;
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: color.surface },
  list: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 20, paddingTop: 8 },
  row: { minHeight: 72, paddingVertical: 20, gap: 12, backgroundColor: color.surface },
  link: { gap: 12, minHeight: 48, flexDirection: "row", alignItems: "center" },
  content: { flex: 1, minWidth: 0, gap: 8 },
  title: { color: color.text, fontSize: 18, lineHeight: 26, fontWeight: "700" },
  details: { color: color.subtle, fontSize: 14, lineHeight: 22 },
  statusPill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 7, backgroundColor: color.panel },
  status: { color: color.brand, fontSize: 14, lineHeight: 21, fontWeight: "600" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: color.border },
  pressed: { backgroundColor: color.panel },
  error: { color: color.error, fontSize: 14, lineHeight: 22, paddingBottom: 16 },
});
