"use client";

import { useEffect } from "react";
import { isAuthReturnPath } from "@/lib/auth-account";

/** A code that lands on the home page, or any other page, is forwarded. It is not exchanged there. */
export function AuthCodeForward() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get("code") && !params.get("error") && !params.get("error_description")) return;
    if (isAuthReturnPath(window.location.pathname)) return;
    window.location.replace(`/app/auth/callback/${window.location.search}`);
  }, []);
  return null;
}
