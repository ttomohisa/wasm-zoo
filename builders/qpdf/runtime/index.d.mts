import { API_VERSION, packageInfo, isSupported, load, QpdfError, QpdfExitError, type QpdfOperations } from "./wasm-zoo.mjs";
export * from "./wasm-zoo.mjs";

export declare const distributionProfile: "browser-full";
export declare const assets: Readonly<{ coreJsUrl: string; wasmUrl: string }>;

export declare const { merge, split, extract, repair, encrypt, decrypt, linearize, pageCount, check }: QpdfOperations;

declare const qpdf: Readonly<QpdfOperations & {
  QpdfError: typeof QpdfError;
  QpdfExitError: typeof QpdfExitError;
  API_VERSION: typeof API_VERSION;
  packageInfo: typeof packageInfo;
  isSupported: typeof isSupported;
  distributionProfile: typeof distributionProfile;
  assets: typeof assets;
  load: typeof load;
}>;
export default qpdf;
