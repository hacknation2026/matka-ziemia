// Etap I – ocena sytuacji wodnej działki (docs/teoria-wzory.pdf, kroki 0–9).
export {
  AssessmentInputError,
  assessWaterSituation,
  type AssessmentInput,
  type WaterAssessment,
} from "./lib/assess";
export { CROPS, findCrop, type CropParams } from "./lib/crops";
export { DROUGHT_CLASS_LABELS, type DroughtClass } from "./lib/verdict";
export type { DataSource } from "./lib/sources";
export type { SusceptibilityResult } from "./lib/susceptibility";
