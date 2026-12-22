export declare const API_VERSION: 1;
export declare const packageInfo: Readonly<{
  apiVersion: 1;
  package: "qpdf";
  name: "qpdf";
  kind: "cli";
  tool: "qpdf";
  defaultProfile: "browser-full";
  classicScript: "browser-qpdf.js";
  requires: readonly string[];
}>;

export interface QpdfLoadOptions {
  profile?: "browser-full";
  baseUrl?: string | URL;
  coreJsUrl?: string | URL;
  wasmUrl?: string | URL;
}

export interface QpdfInput {
  name: string;
  data: Blob | ArrayBuffer | ArrayBufferView;
}

export interface QpdfOutput {
  name: string;
  data: Uint8Array<ArrayBuffer>;
}

export interface QpdfExecOptions {
  files?: readonly QpdfInput[];
  outputs?: readonly string[];
  dirs?: readonly string[];
  collectDirs?: readonly string[];
  timeoutMs?: number;
  onLog?: (event: { stream: "stdout" | "stderr"; message: string }) => void;
  onStdout?: (line: string) => void;
  onStderr?: (line: string) => void;
}

export interface QpdfResult {
  /** 0 or 3 on resolution. For ordinary rewrites, 3 means warnings. */
  exitCode: number;
  stdout: string;
  stderr: string;
  files: QpdfOutput[];
}

/** CLI failures carry diagnostics. Loading and worker errors may be plain Errors. */
export interface QpdfExitError extends Error, QpdfResult {}

export interface QpdfRuntime {
  readonly apiVersion: 1;
  readonly package: "qpdf";
  readonly kind: "cli";
  readonly tool: "qpdf";
  readonly profile: "browser-full";
  exec(args?: readonly string[], options?: QpdfExecOptions): Promise<QpdfResult>;
  dispose(): void;
}

export declare function isSupported(): boolean;
export declare function load(options?: QpdfLoadOptions): Promise<QpdfRuntime>;

declare const qpdf: Readonly<{
  API_VERSION: typeof API_VERSION;
  packageInfo: typeof packageInfo;
  isSupported: typeof isSupported;
  load: typeof load;
}>;
export default qpdf;
