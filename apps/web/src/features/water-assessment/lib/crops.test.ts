import { CROPS, findCrop } from "./crops";
import { getKbwThreshold, KBW_THRESHOLDS, KBW_WINDOWS } from "./kbwThresholds";

describe("crops", () => {
  it("obsługuje wszystkie uprawy z ParcelPanel", () => {
    for (const label of [
      "Pszenica ozima",
      "Pszenica jara",
      "Żyto",
      "Jęczmień",
      "Pszenżyto",
      "Owies",
      "Kukurydza",
      "Rzepak",
      "Ziemniaki",
      "Buraki cukrowe",
      "Użytki zielone",
    ]) {
      expect(findCrop(label)?.label).toBe(label);
    }
  });

  it("szuka po slugu i bez polskich znaków", () => {
    expect(findCrop("pszenzyto")?.label).toBe("Pszenżyto");
    expect(findCrop("uzytki zielone")?.id).toBe("uzytki-zielone");
    expect(findCrop("banan")).toBeUndefined();
  });

  it("ma unikalne slugi", () => {
    expect(new Set(CROPS.map((c) => c.id)).size).toBe(CROPS.length);
  });
});

describe("kbwThresholds", () => {
  it("ma 14 okien i 14 wartości w każdym wierszu", () => {
    expect(KBW_WINDOWS).toHaveLength(14);
    for (const g of Object.values(KBW_THRESHOLDS)) {
      for (const row of Object.values(g.thresholds))
        expect(row).toHaveLength(14);
    }
  });

  it("zgadza się z fragmentem tabeli w teorii", () => {
    expect(getKbwThreshold("zboza_ozime", "I", 0)).toBe(-129);
    expect(getKbwThreshold("zboza_ozime", "IV", 7)).toBe(-285);
    expect(getKbwThreshold("kukurydza_ziarno", "II", 13)).toBe(-196);
    expect(getKbwThreshold("ziemniak", "III", 4)).toBe(-274);
    expect(getKbwThreshold("ziemniak", "I", 13)).toBeNull();
    expect(KBW_THRESHOLDS.burak_cukrowy.notRecommendedOn).toEqual(["I"]);
  });
});
