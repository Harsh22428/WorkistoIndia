import { AccountPage, AccountPanel } from "../src/account-ui";
import { ProfileWizard } from "../src/profile-wizard";
import { useSession } from "../src/session";

export default function OnboardingScreen() {
  const { state } = useSession();
  return <AccountPage>{state.status === "candidate" ? <ProfileWizard key={state.account.id} accountId={state.account.id} /> : <AccountPanel />}</AccountPage>;
}
