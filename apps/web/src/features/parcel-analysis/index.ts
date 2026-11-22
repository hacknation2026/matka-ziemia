// Public API of the parcel-analysis feature — import from "@/features/parcel-analysis", not from internal files.
export { default as ParcelAnalysisPanel } from "./components/ParcelAnalysisPanel";
export type { NewReport } from "./components/ParcelAnalysisPanel";
export { parseAnalysisParams } from "./lib/analysis";
export type { AnalysisParams } from "./lib/analysis";
