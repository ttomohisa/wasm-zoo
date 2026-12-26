"use client";

import { useState } from "react";
import { isSupported, load, renderPage } from "@wasm-zoo/ghostscript";

export default function Page() {
  const [status, setStatus] = useState("Ready");
  async function run() {
    try {
      if (!isSupported()) throw new Error("Unsupported browser");
      const gs = await load();
      try {
        const ps = new Blob(["%!PS\n<< /PageSize [200 120] >> setpagedevice\nshowpage\n"]);
        const pdf = await gs.postscriptToPdf(ps);
        const png = await renderPage(pdf, { dpi: 72 });
        const view = new DataView(png.buffer, png.byteOffset);
        setStatus(view.getUint32(16) === 200 && view.getUint32(20) === 120 ? "PASS" : "Invalid PNG dimensions");
      } finally {
        gs.dispose();
      }
    } catch (error) {
      setStatus(String(error));
    }
  }
  return <><button type="button" onClick={run}>Run Ghostscript</button><output>{status}</output></>;
}
