import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { AccountPage } from "../src/account-ui";
import { useAccessCopy } from "../src/access-copy";
import { httpBase } from "../src/api";
import { Action, Notice } from "../src/ui";

export default function SupportScreen() {
  const { access, accessProblem, language } = useAccessCopy();
  const [error, setError] = useState<string>();
  const [opening, setOpening] = useState<string>();

  async function open(path: "/contact" | "/privacy" | "/terms") {
    if (opening) return;
    setError(undefined);
    setOpening(path);
    try { await WebBrowser.openBrowserAsync(`${httpBase(process.env.EXPO_PUBLIC_WEB_BASE_URL)}${path}`); }
    catch (failure) { setError(accessProblem(failure)); }
    finally { setOpening(undefined); }
  }

  return <AccountPage>
    <Action label={language === "hi" ? "Jobodaya से संपर्क करें" : "Contact Jobodaya"} busy={opening === "/contact"} onPress={() => void open("/contact")} />
    <Action label={access.privacy} secondary busy={opening === "/privacy"} onPress={() => void open("/privacy")} />
    <Action label={access.terms} secondary busy={opening === "/terms"} onPress={() => void open("/terms")} />
    {error && <Notice title={error} />}
  </AccountPage>;
}
