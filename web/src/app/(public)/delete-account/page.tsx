import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "How to delete your My Farm Family account and what is removed.",
};

export default function DeleteAccountPage() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10" data-screen="delete-account">
      <h1 className="serif text-5xl text-barn">Delete your My Farm Family account</h1>
      <p>
        We&apos;re sorry to see you go. This page explains how to delete your account and your data for the My Farm
        Family app (family.myfarm.app).
      </p>
      <div className="card">
        <h2 className="serif mt-0">Option 1: In the app</h2>
        <ol>
          <li>Open My Farm Family and sign in.</li>
          <li>
            Go to <b>Account</b>.
          </li>
          <li>
            Tap <b>Delete account</b> and confirm.
          </li>
        </ol>
      </div>
      <div className="card">
        <h2 className="serif mt-0">Option 2: By email</h2>
        <p>
          Email <a href="mailto:support@myfarmfamily.org?subject=Account%20deletion%20request">support@myfarmfamily.org</a> from the address on your account with the subject &quot;Account deletion request&quot;. We may ask you to verify ownership before deleting.
        </p>
      </div>
      <h2>What is deleted or anonymized</h2>
      <ul>
        <li>Your profile, name and avatar</li>
        <li>Pet and animal data</li>
        <li>Photos</li>
        <li>Care logs, medication records and notes</li>
      </ul>
      <h2>What is retained (anonymized)</h2>
      <p>For legal, tax and financial reasons we keep the following, with your identity removed:</p>
      <ul>
        <li>Purchase receipts</li>
        <li>Token / store ledger entries</li>
        <li>Pet transfer records</li>
      </ul>
      <p>Deletion is permanent and cannot be undone. Requests are processed promptly (typically within 30 days).</p>
    </article>
  );
}
