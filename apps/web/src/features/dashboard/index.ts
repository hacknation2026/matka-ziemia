// Public API of the dashboard feature — import from "@/features/dashboard", not from internal files.
export { default as ParcelPanel } from "./components/ParcelPanel";
export { CROPS } from "./lib/crops";
export { default as Rail } from "./components/Rail";
export { default as AppBar } from "./components/AppBar";
export { displayName } from "./lib/account";
export { default as SettingsPanel } from "./components/SettingsPanel";
export { default as WeatherPanel } from "./components/WeatherPanel";
export { default as SavedParcelsPanel } from "./components/SavedParcelsPanel";
export type { SavedParcel } from "./components/SavedParcelsPanel";
export { default as ParcelPanelSkeleton } from "./components/ParcelPanelSkeleton";
export { default as SettingsPanelSkeleton } from "./components/SettingsPanelSkeleton";
export { default as ReportsPanel } from "./components/ReportsPanel";
export { default as ReportView } from "./components/ReportView";
export type { Report, ReportContent } from "./components/ReportsPanel";
export { default as ReportCard } from "./components/ReportCard";
export { default as VerdictCard } from "./components/VerdictCard";
export type { Verdict } from "./components/VerdictCard";
export { default as CausesList } from "./components/CausesList";
export type { Cause, CausesResult } from "./components/CausesList";
export { default as ConfidenceInfo } from "./components/ConfidenceInfo";
export { default as RecommendationsList } from "./components/RecommendationsList";
export { default as WaterList } from "./components/WaterList";
export { default as SusceptibilityInfo } from "./components/SusceptibilityInfo";
export type { Susceptibility } from "./components/SusceptibilityInfo";
export type {
  Recommendation,
  RecommendationsResult,
} from "./components/RecommendationsList";
export type { Confidence, Signal } from "./components/ConfidenceInfo";
export { default as ConfirmDialog } from "./components/ConfirmDialog";
export { default as ParcelSelector } from "./components/ParcelSelector";
