import Link from "next/link";
import { PLAY_STORE_URL, SUPPORT_EMAIL } from "@/lib/site";

export function SupportBody() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10" data-screen="support">
      <h1 className="serif text-5xl text-barn">We&apos;re here to help</h1>
      <p>
        Whether you&apos;re stuck on a step, found something that isn&apos;t right, or have a wish for the next thing we
        build, write to us at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. You can also tap Send feedback
        in the app&apos;s menu, and our reply will come back to your inbox there.
      </p>
      <p>
        To delete your account, email us from the address on the account with the subject &quot;Account deletion
        request,&quot; or follow the steps on the Delete your account page.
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
