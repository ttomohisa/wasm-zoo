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
export type QpdfInputMode = "auto" | "workerfs" | "memfs";
export type QpdfErrorCode = "QPDF_LOAD" | "QPDF_EXIT" | "QPDF_TIMEOUT" | "QPDF_RUNTIME" | "QPDF_DISPOSED" | "QPDF_OUTPUT";

export interface QpdfInput {
  name: string;
  data: PdfSource;
}

export interface QpdfOutput {
  name: string;
  data: PdfBytes;
}

export interface QpdfExecOptions {
  /** File/Blob staging. Auto mounts read-only inputs >= 8 MiB when supported. Byte arrays always use MEMFS. */
  inputMode?: QpdfInputMode;
  /** Reports the selected filesystem and size in bytes for each input. */
  onInput?: (input: { name: string; size: number; mode: "workerfs" | "memfs" }) => void;
  files?: readonly QpdfInput[];
  outputs?: readonly string[];
  dirs?: readonly string[];
  collectDirs?: readonly string[];
  /** Worker execution timeout in integer milliseconds. Zero disables the timer. */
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

export declare class QpdfError extends Error {
  readonly code: QpdfErrorCode;
  readonly files?: QpdfOutput[];
  constructor(code: QpdfErrorCode, message: string, options?: ErrorOptions);
}

/** CLI failures carry diagnostics and any requested files that were produced. */
export declare class QpdfExitError extends QpdfError implements QpdfResult {
  readonly code: "QPDF_EXIT";
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly files: QpdfOutput[];
  constructor(message: string, result: QpdfResult, options?: ErrorOptions);
}

export interface QpdfSuccess extends QpdfResult {
  exitCode: 0 | 3;
}

export type PdfOptions = Pick<QpdfExecOptions, "inputMode" | "onInput" | "timeoutMs" | "onLog" | "onStdout" | "onStderr">;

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
  check(input: PdfSource, options?: PdfOptions): Promise<QpdfSuccess>;
}

export interface QpdfRuntime extends QpdfOperations {
  readonly apiVersion: 1;
  readonly package: "qpdf";
  readonly kind: "cli";
  readonly tool: "qpdf";
  readonly profile: "browser-full";
  exec(args?: readonly string[], options?: QpdfExecOptions): Promise<QpdfSuccess>;
  dispose(): void;
}

export declare function isSupported(): boolean;
export declare function load(options?: QpdfLoadOptions): Promise<QpdfRuntime>;

declare const qpdf: Readonly<{
  QpdfError: typeof QpdfError;
  QpdfExitError: typeof QpdfExitError;
  API_VERSION: typeof API_VERSION;
  packageInfo: typeof packageInfo;
  isSupported: typeof isSupported;
  load: typeof load;
}>;
export default qpdf;
