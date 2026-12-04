import { DeepLinkPanel } from "@/components/DeepLinkPanel";
import { PublicChrome } from "@/components/PublicChrome";

export default function NotFound() {
  return (
    <PublicChrome>
      <div className="py-10">
        <DeepLinkPanel mode="fallback" />
      </div>
    </PublicChrome>
  );
}
