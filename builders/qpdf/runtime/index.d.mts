import { API_VERSION, packageInfo, isSupported, load } from "./wasm-zoo.mjs";
export * from "./wasm-zoo.mjs";

export declare const distributionProfile: "browser-full";
export declare const assets: Readonly<{ coreJsUrl: string; wasmUrl: string }>;

declare const qpdf: Readonly<{
  API_VERSION: typeof API_VERSION;
  packageInfo: typeof packageInfo;
  isSupported: typeof isSupported;
  distributionProfile: typeof distributionProfile;
  assets: typeof assets;
  load: typeof load;
}>;
export default qpdf;
