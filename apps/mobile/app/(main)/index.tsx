import { JobCardActions } from "../../src/job-card-actions";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { JOB_TYPES, JOINING_URGENCIES, joiningLabels } from "@workisto/shared";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { useState } from "react";
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { jobTypeLabel, salary } from "../../src/job-display";
import { listCategories, listSectors, searchJobs, type JobFilters } from "../../src/jobs";
import { errorText, useLocale } from "../../src/locale";
import { Action, Field, Icon, LoadingRows, Notice, color, radius, space, typography } from "../../src/ui";

const emptyFilters: JobFilters = { role: "", city: "" };

export default function JobsScreen() {
  const language = useLocale();
  const { text, locale } = language;
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [advanced, setAdvanced] = useState(false);
  const [locating, setLocating] = useState(false);
  const [searchError, setSearchError] = useState<string>();
  const hindi = language.language === "hi";
  const sectors = useQuery({ queryKey: ["job-sectors"], enabled: advanced, queryFn: ({ signal }) => listSectors(signal), staleTime: 5 * 60_000 });
  const categories = useQuery({ queryKey: ["job-categories"], enabled: advanced && !!draft.sector, queryFn: ({ signal }) => listCategories(signal), staleTime: 5 * 60_000 });
  const jobs = useInfiniteQuery({
    queryKey: ["public-jobs", filters],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => searchJobs(filters, pageParam, signal),
    getNextPageParam: (page) => page.page * page.limit < page.total ? page.page + 1 : undefined,
    gcTime: filters.near ? 0 : 5 * 60_000,
  });
  const entries = jobs.data?.pages.flatMap((page) => page.jobs) ?? [];
  const listings = Array.from(new Map(entries.map((job) => [job.id, job])).values());
  const total = jobs.data?.pages[0]?.total;
  const filtered = Object.values(filters).some(Boolean);
  const filterCount = [filters.sort, filters.urgency, filters.type, filters.salary || filters.salaryMax, filters.experience, filters.sector, filters.category].filter(Boolean).length;

  function applySearch(input: JobFilters) {
    const next = { ...input, role: input.role.trim(), city: input.city.trim() };
    if ([next.salary, next.salaryMax].some((amount) => amount && !/^\d{1,9}$/.test(amount)) || next.experience && (!/^\d{1,2}$/.test(next.experience) || Number(next.experience) > 60)) {
      setSearchError(hindi ? "मान्य वेतन और 0 से 60 वर्ष के बीच अनुभव दर्ज करें।" : "Enter a valid salary and experience between 0 and 60 years.");
      return false;
    }
    if (next.salary && next.salaryMax && Number(next.salaryMax) < Number(next.salary)) {
      setSearchError(hindi ? "अधिकतम वेतन न्यूनतम वेतन के बराबर या उससे अधिक होना चाहिए।" : "Maximum salary must be at least the minimum salary.");
      return false;
    }
    setSearchError(undefined);
    const same = JSON.stringify(filters) === JSON.stringify(next);
    if (same) void jobs.refetch();
    else setFilters(next);
    return true;
  }
  const search = () => { Keyboard.dismiss(); if (applySearch(draft)) setAdvanced(false); };

  async function nearby() {
    if (locating) return;
    if (draft.near) {
      const next = { ...draft, near: undefined };
      setDraft(next);
      applySearch(next);
      return;
    }
    setLocating(true);
    setSearchError(undefined);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error("location_denied");
      const position = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
        new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("location_timeout")), 8_000); }),
      ]);
      const near = { lat: Number(position.coords.latitude.toFixed(2)), lng: Number(position.coords.longitude.toFixed(2)) };
      const next = { ...draft, city: "", near, sort: undefined };
      setDraft(next);
      applySearch(next);
    } catch {
      setSearchError(hindi ? "लोकेशन नहीं मिली। शहर से खोजें।" : "Location is unavailable. You can search by city.");
    } finally {
      if (timeout) clearTimeout(timeout);
      setLocating(false);
    }
  }

  function clear() {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setSearchError(undefined);
    setAdvanced(false);
  }

  return (
    <FlatList
      style={styles.screen}
      data={listings}
      keyExtractor={(job) => String(job.id)}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.page, { paddingBottom: bottom + 20 }]}
      refreshing={jobs.isRefetching}
      onRefresh={() => void jobs.refetch()}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={(
        <View style={styles.header}>
          <View style={styles.searchForm}>
            <View style={styles.searchBar}>
              <Icon name="search-outline" size={22} tint={color.brandDark} />
              <TextInput
              accessibilityLabel={text.role}
              placeholder={text.rolePlaceholder}
              placeholderTextColor={color.subtle}
              selectionColor={color.brand}
              style={styles.searchInput}
              value={draft.role}
              maxLength={100}
              onChangeText={(role) => setDraft((previous) => ({ ...previous, role }))}
              returnKeyType="search"
              onSubmitEditing={search}
              />
              <Pressable accessibilityRole="button" accessibilityLabel={text.search} onPress={search} style={({ pressed }) => [styles.searchSubmit, pressed && styles.searchSubmitPressed]}><Icon name="arrow-forward" size={22} tint={color.onBrand} /></Pressable>
            </View>
            <View style={styles.quickActions}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${text.city}: ${draft.city || (hindi ? "सभी शहर" : "All locations")}`} accessibilityState={{ expanded: advanced }} onPress={() => setAdvanced(!advanced)} style={({ pressed }) => [styles.locationButton, pressed && styles.pressed]}>
                <Icon name="location-outline" size={18} tint={color.brandDark} />
                <Text numberOfLines={1} style={styles.locationLabel}>{draft.near ? (hindi ? "आस-पास" : "Nearby") : draft.city || (hindi ? "सभी शहर" : "All locations")}</Text>
                <Icon name="chevron-down" size={14} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: !!draft.near, busy: locating, disabled: locating }} disabled={locating} onPress={() => void nearby()} style={({ pressed }) => [styles.nearButton, draft.near && styles.filtersOpen, pressed && styles.pressed]}>
                <Icon name={draft.near ? "location" : "locate-outline"} tint={color.brandDark} size={18} />
                <Text style={styles.utilityLabel}>{locating ? (hindi ? "खोज जारी…" : "Locating…") : (hindi ? "मेरे पास" : "Near me")}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: advanced }} onPress={() => setAdvanced(!advanced)} style={({ pressed }) => [styles.filtersButton, advanced && styles.filtersOpen, pressed && styles.pressed]}>
                <Icon name="options-outline" tint={color.brandDark} size={18} />
                <Text style={styles.filtersLabel}>{hindi ? "फ़िल्टर" : "Filters"}{filterCount > 0 ? ` (${filterCount})` : ""}</Text>
              </Pressable>
            </View>
            {advanced && <View style={styles.filters}>
            <View style={styles.filterHeading}><Text accessibilityRole="header" style={styles.filterTitle}>{hindi ? "अपनी खोज बदलें" : "Refine your search"}</Text><Pressable accessibilityRole="button" accessibilityLabel={hindi ? "फ़िल्टर बंद करें" : "Close filters"} onPress={() => setAdvanced(false)} style={({ pressed }) => [styles.closeFilters, pressed && styles.pressed]}><Icon name="close" size={23} /></Pressable></View>
            <Field label={text.city} placeholder={text.cityPlaceholder} value={draft.city} maxLength={100} onChangeText={(city) => setDraft((previous) => ({ ...previous, city, near: undefined }))} returnKeyType="search" onSubmitEditing={search} />
            <Text style={styles.label}>{hindi ? "क्रम" : "Sort by"}</Text>
            <View style={styles.types}>
              <FilterOption title={hindi ? "सबसे नई" : "Newest first"} selected={!draft.near && !draft.sort} onPress={() => setDraft({ ...draft, near: undefined, sort: undefined })} />
              <FilterOption title={hindi ? "सबसे अधिक वेतन" : "Highest salary"} selected={!draft.near && draft.sort === "salary_desc"} onPress={() => setDraft({ ...draft, near: undefined, sort: "salary_desc" })} />
            </View>
            <Text style={styles.label}>{hindi ? "कब जॉइन करना है" : "Joining urgency"}</Text>
            <View style={styles.types}>
              <FilterOption title={text.all} selected={!draft.urgency} onPress={() => setDraft({ ...draft, urgency: undefined })} />
              {JOINING_URGENCIES.map(urgency => <FilterOption key={urgency} title={joiningLabels[urgency][hindi ? "hi" : "en"]} selected={draft.urgency === urgency} onPress={() => setDraft({ ...draft, urgency })} />)}
            </View>
            <Text style={styles.label}>{text.jobType}</Text>
            <View style={styles.types}>
              {[undefined, ...JOB_TYPES].map((type) => {
                const selected = type === draft.type;
                return (
                  <Pressable
                    key={type ?? "all"}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setDraft((previous) => ({ ...previous, type }))}
                    style={[styles.type, selected && styles.typeSelected]}
                  >
                    <Text style={[styles.typeLabel, selected && styles.typeLabelSelected]}>{type ? text[type] : text.all}</Text>
                  </Pressable>
                );
              })}
            </View>
              <Field label={hindi ? "न्यूनतम वेतन (₹)" : "Minimum salary (₹)"} keyboardType="number-pad" maxLength={9} value={draft.salary ?? ""} onChangeText={(salary) => setDraft({ ...draft, salary })} />
              <Field label={hindi ? "अधिकतम वेतन (₹)" : "Maximum salary (₹)"} keyboardType="number-pad" maxLength={9} value={draft.salaryMax ?? ""} onChangeText={(salaryMax) => setDraft({ ...draft, salaryMax })} />
              <Field label={hindi ? "आपका अनुभव (वर्ष)" : "Your experience (years)"} keyboardType="number-pad" maxLength={2} value={draft.experience ?? ""} onChangeText={(experience) => setDraft({ ...draft, experience })} />
              <Text style={styles.label}>{hindi ? "कार्य क्षेत्र" : "Sector"}</Text>
              <View style={styles.types}>{sectors.data?.sectors.map((item) => <FilterOption key={item.slug} title={hindi ? item.name_hi ?? item.name_en : item.name_en} selected={draft.sector === item.slug} onPress={() => setDraft({ ...draft, sector: draft.sector === item.slug ? undefined : item.slug, category: undefined })} />)}</View>
              {!!draft.sector && <>
                <Text style={styles.label}>{hindi ? "श्रेणी" : "Category"}</Text>
                <View style={styles.types}>{categories.data?.categories.filter((item) => item.sector_slug === draft.sector).map((item) => <FilterOption key={item.slug} title={hindi ? item.name_hi ?? item.name_en : item.name_en} selected={draft.category === item.slug} onPress={() => setDraft({ ...draft, category: draft.category === item.slug ? undefined : item.slug })} />)}</View>
              </>}
              {(sectors.isPending || !!draft.sector && categories.isPending) && <Text style={styles.hint}>{text.loading}</Text>}
              {(sectors.isError || categories.isError) && <Action label={text.retry} secondary onPress={() => { void sectors.refetch(); if (draft.sector) void categories.refetch(); }} />}
              <Action label={hindi ? "फ़िल्टर लागू करें" : "Apply filters"} onPress={search} />
            </View>}
            {searchError && <Text accessibilityLiveRegion="polite" style={[styles.errorText, styles.inlineError]}>{searchError}</Text>}
          </View>
          <View style={styles.resultsHeading}><View style={styles.resultText}><Text accessibilityRole="header" style={styles.resultsTitle}>{hindi ? "नौकरियाँ खोजें" : "Explore jobs"}</Text>{total !== undefined && <Text style={styles.count}>{text.results(new Intl.NumberFormat(locale).format(total))}</Text>}</View>{filtered && <Pressable accessibilityRole="button" onPress={clear} style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}><Text style={styles.clearLabel}>{text.clear}</Text></Pressable>}</View>
          {jobs.isRefetchError && <Text accessibilityLiveRegion="polite" style={styles.errorText}>{text.stale}</Text>}
        </View>
      )}
      ListEmptyComponent={jobs.isPending ? <LoadingRows label={text.loading} /> : jobs.isError ? (
        <Notice title={text.loadError} description={errorText(jobs.error, text)}>
          <Action label={text.retry} onPress={() => void jobs.refetch()} secondary />
        </Notice>
      ) : (
        <Notice title={text.empty} description={filtered ? text.emptyHint : text.noListings}>
          {filtered && <Action label={text.clear} onPress={clear} secondary />}
        </Notice>
      )}
      renderItem={({ item }) => (
        <View style={styles.job}>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: "/jobs/[id]", params: { id: String(item.id) } })}
            style={({ pressed }) => [{ gap: space.sm }, pressed && styles.pressed]}
          >
            <View style={styles.companyRow}><View style={styles.companyMark}><Icon name="business-outline" size={23} tint={color.brandDark} /></View><View style={styles.companyText}>
              <Text style={styles.company}>{item.employers?.company_name || (hindi ? "नियोक्ता" : "Employer")}</Text>
              {item.employers?.verification_status === "verified" && <View style={styles.verifiedRow}><Icon name="shield-checkmark" size={13} tint={color.success} /><Text style={styles.verified}>{text.verified}</Text></View>}
            </View><Icon name="chevron-forward" size={19} /></View>
            <Text style={styles.jobTitle}>{item.job_title}</Text>
            <Text style={styles.jobSalary}>{salary(item, language)}</Text>
            <View style={styles.metadata}>
              <Text style={styles.verified}>{hindi ? "कोई शुल्क नहीं" : "No fees"}</Text>
              {item.created_at && Number.isFinite(Date.parse(item.created_at)) && <Text style={styles.metaLabel}>{hindi ? "प्रकाशित" : "Posted"} {new Date(item.created_at).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}</Text>}
              {item.location && <View style={styles.metaItem}><Icon name="location-outline" size={15} /><Text style={styles.metaLabel}>{item.location}</Text></View>}
              {jobTypeLabel(item.job_type, language) && <View style={styles.metaItem}><Icon name="time-outline" size={15} /><Text style={styles.metaLabel}>{jobTypeLabel(item.job_type, language)}{item.contract_terms && ` · ${item.contract_terms.months} ${hindi ? "महीने" : "mo"}`}</Text></View>}
              {item.distance_km != null && <Text style={styles.metaLabel}>{new Intl.NumberFormat(locale, { style: "unit", unit: "kilometer", maximumFractionDigits: 1 }).format(item.distance_km)}</Text>}
            </View>
          </Pressable>
          <JobCardActions job={item} />
        </View>
      )}
      ListFooterComponent={jobs.hasNextPage ? (
        <View style={styles.footer}>
          {jobs.isFetchNextPageError && <Text accessibilityLiveRegion="polite" style={styles.errorText}>{errorText(jobs.error, text)}</Text>}
          <Action
            label={jobs.isFetchNextPageError ? text.retry : text.more}
            busy={jobs.isFetchingNextPage}
            onPress={() => { if (!jobs.isFetching) void jobs.fetchNextPage(); }}
            secondary
          />
        </View>
      ) : undefined}
    />
  );
}

function FilterOption({ title, selected, onPress }: { title: string; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.type, selected && styles.typeSelected]}>
    <Text style={[styles.typeLabel, selected && styles.typeLabelSelected]}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.surface },
  page: { width: "100%", maxWidth: 680, alignSelf: "center" },
  header: { paddingTop: space.md, gap: space.page },
  searchForm: { gap: space.sm, paddingHorizontal: space.page },
  searchBar: { minHeight: 60, borderRadius: radius.full, backgroundColor: color.panel, flexDirection: "row", alignItems: "center", paddingLeft: space.lg, paddingRight: space.xs, gap: space.sm },
  searchInput: { flex: 1, minWidth: 0, minHeight: 56, paddingVertical: space.md, color: color.text, ...typography.body },
  searchSubmit: { width: 48, height: 48, borderRadius: radius.full, backgroundColor: color.brand, alignItems: "center", justifyContent: "center" },
  searchSubmitPressed: { backgroundColor: color.brandDark },
  quickActions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.xs },
  locationButton: { flexDirection: "row", flexGrow: 1, flexBasis: 112, minHeight: 48, alignItems: "center", gap: space.xs, paddingHorizontal: space.sm, borderRadius: radius.sm },
  locationLabel: { flexShrink: 1, ...typography.caption, fontWeight: "600", color: color.text },
  nearButton: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.sm, borderRadius: radius.sm },
  utilityLabel: { ...typography.caption, color: color.brandDark, fontWeight: "600" },
  filtersButton: { minHeight: 48, flexDirection: "row", justifyContent: "center", alignItems: "center", paddingHorizontal: space.sm, gap: space.xs, borderRadius: radius.sm },
  filtersOpen: { backgroundColor: color.panel },
  filtersLabel: { ...typography.caption, fontWeight: "600", color: color.brandDark },
  filters: { gap: space.lg, paddingTop: space.sm, paddingBottom: space.lg, borderBottomWidth: 1, borderBottomColor: color.border },
  filterHeading: { flexDirection: "row", alignItems: "center", gap: space.sm },
  filterTitle: { ...typography.heading, color: color.text, flex: 1 },
  closeFilters: { minWidth: 48, minHeight: 48, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  label: { color: color.text, ...typography.label },
  types: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  type: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.sm, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface, paddingHorizontal: space.md, paddingVertical: space.sm },
  typeSelected: { borderColor: color.brand, backgroundColor: color.panel },
  typeLabel: { color: color.text, fontSize: 14, lineHeight: 21, fontWeight: "500" },
  typeLabelSelected: { color: color.brandDark, fontWeight: "700" },
  resultsHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm, paddingHorizontal: space.page, paddingBottom: space.lg, borderBottomWidth: 1, borderBottomColor: color.border },
  resultText: { flex: 1, gap: space.xs },
  resultsTitle: { ...typography.heading, color: color.text },
  count: { ...typography.caption, color: color.subtle },
  clearButton: { minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  clearLabel: { ...typography.label, color: color.brand },
  job: { padding: space.page, backgroundColor: color.surface, gap: space.sm },
  pressed: { backgroundColor: color.panel },
  companyRow: { flexDirection: "row", alignItems: "center", gap: space.md, paddingBottom: space.xs },
  companyMark: { width: 44, height: 44, borderRadius: radius.md, borderCurve: "continuous", backgroundColor: color.panel, alignItems: "center", justifyContent: "center" },
  companyText: { flex: 1, gap: 2 },
  company: { ...typography.label, color: color.subtle, fontWeight: "500" },
  jobTitle: { color: color.text, ...typography.heading },
  jobSalary: { color: color.brandDark, fontSize: 17, lineHeight: 25, fontWeight: "700" },
  metadata: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.lg, rowGap: space.xs, paddingTop: space.xs },
  metaItem: { flexDirection: "row", alignItems: "center", gap: space.xs, flexShrink: 1 },
  metaLabel: { color: color.subtle, ...typography.caption, flexShrink: 1 },
  verifiedRow: { flexDirection: "row", alignItems: "center", gap: space.xs },
  verified: { color: color.success, fontSize: 12, lineHeight: 18, fontWeight: "500" },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: color.border, marginHorizontal: space.page },
  footer: { padding: space.page, gap: space.sm },
  errorText: { color: color.error, fontSize: 14, lineHeight: 22, paddingHorizontal: space.page },
  inlineError: { paddingHorizontal: 0 },
  hint: { color: color.subtle, fontSize: 14, lineHeight: 21 },
});
