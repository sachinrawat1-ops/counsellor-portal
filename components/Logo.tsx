"use client";

import { useState } from "react";

// Uses public/pw-logo.png when it exists. Otherwise shows a PW badge.
// The logo sits on a white tile so a dark-background logo still reads on the dark theme.
export default function Logo({ height = 40 }: { height?: number }) {
  const [failed, setFailed] = useState(false);
  if (!failed) {
    return (
      <div style={{ height, padding: height * 0.12, background: "#ffffff", borderRadius: 10, display: "inline-flex", alignItems: "center", boxSizing: "border-box" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pw-logo.png" alt="Physics Wallah" onError={() => setFailed(true)} style={{ height: "100%", width: "auto", display: "block" }} />
      </div>
    );
  }
  return (
    <div style={{ height, width: height, borderRadius: 10, background: "linear-gradient(135deg,#5b84ff,#3a5fe0)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: height * 0.36, letterSpacing: 0.5 }}>
      PW
    </div>
  );
}
