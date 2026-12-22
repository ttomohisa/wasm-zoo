"use client";

import { useState } from "react";
import { isSupported, load } from "@wasm-zoo/qpdf";

export default function Page() {
  const [status, setStatus] = useState("Ready");
  async function run() {
    try {
      if (!isSupported()) throw new Error("Browser unsupported");
      const pdf = await load();
      try {
        const result = await pdf.exec(["--empty", "/out.pdf"], { outputs: ["/out.pdf"] });
        const data = result.files[0].data;
        if (new TextDecoder().decode(data.slice(0, 5)) !== "%PDF-") throw new Error("Invalid PDF");
        const count = await pdf.exec(["--show-npages", "/out.pdf"], { files: [{ name: "/out.pdf", data }] });
        setStatus(count.exitCode === 0 && count.stdout.trim() === "0" ? "PASS" : "Invalid page count");
      } finally {
        pdf.dispose();
      }
    } catch (error) {
      setStatus(String(error));
    }
  }
  return <><button onClick={run}>Run QPDF</button><output>{status}</output></>;
}
