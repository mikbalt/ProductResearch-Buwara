"use client";

import { useState, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

export function ShareLink({ path }: { path: string }) {
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const url = origin + path;
  return (
    <p className="row">
      <code className="link">{url}</code>
      <button
        type="button"
        className="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </p>
  );
}
