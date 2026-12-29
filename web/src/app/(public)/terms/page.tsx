import type { Metadata } from "next";
import Link from "next/link";
import { DraftBanner, PolicyUpdated } from "@/components/PolicyDraft";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Draft Terms of Service for My Farm Family.",
};

export default function TermsPage() {
  return (
    <article className="py-10" data-screen="terms">
      <DraftBanner />
      <h1 className="serif text-5xl text-barn">Terms of Service</h1>
      <PolicyUpdated />
      <p>
        These draft terms are for My Farm Family, a farm and pet care app from Grains of You, a Washington sole
        proprietorship doing business as My Farm Family. My Farm Family is one app on web, Android, and iOS.
      </p>
      <p>
        Contact: <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
      </p>

      <h2>The service</h2>
      <ul>
        <li>My Farm Family helps households, small farms, and animal keepers track pets and livestock, gardens, Places and Areas, supplies, harvest, money, and sharing with family and helpers.</li>
        <li>Much of the app is built to work offline. Changes save on the device first and sync when a connection returns.</li>
        <li>With any MFF Subscription, you can log in on the web.</li>
      </ul>

      <h2>Accounts</h2>
      <ul>
        <li>Sign-in uses Google Sign-In.</li>
        <li>Account holders must be 13 or older.</li>
      </ul>

      <h2>Children</h2>
      <ul>
        <li>The app is not for children to use on their own.</li>
        <li>
          Children use it only through a parent or guardian&apos;s adult account, with Family access, under that parent
          or guardian&apos;s supervision and responsibility.
        </li>
        <li>We do not knowingly collect personal information from children under 13.</li>
        <li>
          A parent who thinks their child gave us information can email{" "}
          <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a> to have it deleted.
        </li>
      </ul>

      <h2>Keys and sharing</h2>
      <ul>
        <li>You can give family, Pet Sitters, vets, and helpers access with Keys.</li>
        <li>You choose who gets a Key, where it works, what they can do, and when it ends.</li>
        <li>Anyone holding a Key to a farm works under that farm owner&apos;s plan.</li>
        <li>On a transfer, the sender chooses which records go.</li>
      </ul>

      <h2>Plans and purchases</h2>
      <ul>
        <li>All purchases and subscriptions go through Google Play Billing. We do not receive card details.</li>
        <li>Only the plan owner can buy or change subscriptions.</li>
        <li>Garden, Harvest, Supplies, and Stork Watch are free for everyone.</li>
        <li>Prices may change before and after release. The price is shown in the app and Google Play before purchase.</li>
        <li>You cancel subscriptions in Google Play.</li>
        <li>Cancelling a subscription stops the next charge, and access lasts until the end of the paid period.</li>
        <li>
          Within 48 hours of purchase, request a refund from Google Play directly. After 48 hours, email{" "}
          <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a> and we&apos;ll look at it case by
          case. Details are on <Link href="/refunds/">Refunds &amp; cancellations</Link>.
        </li>
        <li>
          Tokens and storage add-ons are non-refundable, except where Google Play&apos;s rules or the law require a
          refund.
        </li>
      </ul>

      <h2>Tokens</h2>
      <ul>
        <li>The in-app currency is called tokens.</li>
        <li>Tokens stay with the person who bought them.</li>
        <li>On account deletion, the token balance is forfeited.</li>
      </ul>

      <h2>AI features</h2>
      <p>
        Identify, Read the label, receipt line reading, care facts, AI Assisted Search, plant lookups, Key assistant
        (including voice), and ePet generation send the inputs you choose through our server to xAI.
      </p>
      <p>AI features may have usage limits, which will be shown in the app.</p>

      <h2>Your content</h2>
      <p>
        You keep ownership of the content you add. You give us a license to host, store, and process that content only
        as needed to run the service.
      </p>

      <h2>Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>Use the service for anything illegal</li>
        <li>Abuse, harass, or spam anyone</li>
        <li>Reverse engineer the app or the service</li>
        <li>Interfere with the service</li>
        <li>Upload someone else&apos;s private information without permission</li>
      </ul>

      <h2>Privacy and deletion</h2>
      <p>
        How we handle information is in the <Link href="/privacy/">Privacy Policy</Link>. How to delete an account is
        on <Link href="/delete-account/">Delete account</Link>. Deleting an account does not cancel a Google Play
        subscription. Cancel it in Play.
      </p>

      <h2>Suspension</h2>
      <p>We can suspend accounts that break these terms.</p>

      <h2>The service as-is</h2>
      <p>
        The service is provided as-is. To the extent the law allows, our liability is limited.
      </p>

      <h2>Governing law</h2>
      <p>These terms are governed by the laws of the State of Washington, USA.</p>

      <h2>Changes</h2>
      <p>
        We may change these terms. When we do, we will update this page and give notice. These terms are a draft for
        review. They are not yet in effect.
      </p>

      <h2>Contact</h2>
      <p>
        <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
      </p>
    </article>
  );
}
