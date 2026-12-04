export type PhoneSignals = {
  width: number;
  userAgent: string;
  uaDataMobile: boolean | null;
};

const PHONE_UA = /iPhone|iPod|Android.+Mobile|Windows Phone|IEMobile/i;

/** Phone-sized, or a phone browser even in landscape. */
export function isPhoneSized(signals: PhoneSignals): boolean {
  if (signals.uaDataMobile === true) return true;
  const width = signals.width;
  if (width > 0 && width < 800) return true;
  if (PHONE_UA.test(signals.userAgent) && (width === 0 || width < 1100)) return true;
  return false;
}

export function readPhoneSignals(): PhoneSignals {
  const nav = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  const uaDataMobile =
    typeof nav.userAgentData?.mobile === "boolean" ? nav.userAgentData.mobile : null;
  return {
    width: window.innerWidth,
    userAgent: navigator.userAgent,
    uaDataMobile,
  };
}
