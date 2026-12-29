import type { Metadata } from "next";
import Link from "next/link";
import { AskShae, DraftBanner, PolicyUpdated } from "@/components/PolicyDraft";

export const metadata: Metadata = {
  title: "Refunds & cancellations",
  description: "Draft refunds and cancellations for My Farm Family purchases.",
};

export default function RefundsPage() {
  return (
    <article className="py-10" data-screen="refunds">
      <DraftBanner />
      <h1 className="serif text-5xl text-barn">Refunds &amp; cancellations</h1>
      <PolicyUpdated />
      <p>
        This draft covers purchases for My Farm Family from Grains of You, a Washington sole proprietorship doing
        business as My Farm Family.
      </p>
      <p>
        Contact: <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
      </p>

      <h2>Google Play purchases</h2>
      <ul>
        <li>All purchases and subscriptions go through Google Play Billing.</li>
        <li>We do not receive card details.</li>
        <li>Purchases via Google Play follow Google Play&apos;s refund rules and refund process.</li>
      </ul>

      <h2>Cancel a subscription</h2>
      <ul>
        <li>Cancel whenever you like from your app store subscriptions in Google Play.</li>
        <li>Only the plan owner can buy or change subscriptions. Members see &quot;Ask the plan owner.&quot;</li>
        <li>
          Plus, Family, and Business include one-time unlocks while subscribed. Canceling locks them again unless they
          were bought separately. The Species Identify pack is excluded from every plan.
        </li>
      </ul>
      <p>
        Whether Garden, Harvest, Supplies, and Stork Watch stay listed as paid unlocks:{" "}
        <AskShae>[ASK SHAE: whether Garden, Harvest, Supplies, and Stork Watch are still sold as unlocks]</AskShae>
      </p>

      <h2>Account deletion</h2>
      <p>
        Deleting your My Farm Family account does not cancel a Google Play subscription. Cancel it in Google Play. See{" "}
        <Link href="/delete-account/">Delete account</Link>.
      </p>
      <p>On account deletion, the token balance is forfeited.</p>

      <h2>Token returns</h2>
      <p>Some app actions return tokens. These are token returns, not cash refunds.</p>
      <ul>
        <li>Unclaimed or declined token gifts are returned to the sender after 30 days. Gift records are kept.</li>
        <li>Failed ePet generation returns tokens.</li>
      </ul>

      <h2>Our own refund and cancellation terms</h2>
      <p>
        Our refund and cancellation terms beyond Google Play&apos;s rules are not decided yet.
      </p>
      <p>
        <AskShae>[ASK SHAE: refund terms beyond Google Play&apos;s rules]</AskShae>
      </p>
      <p>
        <AskShae>[ASK SHAE: cancellation terms beyond Google Play&apos;s rules]</AskShae>
      </p>
      <p>
        <AskShae>[ASK SHAE: refunds for unused tokens, one-time unlocks, or storage add-ons]</AskShae>
      </p>
      <p>
        Yearly prices are proposals and are not published on this draft.{" "}
        <AskShae>[ASK SHAE: whether yearly prices are final]</AskShae>
      </p>

      <h2>Contact</h2>
      <p>
        <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
      </p>
    </article>
  );
}
