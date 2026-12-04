import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How My Farm Family handles information in the Android app and on myfarmfamily.org.",
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-5 py-10" data-screen="privacy">
      <h1 className="serif text-5xl text-barn">Privacy Policy</h1>
      <p>
        <i>Last updated November 12, 2026</i>
      </p>
      <p>This policy describes how My Farm Family (&quot;we&quot;) handles information in the My Farm Family Android app and myfarmfamily.org.</p>
      <h2>Information we collect</h2>
      <ul>
        <li>
          <b>Account:</b> name, email and avatar from Google Sign-In.
        </li>
        <li>
          <b>Content you add:</b> animal profiles, photos, care logs, medications, notes, and sharing/family settings.
        </li>
        <li>
          <b>Places and Areas:</b> the Places and Areas you create (names, types, photos, which animals are in them) and any Place address you enter.
        </li>
        <li>
          <b>Health, harvest and money records:</b> health records (such as vaccines and vet visits), harvest and production logs, and costs and sales you choose to enter, including what you paid when you restock a supply.
        </li>
        <li>
          <b>Supplies and shopping list:</b> the supplies you track (name, brand, kind, amounts, package size, reorder link, barcode), their history (restocks, uses, counts and the reasons you give), and your shopping list and past items.
        </li>
        <li>
          <b>Photos you take:</b> photos you add to animals, Areas or supplies. Supplies, their details and their photos are visible only to you and people with a seat on that Place, never through basic sharing. Photos you add to a supply are shown to other app users who scan the same barcode only if you choose to share them with the product catalog (see below). We never copy product images from other websites.
        </li>
        <li>
          <b>Contacts you pick:</b> if you import contacts, only the ones you select are saved in the app.
        </li>
        <li>
          <b>Purchases:</b> transaction records from Google Play Billing (we do not receive your card details).
        </li>
        <li>
          <b>Technical:</b> basic logs needed to operate and secure the service.
        </li>
      </ul>
      <h2>Stored on your phone, synced to our server</h2>
      <p>The app saves your changes on your phone first so it works without a signal, then syncs them to your account on our server when you&apos;re online. This includes Areas, supplies and their history, and your shopping list. Data on your phone is removed when you uninstall the app or clear its data; data on our server is removed when you delete your account.</p>
      <h2>Barcode, label and photo features</h2>
      <ul>
        <li>
          <b>Barcode lookup:</b> when you scan a barcode, our server looks up the barcode number in our product catalog and, if it isn&apos;t there, in public product databases (Open Food Facts and UPCitemdb). Only the barcode number is sent to them.
        </li>
        <li>
          <b>Shared product catalog:</b> if you choose to save product details (such as name, brand and package size) or a photo you took to the shared catalog, other app users who scan the same barcode can see them. Nothing you add is shared there unless you choose to.
        </li>
        <li>
          <b>Read the label:</b> if you ask the app to read a product or medicine label, the photo is sent to our AI provider (xAI) to read the text. The photo is not stored; only the details you keep are saved.
        </li>
        <li>
          <b>Identify photo:</b> if you use Identify to suggest an animal&apos;s kind and breed, the photo is sent to our AI provider (xAI) for that one request and is not kept. Only the answer you accept is saved.
        </li>
      </ul>
      <h2>How we use it</h2>
      <p>To provide the app, sync your data, enable sharing with family, sitters and vets, process transfers, send service emails, prevent abuse, and meet legal obligations. We do not sell personal information.</p>
      <h2>Service providers</h2>
      <ul>
        <li>
          <b>Supabase</b> — database, authentication and file storage.
        </li>
        <li>
          <b>Google Sign-In</b> — authentication.
        </li>
        <li>
          <b>Resend</b> — transactional email (e.g. invites, notifications).
        </li>
        <li>
          <b>xAI</b> — AI used to identify species from photos you choose to submit and to generate care facts. Photos sent for identification are processed ephemerally and are not stored by us for this purpose.
        </li>
        <li>
          <b>Google Play Billing</b> — in-app purchases.
        </li>
        <li>
          <b>Google Maps Platform</b> — map previews and time zone for a Place address you enter.
        </li>
        <li>
          <b>Open Food Facts and UPCitemdb</b> — public product databases checked with a barcode number (no personal information is sent).
        </li>
      </ul>
      <h2>Sharing</h2>
      <p>Data you share is visible to the people you invite (family members, sitters, vets, transfer recipients). Otherwise we disclose data only to the providers above or when required by law.</p>
      <h2>Retention & deletion</h2>
      <p>
        We keep data while your account is active. You can delete your account at any time — see <Link href="/delete-account/">Delete account</Link>. Anonymized purchase, ledger and transfer records are retained for legal and financial reasons.
      </p>
      <h2>Security</h2>
      <p>Data is encrypted in transit and access is restricted, but no system is perfectly secure.</p>
      <h2>Children</h2>
      <p>
        Account holders must be 13 or older. Children under 13 may use the app only through a parent or guardian&apos;s Family access with parental restrictions, under the parent or guardian&apos;s supervision and responsibility. We do not knowingly collect personal information directly from children under 13, and we do not allow them to create their own accounts. Parents and guardians can contact us at <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a> to review or delete information related to their child. See also <Link href="/delete-account/">Delete account</Link>.
      </p>
      <h2>Your rights</h2>
      <p>Depending on where you live, you may access, correct, export or delete your data. Contact us to exercise these rights.</p>
      <h2>Changes</h2>
      <p>We will update this page and the date above when this policy changes.</p>
      <h2>Contact</h2>
      <p>
        <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
      </p>
    </article>
  );
}
