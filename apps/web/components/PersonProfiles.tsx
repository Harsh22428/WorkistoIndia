"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/Button";

type Kind = "candidate" | "employer" | "mitra";
type ProfileList = { profiles: { public_id: string; kind: Kind; is_primary: boolean }[] };
const labels = { candidate: "Candidate", employer: "Employer", mitra: "Jobodaya Mitra" };

export function PersonProfiles({ ownerId, verified }: {ownerId: number; verified: boolean}) {
  const cache = useQueryClient();
  const queryKey = ["person-profiles", ownerId];
  const list = useQuery({ queryKey, queryFn: () => api<ProfileList>("/api/person-profiles") });
  const create = useMutation({
    mutationFn: (kind: Kind) => api<ProfileList>("/api/person-profiles", { method: "POST", body: JSON.stringify({kind}) }),
    onSuccess: value => cache.setQueryData(queryKey, value),
  });
  return <section aria-label="Profile numbers" className="space-y-2">
    <h3 className="font-semibold">Your profile numbers</h3>
    {list.isLoading && <p role="status">Loading profile numbers…</p>}
    {list.isError && <Button type="button" onClick={() => void list.refetch()}>Retry loading profile numbers</Button>}
    {list.data?.profiles.map(p => <p key={p.public_id} className="break-all">{labels[p.kind]} · {p.public_id}</p>)}
    {list.data && (["candidate","employer"] as const).filter(kind => !list.data.profiles.some(p => p.kind === kind)).map(kind =>
      <div key={kind}><p>Register a {labels[kind].toLowerCase()} number under this account. Dashboard access still uses your sign-in role.</p>
        {verified ? <Button type="button" loading={create.isPending} onClick={() => create.mutate(kind)}>Create {labels[kind].toLowerCase()} number</Button> :
          <a href="/verify-phone" className="underline">Verify your mobile number to continue</a>}
      </div>)}
    {create.isError && <p role="alert">{apiErrorMessage(create.error)}</p>}
  </section>;
}
