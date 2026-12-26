export declare const API_VERSION: 1;
export declare const packageInfo: Readonly<{
  apiVersion: 1;
  package: "ghostscript";
  name: "Ghostscript";
  kind: "cli";
  tool: "gs";
  defaultProfile: "browser-full";
  classicScript: "browser-ghostscript.js";
  requires: readonly string[];
}>;

export interface GhostscriptLoadOptions {
  profile?: "browser-full";
  baseUrl?: string | URL;
  coreJsUrl?: string | URL;
  wasmUrl?: string | URL;
}

export type GhostscriptSource = Blob | ArrayBuffer | ArrayBufferView;
export type GhostscriptBytes = Uint8Array<ArrayBuffer>;
export type GhostscriptInputMode = "auto" | "memfs" | "workerfs";
export type GhostscriptErrorCode =
  | "GHOSTSCRIPT_LOAD" | "GHOSTSCRIPT_INPUT" | "GHOSTSCRIPT_EXIT" | "GHOSTSCRIPT_RUNTIME" | "GHOSTSCRIPT_TIMEOUT"
  | "GHOSTSCRIPT_ABORTED" | "GHOSTSCRIPT_DISPOSED" | "GHOSTSCRIPT_OUTPUT";

export interface GhostscriptOptions {
  /** Browser auto mode mounts Blobs at 8 MiB, or 32 MiB for a single full rewrite or text pass. */
  inputMode?: GhostscriptInputMode;
  onInput?: (input: { name: string; size: number; mode: "memfs" | "workerfs" }) => void;
  /** Worker deadline in integer milliseconds. Zero disables the deadline. */
  timeoutMs?: number;
  signal?: AbortSignal;
  onLog?: (event: { stream: "stdout" | "stderr"; message: string }) => void;
  onStdout?: (line: string) => void;
  onStderr?: (line: string) => void;
}

export interface GhostscriptExecOptions extends GhostscriptOptions {
  files?: readonly { name: string; data: GhostscriptSource }[];
  dirs?: readonly string[];
  outputs?: readonly string[];
  collectDirs?: readonly string[];
}

export interface GhostscriptOutput {
  name: string;
  data: GhostscriptBytes;
}

export interface GhostscriptResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  files: GhostscriptOutput[];
}

export interface GhostscriptSuccess extends GhostscriptResult {
  exitCode: 0;
}

export declare class GhostscriptError extends Error {
  readonly code: GhostscriptErrorCode;
  readonly files?: GhostscriptOutput[];
  constructor(code: GhostscriptErrorCode, message: string, options?: ErrorOptions);
}

/** CLI failures preserve the raw status, diagnostics and requested partial outputs. */
export declare class GhostscriptExitError extends GhostscriptError implements GhostscriptResult {
  readonly code: "GHOSTSCRIPT_EXIT";
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly files: GhostscriptOutput[];
  constructor(message: string, result: GhostscriptResult, options?: ErrorOptions);
}

export interface RasterizeOptions extends GhostscriptOptions {
  /** 1–2400 dots per inch. Defaults to 150. */
  dpi?: number;
}
export type ImageOptions = RasterizeOptions & (
  | { format?: "png" | "bmp" | "tiff"; jpegQuality?: never }
  | { format: "jpeg"; jpegQuality?: number }
);
export type RenderPageOptions = ImageOptions & {
  /** One-based page number. Defaults to 1. */
  page?: number;
};
export type RenderPagesOptions = ImageOptions & {
  /** One-based, inclusive range. Defaults to the entire document. */
  firstPage?: number;
  lastPage?: number;
};
export interface CompressPdfOptions extends GhostscriptOptions {
  /** Ghostscript PDFSETTINGS preset. Defaults to ebook. */
  preset?: "screen" | "ebook" | "printer" | "prepress" | "default";
}
export interface PostscriptOptions extends GhostscriptOptions {
  /** Use the bounding box of an EPS input as the page size. */
  epsCrop?: boolean;
}

export interface GhostscriptOperations {
  renderPage(input: GhostscriptSource, options?: RenderPageOptions): Promise<GhostscriptBytes>;
  renderPages(input: GhostscriptSource, options?: RenderPagesOptions): Promise<GhostscriptBytes[]>;
  compressPdf(input: GhostscriptSource, options?: CompressPdfOptions): Promise<GhostscriptBytes>;
  grayscalePdf(input: GhostscriptSource, options?: GhostscriptOptions): Promise<GhostscriptBytes>;
  rasterizePdf(input: GhostscriptSource, options?: RasterizeOptions): Promise<GhostscriptBytes>;
  postscriptToPdf(input: GhostscriptSource, options?: PostscriptOptions): Promise<GhostscriptBytes>;
  pdfToPostscript(input: GhostscriptSource, options?: GhostscriptOptions): Promise<GhostscriptBytes>;
  extractText(input: GhostscriptSource, options?: GhostscriptOptions): Promise<string>;
  pageCount(input: GhostscriptSource, options?: GhostscriptOptions): Promise<number>;
}

export interface GhostscriptRuntime extends GhostscriptOperations {
  readonly apiVersion: 1;
  readonly package: "ghostscript";
  readonly kind: "cli";
  readonly tool: "gs";
  readonly profile: "browser-full";
  exec(args?: readonly string[], options?: GhostscriptExecOptions): Promise<GhostscriptSuccess>;
  dispose(): void;
}

export declare function isSupported(): boolean;
export declare function load(options?: GhostscriptLoadOptions): Promise<GhostscriptRuntime>;

declare const ghostscript: Readonly<{
  API_VERSION: typeof API_VERSION;
  packageInfo: typeof packageInfo;
  isSupported: typeof isSupported;
  load: typeof load;
  GhostscriptError: typeof GhostscriptError;
  GhostscriptExitError: typeof GhostscriptExitError;
}>;
export default ghostscript;
