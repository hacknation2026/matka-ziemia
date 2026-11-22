import type {
  CausesResult,
  Recommendation,
  RecommendationsResult,
} from "@/features/dashboard";
import {
  WATER_LABELS,
  type WaterKind,
  type WaterResult,
} from "@/features/parcel/water";
import type { WaterAssessment } from "@/features/water-assessment";
import {
  contourAxisPl,
  directionPl,
  sidePl,
  type TerrainResult,
} from "@/features/parcel/terrain";

// Etap III (kroki 11, 12b, 13 z teoria-wzory.pdf) w wersji z danych, które mamy:
// JSON z /api/ocena-wodna, przyczyny z etapu II, odległości do wód (warstwa „water”, OSM)
// i ukształtowanie terenu z NMT GUGiK (krok 11a, warstwa „terrain”).
// shortcut: bez przebiegów modelu z kroków 6/12/12a (∆RO uprawy wzdłuż warstwic, efekt w dniach
// stresu, ∆D mulczu); dojdą, gdy API je policzy. Progi i reguły – założenia [P] jak w docs.

const BUFFER_M = 50; // ciek ≤ 50 m ⇒ strefa buforowa (krok 11)
const DITCH_M = 100; // rów ≤ 100 m – wersja kroku 11 bez NMT („do rozważenia”)
const NO_WATER_M = 500; // brak cieków i rowów w 500 m ⇒ retencja tylko w glebie i na polu
const MODERATE_SUSCEPTIBILITY = 0.3; // susza w ≥ 3 z 10 lat ⇒ podatność co najmniej umiarkowana [P]
const TYPICAL_TAW_MM = 186; // typowa gleba kat. III (krok 10)
const NET_EFFICIENCY = 0.8; // sprawność deszczowania η, dolna wartość (krok 13d)
const DAM_MIN_SHARE = 0.1; // zastawka ma sens, gdy podniesie wodę pod ≥ 10% działki [P]
const LOW_LYING_M = -0.5; // działka ≥ 0,5 m poniżej otoczenia ⇒ zbiera wodę z okolicy [P]
const HIGH_LYING_M = 1; // działka ≥ 1 m powyżej otoczenia ⇒ woda z niej ucieka [P]
const STORM_MM = 30; // ulewa odniesienia z kroku 11a(b)
// uprawy szerokorzędowe – na stoku najbardziej narażone na spływ i erozję
const ROW_CROPS = ["kukurydza", "ziemniaki", "buraki-cukrowe"];

// Okna nawodnień z tab. 8 e-poradnika (krok 13b), MM-DD. Jęczmień i ziemniaki – jak jare / późne.
const WINTER_CEREAL: [string, string][] = [
  ["04-20", "06-30"],
  ["09-10", "09-30"],
];
const SPRING_CEREAL: [string, string][] = [["05-15", "07-10"]];
const IRRIGATION_WINDOWS: Record<string, [string, string][]> = {
  "pszenica-ozima": WINTER_CEREAL,
  zyto: WINTER_CEREAL,
  pszenzyto: WINTER_CEREAL,
  "pszenica-jara": SPRING_CEREAL,
  jeczmien: SPRING_CEREAL,
  owies: SPRING_CEREAL,
  rzepak: [
    ["04-10", "04-25"],
    ["05-15", "05-31"],
    ["08-20", "09-30"],
  ],
  ziemniaki: [["06-10", "08-10"]],
  "buraki-cukrowe": [["06-20", "09-10"]],
  kukurydza: [["06-10", "08-31"]],
};

const num = (x: number) =>
  x.toLocaleString("pl-PL", { maximumFractionDigits: 1 });

const nearest = (water: WaterResult, kinds: WaterKind[]) =>
  kinds
    .flatMap((k) => {
      const w = water.nearest[k];
      return w ? [{ kind: k, ...w }] : [];
    })
    .sort((a, b) => a.distance_m - b.distance_m)[0];

/** Warstwa nawilżana przez deszczownię h [m] (tab. 11 e-poradnika, krok 13a). */
function wettedLayerM(cropId: string, category: string) {
  if (cropId === "buraki-cukrowe") return 0.6;
  if (cropId === "uzytki-zielone" && category === "IV") return 0.4;
  return 0.5;
}

export function recommend(
  a: WaterAssessment,
  causes: CausesResult,
  /** undefined – jeszcze się ładuje, null – nie udało się pobrać. */
  water: WaterResult | null | undefined,
  /** Krok 11a z NMT; undefined – jeszcze się ładuje, null – nie udało się pobrać. */
  terrain?: TerrainResult | null,
): RecommendationsResult {
  const items: Recommendation[] = [];
  const notes: string[] = [];
  const isCause = (f: string) =>
    causes.causes.some((c) => c.factor === f && c.effect === "przyczyna");
  const soil = a.soil;
  const mineral = soil?.kind === "mineral" ? soil : null;
  const w = a.steps.soilWater;
  const freq = a.steps.susceptibility?.frequency;

  // --- Retencja (krok 11, wersja uproszczona bez NMT) ---
  if (water) {
    const flowing = nearest(water, ["river", "stream", "canal", "ditch"]);
    const ditch = nearest(water, ["ditch", "canal"]);
    if (flowing && flowing.distance_m <= BUFFER_M) {
      items.push({
        group: "retencja",
        title: "Pas zieleni wzdłuż cieku",
        text: `${WATER_LABELS[flowing.kind]}${flowing.name ? ` ${flowing.name}` : ""} jest ${num(flowing.distance_m)} m od działki. Pas trawy lub zadrzewień (strefa buforowa) wzdłuż brzegu spowalnia odpływ wody, ogranicza erozję brzegu i zatrzymuje nawozy spływające z pola, zanim trafią do wody.`,
        signal: `ciek ≤ ${BUFFER_M} m od działki`,
      });
    }
    const dam = terrain?.dam;
    if (dam && freq && freq.p >= MODERATE_SUSCEPTIBILITY) {
      // krok 11a(c): zasięg piętrzenia z wysokości działki nad rowem; Lg wg kategorii gleby
      const light = mineral?.category === "I" || mineral?.category === "II";
      const share = light ? dam.share_250 : dam.share_100;
      const label = `${WATER_LABELS[dam.kind]}${dam.name ? ` ${dam.name}` : ""}`;
      if (share >= DAM_MIN_SHARE) {
        items.push({
          group: "retencja",
          title: "Zastawka na rowie",
          text: `${label} jest ${num(dam.distance_m)} m od działki, a susza zdarzała się tu w ${freq.k} z ${freq.n} ostatnich lat. Zastawka piętrząca wodę o ok. 0,5 m podniosłaby poziom wody pod ok. ${Math.round(share * 100)}% działki – tę część, która leży nie wyżej niż ok. 0,9 m nad dnem rowu. To przybliżenie z NMT – do sprawdzenia w terenie i uzgodnienia ze spółką wodną (może wymagać zgody Wód Polskich).`,
          signal: `ok. ${Math.round(share * 100)}% działki w zasięgu piętrzenia (NMT), susza w ${freq.k}/${freq.n} lat`,
          tentative: true,
        });
      } else {
        notes.push(
          `${label} jest blisko, ale prawie cała działka leży za wysoko nad rowem (lub za daleko), żeby zastawka podniosła pod nią wodę.`,
        );
      }
    } else if (
      !terrain &&
      ditch &&
      ditch.distance_m <= DITCH_M &&
      freq &&
      freq.p >= MODERATE_SUSCEPTIBILITY
    ) {
      items.push({
        group: "retencja",
        title: "Zastawka na rowie",
        text: `${WATER_LABELS[ditch.kind]} jest ${num(ditch.distance_m)} m od działki, a susza zdarzała się tu w ${freq.k} z ${freq.n} ostatnich lat. Zastawka lub odpływ regulowany zatrzyma wodę z wiosny na suche miesiące. Nie znamy wysokości działki nad rowem, więc skonsultuj to ze spółką wodną (może wymagać uzgodnień z Wodami Polskimi).`,
        signal: `rów ≤ ${DITCH_M} m i susza w ${freq.k}/${freq.n} lat`,
        tentative: true,
      });
    }
    if (!flowing || flowing.distance_m > NO_WATER_M) {
      items.push({
        group: "retencja",
        title: "Zatrzymuj wodę w glebie i na polu",
        text: `W promieniu ${NO_WATER_M} m nie ma cieków ani rowów, w których można spowolnić odpływ. Wodę zatrzymasz głównie w glebie i na samym polu (zob. agrotechnika).`,
        signal: `brak cieków i rowów ≤ ${NO_WATER_M} m`,
      });
    }
  } else {
    notes.push(
      water === null
        ? "Brak danych o ciekach i rowach – rekomendacje przy wodach pominięte."
        : "Dane o ciekach i rowach jeszcze się wczytują – rekomendacje przy wodach pojawią się za chwilę.",
    );
  }
  // --- Retencja na polu z NMT (krok 11a(b)) ---
  const sloped = !!terrain && terrain.slope.class !== "plaski";
  if (terrain) {
    const dep = terrain.depressions[0];
    if (dep) {
      items.push({
        group: "retencja",
        title: "Oczko wodne lub miejsce zatrzymania wody",
        text: `W ${sidePl(dep.side_deg)} części działki jest bezodpływowe zagłębienie (ok. ${num(dep.area_m2)} m², głębokość do ${num(dep.depth_max_m)} m). Mieści ok. ${num(dep.volume_m3)} m³ wody – tyle, ile spływa z ok. ${num(dep.volume_m3 / (STORM_MM / 1000) / 10_000)} ha przy ulewie ${STORM_MM} mm. Zostaw je jako miejsce okresowego zatrzymania wody (bez zasypywania i drenowania) albo pogłęb na oczko wodne. Sprawdź w terenie – oczko może wymagać uzgodnień.`,
        signal: "zagłębienie ≥ 0,2 m i ≥ 100 m² na działce (NMT)",
        tentative: true,
      });
    }
    if (sloped && terrain.outflow) {
      items.push({
        group: "retencja",
        title: "Pas zadarniony w miejscu odpływu",
        text: `Najwięcej wody opuszcza działkę w jej ${sidePl(terrain.outflow.side_deg)} części – spływa tam woda z ok. ${num(terrain.outflow.catchment_m2 / 10_000)} ha. Pas trawy (co najmniej kilka metrów szerokości) albo niski próg ziemny w tym miejscu spowolni spływ wody i ograniczy erozję gleby (zmywanie ziemi z pola).`,
        signal: `miejsce odpływu z działki (D8 na NMT), spadek ${num(terrain.slope.median_pct)}%`,
      });
    }
    if (terrain.relative_m <= LOW_LYING_M) {
      items.push({
        group: "retencja",
        title: "Nie przyspieszaj odpływu z obniżenia",
        text: `Działka leży średnio ${num(-terrain.relative_m)} m niżej niż otoczenie, więc zbiera wodę spływającą z okolicy. Zamiast szybko ją odprowadzać (drenowanie, pogłębianie rowów), lepiej ją zatrzymać: odpływ regulowany, pozostawienie wilgotnych miejsc.`,
        signal: `działka ${num(-terrain.relative_m)} m poniżej otoczenia (NMT)`,
      });
    } else if (terrain.relative_m >= HIGH_LYING_M) {
      items.push({
        group: "retencja",
        title: "Woda spływa z działki",
        text: `Działka leży średnio ${num(terrain.relative_m)} m wyżej niż otoczenie – woda z niej ucieka, a nie napływa. Najwięcej da zatrzymanie wody w samej glebie (więcej próchnicy, gleba przykryta roślinami lub resztkami; zob. agrotechnika).`,
        signal: `działka ${num(terrain.relative_m)} m powyżej otoczenia (NMT)`,
      });
    }
  }
  if (
    isCause("pogoda") &&
    (mineral?.category === "III" || mineral?.category === "IV")
  ) {
    items.push({
      group: "retencja",
      title: "Retencja w krajobrazie",
      text: "Wody brakuje przez pogodę, a gleba dobrze ją trzyma. Najwięcej da zatrzymanie wody w okolicy: oczka wodne, mokradła, zadrzewienia śródpolne. Nawadnianie dopiero wtedy, gdy to nie wystarczy.",
      signal: `pogoda przyczyną przy glebie kat. ${mineral.category}`,
    });
  }
  if (soil?.kind === "organic") {
    items.push({
      group: "retencja",
      title: "Odpływ regulowany i ochrona torfu",
      text: "Na glebie organicznej zapas wody zależy od poziomu wód gruntowych. Utrzymuj go wysoko: odpływ regulowany na rowach, nawodnienia podsiąkowe; przesuszony torf traci zdolność zatrzymywania wody.",
      signal: "gleba organiczna (kod IUNG 5)",
    });
  }

  // --- Agrotechnika (krok 12b) ---
  if (mineral?.category === "I" || mineral?.category === "II") {
    items.push({
      group: "agrotechnika",
      title: "Zwiększ pojemność wodną gleby",
      text: `Gleba kat. ${mineral.category} zatrzymuje ok. ${num(mineral.taw.mid)} mm wody dostępnej (typowa gleba ok. ${TYPICAL_TAW_MM} mm). Międzyplony, pozostawianie resztek pożniwnych, obornik i rzadsza, płytsza uprawa (np. bez orki) budują próchnicę, która zatrzymuje więcej wody. Efekt narasta przez kilka lat.`,
      signal: `gleba kat. ${mineral.category}${isCause("gleba") ? " i gleba przyczyną niedoboru" : ""}`,
    });
  }
  const phase = a.steps.cropDemand?.phase;
  if (!phase || phase === "poczatkowa" || phase === "poza_sezonem") {
    items.push({
      group: "agrotechnika",
      title: "Osłoń glebę",
      text: `${phase === "poczatkowa" ? "Uprawa jeszcze nie zakryła gleby" : "Pole jest teraz bez uprawy"}, więc woda paruje prosto z gleby. Zostaw resztki pożniwne lub mulcz albo szybko wysiej międzyplon – każde 10% powierzchni pod mulczem to ok. 5% mniej parowania z gleby.${mineral?.category === "IV" ? " Na glebie ciężkiej mulcz opóźnia wiosną jej nagrzewanie." : ""}`,
      signal:
        phase === "poczatkowa"
          ? "faza początkowa uprawy – gleba odkryta"
          : "okres bez uprawy – gleba odkryta",
    });
  }
  if (terrain && sloped && terrain.downslope_deg !== null) {
    // krok 11a(a) → 12: uprawa wzdłuż warstwic
    const steep = terrain.slope.class === "stok";
    const rowCrop = ROW_CROPS.includes(a.inputs.crop.id);
    items.push({
      group: "agrotechnika",
      title: "Uprawa wzdłuż warstwic",
      text: `Teren opada na ${directionPl(terrain.downslope_deg)} (mediana spadku ${num(terrain.slope.median_pct)}%${terrain.slope.share_over_6 > 0 ? `, ${Math.round(terrain.slope.share_over_6 * 100)}% działki powyżej 6%` : ""}). Orz, siej i prowadź przejazdy w poprzek spadku, w kierunku ${contourAxisPl(terrain.downslope_deg)} – bruzdy zatrzymują wtedy wodę zamiast ją odprowadzać.${steep ? " Na takim stoku dodaj pasy trawy w poprzek spadku." : ""}${steep && rowCrop ? ` ${a.inputs.crop.label} długo zostawia odkrytą glebę – na stoku rozważ uprawę w pasach z roślinami okrywowymi albo inną uprawę na najbardziej stromej części.` : ""}`,
      signal: `spadek ${num(terrain.slope.median_pct)}% (${steep ? "stok" : "teren umiarkowanie nachylony"}, NMT)`,
    });
  } else if (isCause("odplyw") && !terrain) {
    items.push({
      group: "agrotechnika",
      title: "Ogranicz spływ wody z pola",
      text: "Część opadów spływa po powierzchni. Uprawiaj i siej w poprzek spadku terenu, a w miejscu, którym woda opuszcza pole, zostaw pas trawy szeroki na kilka metrów – ograniczy erozję gleby.",
      signal: "spływ powierzchniowy przyczyną niedoboru",
      tentative: true,
    });
  }
  if (isCause("uprawa")) {
    items.push({
      group: "agrotechnika",
      title: "Rozważ inną uprawę w kolejnym sezonie",
      text: `${a.inputs.crop.label} potrzebuje dużo wody w okresie, gdy jej tu brakuje. Na kolejny sezon rozważ gatunek lub odmianę o głębszym korzeniu albo krótszym okresie wrażliwym${["pszenica-jara", "jeczmien", "owies"].includes(a.inputs.crop.id) ? " (np. formę ozimą zamiast jarej)" : ""}.`,
      signal: "uprawa przyczyną niedoboru",
    });
  }

  // --- Nawadnianie (krok 13, bez prognozy opadu) ---
  if (w && mineral && w.ks < 1) {
    const md = a.inputs.analysisDate.slice(5);
    const windows = IRRIGATION_WINDOWS[a.inputs.crop.id] ?? [];
    const inWindow = windows.some(([s, e]) => md >= s && md <= e);
    if (inWindow || w.ks < 0.5) {
      const h = wettedLayerM(a.inputs.crop.id, mineral.category);
      const rawH = w.p * ((mineral.taw.mid * h) / 1.5);
      // shortcut: brak w warstwie h przyjmujemy proporcjonalnie do głębokości korzeni; dokładniej – bilans B z kroku 13a
      const net = Math.min(0.75 * rawH, (w.depletionMm * h) / w.zrM);
      const gross = net / NET_EFFICIENCY;
      items.push({
        group: "nawadnianie",
        title: "Nawadnianie",
        text: `Rośliny mają za mało wody i ograniczają wzrost (wskaźnik stresu Ks = ${num(w.ks)}; 1 = brak stresu). Jeśli możesz nawadniać: dawka netto ok. ${Math.round(net)} mm, brutto ok. ${Math.round(gross)} mm (ok. ${Math.round(gross) * 10} m³/ha). Tyle przyjmie warstwa ${Math.round(h * 100)} cm, którą zwilża deszczownia – więcej przecieknie w głąb.${mineral.category === "I" ? " Na glebie bardzo lekkiej podziel dawkę na mniejsze porcje." : ""}${inWindow ? "" : " Uwaga: to poza typowym okresem nawodnień tej uprawy – tylko przy tak silnym stresie."} Zanim zaczniesz, sprawdź prognozę: jeśli w ciągu 3 dni ma solidnie padać, poczekaj.`,
        signal: inWindow
          ? `Ks < 1 w okresie nawodnień (${a.inputs.crop.label})`
          : "Ks < 0,5 poza okresem nawodnień",
        tentative: !inWindow,
      });
    }
  }

  if (terrain === undefined) {
    notes.push(
      "Ukształtowanie terenu (NMT) jeszcze się wczytuje – rekomendacje terenowe pojawią się za chwilę.",
    );
  } else if (terrain === null) {
    notes.push(
      "Brak danych o ukształtowaniu terenu (NMT GUGiK) – rekomendacje terenowe pominięte.",
    );
  }
  notes.push(
    "Nie liczymy jeszcze, ile wody rocznie zatrzyma uprawa wzdłuż warstwic (model CN) ani efektu działań w dniach stresu.",
  );
  return { items, notes };
}
