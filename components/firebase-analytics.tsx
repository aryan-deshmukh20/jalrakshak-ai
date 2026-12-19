"use client";
import { useEffect } from "react";
import { initAnalytics } from "@/lib/firebase/client";

/** Loads Firebase Analytics once in the browser when configured. Renders nothing. */
export function FirebaseAnalytics() {
  useEffect(() => {
    initAnalytics().catch(() => {});
  }, []);
  return null;
}
