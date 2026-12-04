import Link from "next/link";
import { PLAY_STORE_URL, SUPPORT_EMAIL } from "@/lib/site";

export function SupportBody() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10" data-screen="support">
      <h1 className="serif text-5xl text-barn">Support</h1>
      <p>
        Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. For an account deletion, use the subject
        &quot;Account deletion request&quot; and write from the address on the account.
      </p>
      <ul>
        <li>
          <a href={PLAY_STORE_URL}>Google Play listing</a>
        </li>
        <li>
          <Link href="/privacy/">Privacy policy</Link>
        </li>
        <li>
          <Link href="/delete-account/">Delete your account</Link>
        </li>
      </ul>
    </div>
  );
}
