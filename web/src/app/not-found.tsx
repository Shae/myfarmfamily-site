import { DeepLinkPanel } from "@/components/DeepLinkPanel";
import { PublicChrome } from "@/components/PublicChrome";

export default function NotFound() {
  return (
    <PublicChrome>
      <div className="mx-auto max-w-3xl px-5 py-10">
        <DeepLinkPanel mode="fallback" />
      </div>
    </PublicChrome>
  );
}
