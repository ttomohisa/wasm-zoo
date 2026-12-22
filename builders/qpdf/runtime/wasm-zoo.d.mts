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

export type PdfSource = Blob | ArrayBuffer | ArrayBufferView;
export type PdfBytes = Uint8Array<ArrayBuffer>;

export interface QpdfInput {
  name: string;
  data: PdfSource;
}

export interface QpdfOutput {
  name: string;
  data: PdfBytes;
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

export type PdfOptions = Pick<QpdfExecOptions, "timeoutMs" | "onLog" | "onStdout" | "onStderr">;

export interface SplitOptions extends PdfOptions {
  /** Number of consecutive pages in each output. Defaults to one. */
  pagesPerFile?: number;
}

export interface ExtractOptions extends PdfOptions {
  /** A QPDF range such as "1-3,5,z" or an ordered list of one-based page numbers. */
  pages: string | readonly number[];
}

export interface EncryptOptions extends PdfOptions {
  password: string;
  /** Generated randomly and discarded if omitted. */
  ownerPassword?: string;
  bits?: 256;
}

export interface DecryptOptions extends PdfOptions {
  password: string;
}

export interface RepairResult {
  data: PdfBytes;
  warnings: string[];
}

export interface QpdfOperations {
  merge(inputs: readonly PdfSource[], options?: PdfOptions): Promise<PdfBytes>;
  split(input: PdfSource, options?: SplitOptions): Promise<PdfBytes[]>;
  extract(input: PdfSource, options: ExtractOptions): Promise<PdfBytes>;
  repair(input: PdfSource, options?: PdfOptions): Promise<RepairResult>;
  encrypt(input: PdfSource, options: EncryptOptions): Promise<PdfBytes>;
  decrypt(input: PdfSource, options: DecryptOptions): Promise<PdfBytes>;
  linearize(input: PdfSource, options?: PdfOptions): Promise<PdfBytes>;
  pageCount(input: PdfSource, options?: PdfOptions): Promise<number>;
  check(input: PdfSource, options?: PdfOptions): Promise<QpdfResult>;
}

export interface QpdfRuntime extends QpdfOperations {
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
