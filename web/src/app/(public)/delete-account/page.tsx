import type { Metadata } from "next";
import Link from "next/link";
import { DraftBanner, PolicyUpdated } from "@/components/PolicyDraft";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "How to delete your My Farm Family account and what is removed.",
};

export default function DeleteAccountPage() {
  return (
    <article className="py-10" data-screen="delete-account">
      <DraftBanner />
      <h1 className="serif text-5xl text-barn">Delete your My Farm Family account</h1>
      <PolicyUpdated />
      <p>
        This draft explains how to delete your account and data for My Farm Family (package family.myfarm.app). My Farm
        Family is one app on web, Android, and iOS.
      </p>

      <div className="card">
        <h2 className="serif mt-0">Option 1: In the app</h2>
        <ol>
          <li>Open My Farm Family and sign in.</li>
          <li>
            Go to <b>Account</b>.
          </li>
          <li>
            Open <b>Delete account</b>.
          </li>
          <li>Read the warning. It lists what is deleted and kept, token forfeiture, and household effects.</li>
          <li>
            Cancel any Google Play subscription first. The screen includes a link to Play. Deleting the account does
            not cancel the subscription.
          </li>
          <li>
            Type <b>DELETE</b> to confirm.
          </li>
        </ol>
        <p>
          When the server returns success, deletion runs immediately. The app then signs out and wipes local data.
        </p>
      </div>

      <div className="card">
        <h2 className="serif mt-0">Option 2: By email</h2>
        <p>
          Email{" "}
          <a href="mailto:support@myfarmfamily.org?subject=Account%20deletion%20request">support@myfarmfamily.org</a>{" "}
          from the address on your account with the subject &quot;Account deletion request&quot;. We may ask you to
          verify ownership before deleting.
        </p>
        <p>Email requests are processed promptly (typically within 30 days). In-app deletion is immediate.</p>
      </div>

      <h2>Export your data first</h2>
      <p>
        Deletion is permanent. If you want a copy of your data, export it before you delete the account. Go to{" "}
        <b>Account</b>, then <b>Export My Data</b>. We email you a download link to a ZIP of your account data: your
        records, spreadsheets of the main lists, and your photos and documents. The link works for 7 days, and you can
        request one export every 24 hours.
      </p>
      <ul>
        <li>
          The export includes only data saved online to your account. Anything kept only on your device is not
          included. Other people&apos;s farms and data are not included.
        </li>
        <li>Very large exports (over about 180 MB) may need help from support.</li>
        <li>
          You can also email <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a> to request a copy.
        </li>
      </ul>

      <h2>Google Play subscriptions</h2>
      <p>
        Google Play subscriptions are not cancelled automatically when an account is deleted. Our server does not
        cancel them. Cancel the subscription in Google Play so billing stops.
      </p>

      <h2>What is deleted</h2>
      <ul>
        <li>Profile name and avatar</li>
        <li>Pets, including stubs, and their logs, events, care plans, gallery, photos, and storage files</li>
        <li>Notes, medications, and documents</li>
        <li>Contacts</li>
        <li>Places and Areas you own, plus memberships and shares</li>
        <li>Property maps</li>
        <li>Supplies and shopping list</li>
        <li>Harvest and production logs</li>
        <li>Costs and sales</li>
        <li>Inbox messages</li>
        <li>Feedback</li>
        <li>The auth user</li>
      </ul>
      <p>On account deletion, the token balance is forfeited.</p>

      <h2>What is kept, anonymized</h2>
      <p>
        Your profile becomes &quot;Deleted user.&quot; Emails are replaced with addresses like
        deleted+…@deleted.invalid. We keep these records with personal details removed:
      </p>
      <ul>
        <li>Purchase receipts</li>
        <li>Store and token ledger</li>
        <li>Entitlements and wallets (zeroed)</li>
        <li>Stall ledger</li>
        <li>Transfers and token gifts</li>
        <li>Keys and contracts</li>
        <li>Email invites</li>
        <li>Subscriptions and access grants</li>
        <li>Household exits</li>
        <li>A tombstone record with no personal info</li>
      </ul>
      <p>
        Staff/Admin inbox messages are never hard-deleted. Once handled they stay as an audit record. See the{" "}
        <Link href="/privacy/">Privacy Policy</Link>.
      </p>

      <h2>Family accounts</h2>
      <ul>
        <li>A Family head&apos;s members are removed. Their own pets stay theirs.</li>
        <li>Free members get a 30-day download flow.</li>
        <li>Family owners must wind down members first.</li>
        <li>Members with family pets must go through &quot;What stays and what goes&quot; first.</li>
      </ul>

      <h2>After deletion</h2>
      <ul>
        <li>Deletion is permanent and cannot be undone.</li>
        <li>Signing up again with the same email starts fresh. Nothing is restored.</li>
      </ul>
      <p>
        Questions: <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
      </p>
    </article>
  );
}
