import { ParcelMap } from "@/features/maps";
import { parseAnalysisParams } from "@/features/parcel-analysis";

export default async function MapParcelPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id, crop, analysisDate } = parseAnalysisParams(await searchParams);
  return <ParcelMap initialId={id} crop={crop} analysisDate={analysisDate} />;
}
