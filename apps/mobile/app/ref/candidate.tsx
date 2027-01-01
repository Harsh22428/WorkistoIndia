import { Redirect, useLocalSearchParams } from "expo-router";

export default function CandidateReferral() {
  const { ref } = useLocalSearchParams<{ ref?: string }>();
  return <Redirect href={{ pathname: "/account-access", params: typeof ref === "string" ? { ref } : {} }} />;
}
