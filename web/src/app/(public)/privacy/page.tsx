import type { Metadata } from "next";
import Link from "next/link";
import { DraftBanner, PolicyUpdated } from "@/components/PolicyDraft";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How My Farm Family handles information in the app and on myfarmfamily.org.",
};

export default function PrivacyPage() {
  return (
    <article className="py-10" data-screen="privacy">
      <DraftBanner />
      <h1 className="serif text-5xl text-barn">Privacy Policy</h1>
      <PolicyUpdated />
      <p>
        This draft describes how Grains of You, a Washington sole proprietorship doing business as My Farm Family
        (&quot;we&quot;), handles information in My Farm Family and on myfarmfamily.org. My Farm Family is one app on
        web, Android, and iOS.
      </p>
      <p>
        Contact: <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
      </p>

      <h2>Information we collect</h2>
      <ul>
        <li>
          <b>Account:</b> name, email, and avatar from Google Sign-In; a Supabase user ID; optional profile and
          emergency phone numbers.
        </li>
        <li>
          <b>Age check:</b> we ask for birth month and year on a &quot;When were you born?&quot; screen. We save only
          that the age check was completed. Birth month and year are never saved or sent.
        </li>
        <li>
          <b>Farm content:</b> pets, plants, care logs, medications, health records, notes, Places and Areas, property
          maps, supplies, shopping list, harvest, costs and sales, chores, and tags.
        </li>
        <li>
          <b>Photos and files:</b> photos and PDFs you add for pets, Places, Areas, contacts, supplies, documents,
          receipts, galleries, and your avatar.
        </li>
        <li>
          <b>Documents:</b> files you attach to pets and other records.
        </li>
        <li>
          <b>Places, addresses, and location:</b> Place addresses you type, stored with map coordinates, postal code,
          and timezone. Optional coarse location can help a garden lookup find the nearest Place or postal code.
          Precise location is used only when you choose &quot;Drop pin here&quot; on the live map.
        </li>
        <li>
          <b>Contacts you pick:</b> only contacts you select or type. That can include names, phones, emails,
          addresses, birthday, company, notes, and a photo.
        </li>
        <li>
          <b>Messages:</b> in-app inbox items such as invites, transfers, gifts, and direct messages, plus attachments.
        </li>
        <li>
          <b>Feedback and reports:</b> Send feedback (Bug, Suggestion, General), content reports, and messages that
          reach the Staff/Admin inbox.
        </li>
        <li>
          <b>Purchases:</b> Google Play Billing transaction records, store ledger, entitlements, wallet, and
          subscriptions. We do not receive your card details.
        </li>
        <li>
          <b>AI inputs:</b> photos for Identify and label reading; receipt text; species text for care facts; Key
          assistant text and voice clips; and inputs for receipt line reading, plant lookups, AI Assisted Search, and
          ePet generation.
        </li>
        <li>
          <b>Barcode:</b> the barcode number, looked up in our catalog and then in public product databases.
        </li>
        <li>
          <b>Email:</b> transactional email such as invites, gifts, transfers, and receipts you send. Invite emails
          include a &quot;Don&apos;t email me again&quot; link.
        </li>
        <li>
          <b>Technical logs:</b> basic logs needed to operate and secure the service, including lookup logs.
        </li>
      </ul>

      <h2>Device permissions</h2>
      <ul>
        <li>
          <b>Camera:</b> photos, Identify, barcode, label, seed packet, and receipt scan, and QR transfers.
        </li>
        <li>
          <b>Microphone:</b> voice input for the Key assistant. The clip is sent for speech-to-text.
        </li>
        <li>
          <b>Contacts:</b> optional import of contacts you select.
        </li>
        <li>
          <b>Coarse location:</b> optional garden or postal-code lookup.
        </li>
        <li>
          <b>Precise location:</b> live-map &quot;Drop pin here&quot; only, requested at that action.
        </li>
        <li>
          <b>Notifications, alarms, and vibrate:</b> care and event reminders.
        </li>
      </ul>

      <h2>On your device, then our server</h2>
      <p>
        The app saves changes on the device first so much of it can work offline, then syncs to your account when you
        are online. The server re-checks permissions on sync. Signed-in Free accounts keep a short copy saved online to
        the account, with one thumbnail per animal. A Cloud Backed Account or any MFF Subscription adds fuller sync and
        backup. On Android,
        device backup of app data is turned off.
      </p>

      <h2>Location</h2>
      <ul>
        <li>Place addresses you enter are stored with coordinates, postal code, and timezone.</li>
        <li>Coarse location is optional and used for garden nearest-Place or postal-code lookup.</li>
        <li>Precise location is used only for live-map &quot;Drop pin here.&quot;</li>
        <li>Google Maps Platform, Places, and the device geocoder help with map previews, address lookup, postal code, and timezone.</li>
      </ul>

      <h2>Microphone and voice</h2>
      <p>
        If you use voice with the Key assistant, the app asks for the microphone. The voice clip is sent through our
        server to xAI for speech-to-text.
      </p>

      <h2>Barcode, labels, and AI features</h2>
      <ul>
        <li>
          <b>Barcode lookup:</b> our server looks up the barcode number in our product catalog and, if needed, in Open
          Food Facts and UPCitemdb. Only the barcode number is sent to those databases.
        </li>
        <li>
          <b>On-device scan:</b> Google ML Kit reads barcodes and receipt text on the device.
        </li>
        <li>
          <b>Shared product catalog:</b> product details or a photo you took are shown to other people who scan the
          same barcode only if you choose to share them. We never copy product images from other websites.
        </li>
        <li>
          <b>AI through our server:</b> Identify, Read the label, receipt line reading, care facts, AI Assisted
          Search, plant lookups, Key assistant (including voice transcription), and ePet generation all go to xAI
          through our server.
        </li>
        <li>
          Identify and label photos are not stored. We log usage and cost rows. Only results you accept are saved.
        </li>
        <li>AI features may have usage limits, which will be shown in the app.</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        To provide the app, sync your data, enable sharing with family, Pet Sitters, vets, and helpers through Keys,
        process transfers you choose, send service emails, prevent abuse, and meet legal obligations. We do not sell
        personal information. The app has no ads, no analytics SDK, no crash reporter, and no advertising ID.
      </p>

      <h2>Service providers</h2>
      <ul>
        <li>
          <b>Supabase</b> — database, authentication, file storage, and Edge Functions.
        </li>
        <li>
          <b>Google Sign-In</b> — sign-in (name, email, avatar).
        </li>
        <li>
          <b>Google Play Billing</b> — subscriptions and in-app purchases. We never receive card details.
        </li>
        <li>
          <b>Google Maps Platform / Places / Geocoder</b> — map previews, Place address lookup, postal code, and
          timezone.
        </li>
        <li>
          <b>Google ML Kit</b> — on-device barcode scanning and text recognition.
        </li>
        <li>
          <b>xAI</b> — AI features listed above, including speech-to-text.
        </li>
        <li>
          <b>Resend</b> — transactional email from My Farm Family &lt;noreply@myfarmfamily.org&gt;.
        </li>
        <li>
          <b>Open Food Facts and UPCitemdb</b> — barcode product lookups (barcode number only).
        </li>
        <li>
          <b>Cloudflare</b> — website hosting and DNS.
        </li>
        <li>
          <b>Google Workspace</b> — mailboxes for support and other My Farm Family addresses.
        </li>
      </ul>

      <h2>Sharing</h2>
      <ul>
        <li>People you give Keys to see only what those Keys allow. You choose who, where, what, and when.</li>
        <li>Family members share the household as set up on a Family plan.</li>
        <li>Transfer recipients receive the records you choose to send.</li>
        <li>Supplies and their photos stay with you and people who have a Key on that Place, unless you share a product photo with the catalog.</li>
        <li>Otherwise we disclose data only to the providers above or when required by law.</li>
      </ul>

      <h2>Retention and deletion</h2>
      <ul>
        <li>We keep account data while your account is active. You can delete your account at any time. See <Link href="/delete-account/">Delete account</Link>.</li>
        <li>Pet log history follows the plan window: 60 days on Free, 365 days on paid plans, and 3650 days on Business.</li>
        <li>Notes expire when inactive for 12 months or unedited for 24 months, with warnings first.</li>
        <li>Your personal inbox is deleted with the account. Some gift and transfer records are kept in anonymized form.</li>
        <li>
          Staff/Admin inbox messages are never hard-deleted. Once handled they are marked handled or closed and kept
          long-term as an audit record.
        </li>
        <li>Purchase, ledger, and related billing records are kept in anonymized form for legal and financial reasons.</li>
        <li>
          Email logs and technical logs are kept only as long as needed to run and secure the service, fix problems,
          and meet legal duties, then deleted or anonymized.
        </li>
      </ul>

      <h2>Security</h2>
      <p>Data is encrypted in transit (HTTPS). Access is restricted, but no system is perfectly secure.</p>

      <h2>Children</h2>
      <ul>
        <li>The app is not for children to use on their own.</li>
        <li>Account holders must be 13 or older. We do not allow children under 13 to create their own accounts.</li>
        <li>
          The age check is a neutral &quot;When were you born?&quot; month and year screen. Play Age Signals is used
          first when available. Under-13s see &quot;Ask a parent.&quot; Birth month and year are never saved or sent.
        </li>
        <li>
          Children use the app only through a parent or guardian&apos;s adult account, with Family access and parental
          restrictions, under that parent or guardian&apos;s supervision and responsibility.
        </li>
        <li>
          A child may use a kid profile with no sign-in on the family device, or an older child may use their own
          sign-in on a Family key.
        </li>
        <li>
          Parent switches start off for adding or removing pets, marking deceased, selling, rehoming or transferring,
          medicine, money, giving keys, and outside messages. Store purchases, token gifts, AI tools, adding or
          changing Places and Areas, exports, and deleting the account stay locked for kids.
        </li>
        <li>We do not knowingly collect personal information from children under 13.</li>
        <li>
          A parent or guardian who thinks their child gave us information can email{" "}
          <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a> to have it deleted. See also{" "}
          <Link href="/delete-account/">Delete account</Link>.
        </li>
      </ul>

      <h2>Your rights</h2>
      <p>Depending on where you live, you may access, correct, export, or delete your data.</p>
      <ul>
        <li>
          The app can export animal lists, health records, harvest logs, and costs and sales as CSV or PDF. Those
          exports only hold what you can see.
        </li>
        <li>
          To get a copy of your account data, go to <b>Account</b>, then <b>Export My Data</b>. We email you a
          download link to a ZIP of your account data: your records, spreadsheets of the main lists, and your photos
          and documents.
        </li>
        <li>The link works for 7 days. You can request one export every 24 hours.</li>
        <li>
          The export includes only data saved online to your account. Anything kept only on your device is not
          included. Other people&apos;s farms and data are not included.
        </li>
        <li>Very large exports (over about 180 MB) may need help from support.</li>
        <li>
          You can also email <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a> to request a copy.
        </li>
      </ul>

      <h2>Changes</h2>
      <p>When this draft is approved, we will update this page and the date above if the policy changes.</p>

      <h2>Contact</h2>
      <p>
        <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
      </p>
    </article>
  );
}
