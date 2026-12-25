import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CandidateProfileSchema, EducationDetailsSchema, ExperienceDetailsSchema, PersonalDetailsSchema,
  CANDIDATE_TYPES, GENDERS, type CandidateProfileInput, type CandidateType, type Gender, type WorkExperienceEntry,
} from "@workisto/shared";
import { useRouter } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { z } from "zod";
import { useProfileCopy } from "./profile-copy";
import { profileQuery, type ProfileData } from "./profile-data";
import { ProfilePhoto } from "./profile-photo";
import { useSession } from "./session";
import { Action, Field, Notice, color } from "./ui";

const sectionCount = 5;
const saved = z.object({ ok: z.literal(true), profile_score: z.number() });
const split = (value: string) => [...new Set(value.split(",").map((part) => part.trim()).filter(Boolean))];

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(time.getTime()) && time.toISOString().startsWith(value) && time.getTime() <= Date.now();
}

function replaceRow<T>(rows: T[], index: number, change: Partial<T>) {
  return rows.map((row, at) => at === index ? { ...row, ...change } : row);
}

export function ProfileWizard({ accountId }: { accountId: number }) {
  const { candidateRequest } = useSession();
  const { copy, text, problem } = useProfileCopy();
  const result = useQuery(profileQuery(accountId, candidateRequest));
  if (result.isPending) return <Notice title={copy.loading} />;
  if (!result.data) return <Notice title={copy.failed} description={problem(result.error)}><Action label={text.retry} onPress={() => void result.refetch()} /></Notice>;
  return <Wizard accountId={accountId} data={result.data.profile} />;
}

function Wizard({ accountId, data }: { accountId: number; data: ProfileData }) {
  const { copy, profile, locale, problem } = useProfileCopy();
  const { candidateRequest } = useSession();
  const cache = useQueryClient();
  const router = useRouter();
  const [step, setStep] = useState(() => {
    const progress = data.onboarding_step ?? 0;
    return progress >= sectionCount ? 0 : Math.max(0, progress);
  });
  const dictationTarget = useRef<ComponentRef<typeof TextInput>>(null);
  const [dictationStep, setDictationStep] = useState<number>();
  const [invalid, setInvalid] = useState(false);
  const [details, setDetails] = useState({ name: data.users?.name ?? "", dob: data.dob ?? "", current_location: data.current_location ?? "" });
  const [gender, setGender] = useState<Gender | undefined>(data.gender ?? undefined);
  const [education, setEducation] = useState({ highest_qualification: data.highest_qualification ?? data.education ?? "", branch_specialization: data.branch_specialization ?? "", college_name: data.college_name ?? "" });
  const [courses, setCourses] = useState(() => (data.additional_education ?? []).map((entry) => ({ ...entry, year: entry.completion_year?.toString() ?? "" })));
  const [candidateType, setCandidateType] = useState<CandidateType | undefined>(data.candidate_type ?? undefined);
  const [summary, setSummary] = useState(data.professional_summary ?? "");
  const [years, setYears] = useState(data.experience_years?.toString() ?? "");
  const [work, setWork] = useState<WorkExperienceEntry[]>(() => (data.work_experiences ?? []).map((entry) => ({ ...entry, is_current: entry.is_current ?? false })));
  const [jobs, setJobs] = useState(data.preferred_jobs?.join(", ") ?? "");
  const [salary, setSalary] = useState(data.expected_salary?.toString() ?? "");
  const [locations, setLocations] = useState(data.preferred_locations ?? []);
  const [skills, setSkills] = useState(data.skills?.join(", ") ?? "");

  const update = useMutation({
    mutationFn: (change: CandidateProfileInput) => candidateRequest(accountId, "/api/candidate/profile", saved, { method: "PUT", body: change }),
    gcTime: 0,
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["candidate", accountId, "profile"] });
      void cache.invalidateQueries({ queryKey: ["candidate", accountId, "recommendations"] });
      void cache.invalidateQueries({ queryKey: ["candidate", accountId, "mitra"] });
      if (step === sectionCount - 1) router.back();
      else setStep(step + 1);
    },
  });

  function stepInput(): CandidateProfileInput | undefined {
    if (step === 0) {
      const value = PersonalDetailsSchema.safeParse({ ...details, name: details.name.trim(), current_location: details.current_location.trim(), gender });
      return value.success && validDate(details.dob) ? value.data : undefined;
    }
    if (step === 1) {
      const value = EducationDetailsSchema.safeParse({ ...education, highest_qualification: education.highest_qualification.trim(), additional_education: courses.map(({ year, ...course }) => ({ ...course, completion_year: year ? Number(year) : undefined })) });
      return value.success ? { ...value.data, education: value.data.highest_qualification } : undefined;
    }
    if (step === 2) {
      const history = candidateType === "fresher" ? [] : work;
      if (history.some((item) => !validDate(item.start_date) || (!item.is_current && (!validDate(item.end_date ?? "") || item.end_date! < item.start_date)))) return undefined;
      const value = ExperienceDetailsSchema.safeParse({ candidate_type: candidateType, professional_summary: summary, work_experiences: history });
      return value.success ? { ...value.data, work_experiences: history, experience_years: candidateType === "fresher" ? 0 : years ? Number(years) : undefined } : undefined;
    }
    if (step === 3) return { preferred_jobs: split(jobs), expected_salary: salary ? Number(salary) : undefined, preferred_locations: locations };
    return { skills: split(skills) };
  }

  function submit() {
    if (update.isPending) return;
    const fields = stepInput();
    const parsed = fields && CandidateProfileSchema.safeParse({ ...fields, onboarding_step: step + 1 });
    if (!parsed || !parsed.success) { setInvalid(true); return; }
    setInvalid(false);
    update.mutate(parsed.data);
  }

  const editable = !update.isPending;
  const titles = [profile.personal, profile.educationStep, profile.work, profile.preferences, profile.skillsStep];
  const progress = Math.min(sectionCount, Math.max(0, data.onboarding_step ?? 0));
  const formatScore = new Intl.NumberFormat(locale);

  return <View style={styles.form}>
    <Notice title={`${step + 1}/${sectionCount} · ${titles[step]}`} description={data.profile_score == null ? undefined : profile.profileScore(formatScore.format(data.profile_score))} />
    <View style={styles.options}>
      {titles.slice(0, Math.min(progress + 1, sectionCount)).map((title, index) => <Choice key={title} label={title} selected={index === step} disabled={!editable} onPress={() => { setStep(index); setInvalid(false); update.reset(); }} />)}
    </View>
    <Action secondary icon="mic-outline" label={profile.dictation} disabled={!editable} onPress={() => {
      setDictationStep(step);
      dictationTarget.current?.focus();
    }} />
    {step === 0 && <>
      <Field ref={dictationTarget} hint={dictationStep === step ? profile.dictationHint : undefined} label={profile.name} value={details.name} editable={editable} onChangeText={(name) => setDetails({ ...details, name })} maxLength={255} />
      <Field label={profile.location} value={details.current_location} editable={editable} onChangeText={(current_location) => setDetails({ ...details, current_location })} maxLength={255} />
      <Field label={profile.dob} value={details.dob} editable={editable} onChangeText={(dob) => setDetails({ ...details, dob })} maxLength={10} />
      <Text style={styles.label}>{profile.gender}</Text>
      <View style={styles.options}>{GENDERS.map((item) => <Choice key={item} label={profile[item]} selected={gender === item} onPress={() => setGender(item)} disabled={!editable} />)}</View>
      <ProfilePhoto accountId={accountId} photo={data.photo_url} />
    </>}
    {step === 1 && <>
      <Field ref={dictationTarget} hint={dictationStep === step ? profile.dictationHint : undefined} label={profile.education} value={education.highest_qualification} editable={editable} onChangeText={(highest_qualification) => setEducation({ ...education, highest_qualification })} maxLength={255} />
      <Field label={profile.branch} value={education.branch_specialization} editable={editable} onChangeText={(branch_specialization) => setEducation({ ...education, branch_specialization })} maxLength={255} />
      <Field label={profile.college} value={education.college_name} editable={editable} onChangeText={(college_name) => setEducation({ ...education, college_name })} maxLength={255} />
      {courses.map((item, index) => <View key={index} style={styles.entry}>
        <Field label={profile.course} value={item.course_name} editable={editable} onChangeText={(course_name) => setCourses(replaceRow(courses, index, { course_name }))} maxLength={255} />
        <Field label={profile.institute} value={item.institute_name} editable={editable} onChangeText={(institute_name) => setCourses(replaceRow(courses, index, { institute_name }))} maxLength={255} />
        <Field label={profile.year} value={item.year} editable={editable} onChangeText={(year) => setCourses(replaceRow(courses, index, { year }))} keyboardType="number-pad" maxLength={4} />
        {editable && <Action label={profile.removeEntry} secondary onPress={() => setCourses(courses.filter((_, at) => at !== index))} />}
      </View>)}
      {editable && courses.length < 10 && <Action label={profile.addCourse} secondary onPress={() => setCourses([...courses, { course_name: "", institute_name: "", year: "" }])} />}
    </>}
    {step === 2 && <>
      <View style={styles.options}>{CANDIDATE_TYPES.map((item) => <Choice key={item} label={profile[item]} selected={candidateType === item} onPress={() => setCandidateType(item)} disabled={!editable} />)}</View>
      <Field ref={dictationTarget} hint={dictationStep === step ? profile.dictationHint : undefined} label={profile.summary} value={summary} editable={editable} onChangeText={setSummary} multiline maxLength={2000} />
      {candidateType === "experienced" && <>
        <Field label={profile.years} value={years} editable={editable} onChangeText={setYears} keyboardType="number-pad" maxLength={2} />
        {work.map((item, index) => <View key={index} style={styles.entry}>
          <Field label={profile.company} value={item.company_name} editable={editable} onChangeText={(company_name) => setWork(replaceRow(work, index, { company_name }))} maxLength={255} />
          <Field label={profile.role} value={item.job_title} editable={editable} onChangeText={(job_title) => setWork(replaceRow(work, index, { job_title }))} maxLength={255} />
          <Field label={profile.started} value={item.start_date} editable={editable} onChangeText={(start_date) => setWork(replaceRow(work, index, { start_date }))} maxLength={10} />
          <Choice label={profile.current} selected={item.is_current} disabled={!editable} onPress={() => setWork(replaceRow(work, index, { is_current: !item.is_current }))} />
          {!item.is_current && <Field label={profile.ended} value={item.end_date ?? ""} editable={editable} onChangeText={(end_date) => setWork(replaceRow(work, index, { end_date }))} maxLength={10} />}
          {editable && <Action label={profile.removeEntry} secondary onPress={() => setWork(work.filter((_, at) => at !== index))} />}
        </View>)}
        {editable && work.length < 15 && <Action label={profile.addWork} secondary onPress={() => setWork([...work, { company_name: "", job_title: "", start_date: "", is_current: false }])} />}
      </>}
    </>}
    {step === 3 && <>
      <Field ref={dictationTarget} hint={dictationStep === step ? profile.dictationHint : undefined} label={profile.jobs} value={jobs} editable={editable} onChangeText={setJobs} maxLength={820} />
      <Field label={profile.salary} value={salary} editable={editable} onChangeText={setSalary} keyboardType="number-pad" maxLength={9} />
      {locations.map((item, index) => <View key={index} style={styles.entry}>
        <Field label={profile.city} value={item.city} editable={editable} onChangeText={(city) => setLocations(replaceRow(locations, index, { city }))} maxLength={120} />
        <Field label={profile.state} value={item.state} editable={editable} onChangeText={(state) => setLocations(replaceRow(locations, index, { state }))} maxLength={120} />
        {editable && <Action label={profile.removeEntry} secondary onPress={() => setLocations(locations.filter((_, at) => at !== index))} />}
      </View>)}
      {editable && locations.length < 3 && <Action label={profile.addLocation} secondary onPress={() => setLocations([...locations, { city: "", state: "" }])} />}
    </>}
    {step === 4 && <Field ref={dictationTarget} hint={dictationStep === step ? profile.dictationHint : undefined} label={profile.skills} value={skills} editable={editable} onChangeText={setSkills} maxLength={500} />}
    {(invalid || update.isError) && <Text accessibilityLiveRegion="polite" style={styles.error}>{invalid ? profile.invalid : problem(update.error)}</Text>}
    <Action label={step === sectionCount - 1 ? profile.finish : profile.next} busy={!editable} onPress={submit} />
    {step > 0 && editable && <Action label={profile.back} secondary onPress={() => { setStep(step - 1); setInvalid(false); update.reset(); }} />}
    {update.isPending && <Text accessibilityLiveRegion="polite" style={styles.label}>{copy.loading}</Text>}
  </View>;
}

function Choice({ label, selected, disabled, onPress }: { label: string; selected: boolean; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={[styles.choice, selected && styles.selected]}><Text style={[styles.label, selected && styles.selectedText]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  form: { gap: 12 }, entry: { padding: 12, borderRadius: 10, borderWidth: 1, borderColor: color.border, gap: 10 },
  label: { color: color.text, fontSize: 15 },
  error: { color: color.error, fontSize: 14, lineHeight: 21, fontWeight: "600" }, options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { minHeight: 48, justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: color.border, paddingHorizontal: 12 },
  selected: { backgroundColor: color.brand, borderColor: color.brand }, selectedText: { color: color.onBrand, fontWeight: "700" },
});
