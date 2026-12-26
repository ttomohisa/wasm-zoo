import {
  API_VERSION, packageInfo, isSupported, load, GhostscriptError, GhostscriptExitError, type GhostscriptOperations
} from "./wasm-zoo.mjs";
export * from "./wasm-zoo.mjs";

export declare const distributionProfile: "browser-full";
export declare const assets: Readonly<{ coreJsUrl: string; wasmUrl: string }>;
export declare const {
  renderPage, renderPages, compressPdf, grayscalePdf, rasterizePdf, postscriptToPdf, pdfToPostscript, extractText, pageCount
}: GhostscriptOperations;

declare const ghostscript: Readonly<GhostscriptOperations & {
  API_VERSION: typeof API_VERSION;
  packageInfo: typeof packageInfo;
  isSupported: typeof isSupported;
  distributionProfile: typeof distributionProfile;
  assets: typeof assets;
  load: typeof load;
  GhostscriptError: typeof GhostscriptError;
  GhostscriptExitError: typeof GhostscriptExitError;
}>;
export default ghostscript;
