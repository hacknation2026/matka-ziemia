// Teksty Matki Ziemi: samouczek przy pierwszym wejściu i sugerowane pytania.
// `target` to wartość atrybutu data-guide elementu, o którym mówi (jest wtedy
// wyróżniony, a reszta ekranu lekko przygasa).

export type GuideContext =
  | "mapa"
  | "dzialka"
  | "moje"
  | "pogoda"
  | "pogoda-pusta"
  | "raporty"
  | "raporty-puste";

export type TourStep = {
  target?: string;
  text: string;
  /** Tekst na telefonie, gdy element stoi gdzie indziej. */
  mobile?: string;
  next?: string;
};

export const TOUR: TourStep[] = [
  {
    target: "mapa",
    text: "Witaj w Kropli! Jestem Matka Ziemia. Pokażę Ci w minutę, jak sprawdzić pole.",
  },
  {
    target: "parcelId",
    text: "Tu wpisz numer działki ewidencyjnej. Znajdziesz go w wypisie z rejestru gruntów albo na Geoportalu.",
  },
  {
    target: "zapisz",
    text: "Tą zakładką zapiszesz działkę w Moich działkach, żeby nie wpisywać jej drugi raz.",
  },
  {
    target: "crop",
    text: "Wybierz, co teraz rośnie na polu. Pszenica pije inaczej niż kukurydza czy łąka.",
  },
  {
    target: "date",
    text: "Zostaw dzisiejszą datę. Jeśli chcesz udokumentować dawną suszę, wybierz dzień z ostatnich dziesięciu lat.",
  },
  {
    target: "submit",
    text: "Na koniec naciśnij Analizuj działkę. Pokażę ją na mapie i sprawdzę, czy brakuje jej wody.",
  },
  {
    target: "Moje działki",
    text: "Tutaj znajdziesz wszystkie zapisane działki.",
  },
  {
    target: "Pogoda",
    text: "Tutaj sprawdzisz pogodę na swoim polu: deszcz, bilans wody i prognozę na 7 dni.",
  },
  {
    target: "konto",
    text: "W lewym dolnym rogu jest Twoje konto. Kliknij je, żeby zmienić swoje dane.",
    mobile:
      "W rogu ekranu jest Twoje konto. Kliknij je, żeby zmienić swoje dane.",
  },
  {
    target: "Pomocnik",
    text: "To wszystko! Teraz się schowam. Gdy będziesz mieć pytanie, kliknij Pomocnik, a wrócę.",
    next: "Rozumiem",
  },
];

export type Question = {
  id: string;
  q: string;
  a: string;
  target?: string;
  /** Słowa, po których rozpoznaję to pytanie wpisane własnymi słowami. */
  keys: RegExp;
};

const SAVE: Question = {
  id: "zapisz",
  q: "Jak zapisać działkę?",
  a: "Wpisz numer i kliknij zakładkę obok pola z numerem. Działka trafi do Moich działek, żeby nie wpisywać jej drugi raz.",
  target: "zapisz",
  keys: /zapis|zachowa|zakładk/,
};

const RAIN: Question = {
  id: "deszcz",
  q: "Czy będzie padać?",
  a: "Spójrz na prognozę na 7 dni. Przy każdym dniu podaję, ile milimetrów deszczu spadnie. Kilka milimetrów to dla suchej gleby niewiele.",
  target: "prognoza",
  keys: /pada|deszcz|opad|prognoz/,
};

const BALANCE: Question = {
  id: "bilans",
  q: "Co znaczy bilans wody?",
  a: "To deszcz minus woda, która wyparowała z gleby i roślin przez 14 dni. Wynik na minusie znaczy, że pole traci wodę.",
  target: "bilans",
  keys: /bilans|minus|traci/,
};

const WEATHER_SOURCE: Question = {
  id: "zrodlo",
  q: "Skąd są dane pogodowe?",
  a: "Z serwisu Open-Meteo, dla środka Twojej działki. Prognoza jest na 7 dni, a bilans liczę z ostatnich 14 dni.",
  target: "teraz",
  keys: /skąd|dane|źród|open/,
};

const REPORT_WHO: Question = {
  id: "komu",
  q: "Komu pokazać raport?",
  a: "Raport możesz pokazać doradcy z ośrodka doradztwa rolniczego, ubezpieczycielowi albo komisji szacującej straty po suszy.",
  keys: /komu|pokaz|ubezpiecz|komisj|doradc|odr/,
};

export const HELP: Record<
  GuideContext,
  { intro: string; questions: Question[] }
> = {
  mapa: {
    intro: "O co chcesz zapytać? Wybierz pytanie albo napisz własne.",
    questions: [
      {
        id: "numer",
        q: "Gdzie znajdę numer działki?",
        a: "Numer jest w wypisie z rejestru gruntów i na decyzji podatkowej. Możesz też kliknąć swoje pole na Geoportalu, pokaże pełny identyfikator.",
        target: "parcelId",
        keys: /numer|identyfikator|geoportal|wypis|ewidenc/,
      },
      {
        id: "uprawa",
        q: "Dlaczego pytasz o uprawę?",
        a: "Każda roślina potrzebuje innej ilości wody. Od uprawy zależy, jaką wilgotność gleby uznam za normę na Twoim polu.",
        target: "crop",
        keys: /upraw|rośl|pszenic|kukurydz|rzepak/,
      },
      {
        id: "data",
        q: "Jaką datę wybrać?",
        a: "Na co dzień zostaw dzisiejszą. Jeśli chcesz udokumentować suszę z lata, wybierz na przykład dzień z lipca. Sięgam dziesięć lat wstecz.",
        target: "date",
        keys: /dat|dzień|kiedy/,
      },
      SAVE,
      {
        id: "dane",
        q: "Skąd bierzesz dane?",
        a: "Granice działki pobieram z ewidencji gruntów, a mapa to zdjęcia lotnicze z Geoportalu.",
        target: "mapa",
        keys: /dane|skąd|źród/,
      },
    ],
  },
  dzialka: {
    intro: "Pytaj śmiało o działkę, którą widzisz na mapie.",
    questions: [
      {
        id: "widze",
        q: "Co widzę na mapie?",
        a: "Obrys to granice Twojej działki z ewidencji gruntów. Pod spodem jest zdjęcie lotnicze z Geoportalu, więc widać prawdziwe pole.",
        target: "mapa",
        keys: /map|widz|obrys|granic/,
      },
      SAVE,
      {
        id: "inna",
        q: "Jak sprawdzić inną działkę?",
        a: "Wpisz nowy numer w polu z numerem działki i naciśnij Analizuj działkę.",
        target: "parcelId",
        keys: /inn|now|kolejn/,
      },
      {
        id: "ocena",
        q: "Kiedy zobaczę ocenę suszy?",
        a: "Ocena wody i porady pojawią się w panelu po analizie działki.",
        target: "submit",
        keys: /susz|ocen|wod|wynik/,
      },
      {
        id: "raport",
        q: "Komu przyda się raport?",
        a: "Raport z oceną wody możesz pokazać doradcy z ośrodka doradztwa rolniczego, ubezpieczycielowi albo komisji szacującej straty po suszy.",
        keys: /raport|komu|ubezpiecz|komisj|pomoc/,
      },
    ],
  },
  pogoda: {
    intro: "Pytaj śmiało o pogodę na Twoim polu.",
    questions: [
      RAIN,
      BALANCE,
      {
        id: "parowanie",
        q: "Co to jest parowanie?",
        a: "To woda, którą gleba i rośliny oddają do powietrza. W upale i na wietrze paruje jej więcej.",
        target: "bilans",
        keys: /parow|wyparow|ewapo/,
      },
      {
        id: "oprysk",
        q: "Kiedy najlepiej pryskać?",
        a: "Gdy wiatr jest słaby, przez kilka godzin nie ma padać, a temperatura jest umiarkowana. Najlepiej rano albo wieczorem. Zawsze sprawdź też etykietę środka.",
        target: "prognoza",
        keys: /prysk|oprysk|środ/,
      },
      WEATHER_SOURCE,
    ],
  },
  "pogoda-pusta": {
    intro:
      "Pokażę pogodę, gdy wybierzesz działkę. Możesz też użyć swojej lokalizacji.",
    questions: [
      {
        id: "jak",
        q: "Jak zobaczyć pogodę dla mojego pola?",
        a: "Wpisz numer działki na Mapie albo zapisz ją w Moich działkach. Możesz też kliknąć Użyj mojej lokalizacji.",
        target: "pusta",
        keys: /jak|zobacz|pole|lokaliz/,
      },
      RAIN,
      BALANCE,
      WEATHER_SOURCE,
    ],
  },
  moje: {
    intro: "Pomogę Ci z Twoimi działkami. Wybierz pytanie albo napisz własne.",
    questions: [
      {
        id: "pokaz",
        q: "Jak pokazać działkę na mapie?",
        a: "Kliknij działkę na liście. Pokażę ją na mapie i wpiszę jej numer do formularza.",
        keys: /pokaz|map|otworz|otwórz/,
      },
      {
        id: "dodaj",
        q: "Jak dodać działkę?",
        a: "Otwórz Mapę, wpisz numer działki i kliknij zakładkę obok pola z numerem.",
        target: "Mapa",
        keys: /doda|zapis|now/,
      },
      {
        id: "usun",
        q: "Jak usunąć działkę?",
        a: "Kliknij przycisk Usuń przy działce. Razem z nią znikną jej raporty, więc najpierw je pobierz.",
        keys: /usu|skasow/,
      },
      {
        id: "prywatnosc",
        q: "Czy ktoś inny widzi moje działki?",
        a: "Nie. Twoje działki widzisz tylko Ty, po zalogowaniu na swoje konto.",
        keys: /widzi|ktoś|prywat|bezpiecz/,
      },
    ],
  },
  raporty: {
    intro: "Pomogę Ci z raportami. Wybierz pytanie albo napisz własne.",
    questions: [
      {
        id: "otworz",
        q: "Jak otworzyć raport?",
        a: "Kliknij raport na liście. Pokaże się w miejscu mapy.",
        keys: /otw|zobacz|pokaż|czyt/,
      },
      {
        id: "pdf",
        q: "Jak zapisać raport jako PDF?",
        a: "Otwórz raport i naciśnij Drukuj / zapisz PDF u góry. W oknie drukowania wybierz Zapisz jako PDF.",
        keys: /pdf|druk|pobra|zapis/,
      },
      {
        id: "werdykt",
        q: "Co znaczy werdykt?",
        a: "Kolorowa kropka i werdykt mówią, czy działce brakuje wody. Niżej w raporcie są przyczyny i rekomendacje.",
        keys: /werdykt|kropk|kolor|ocen|susz/,
      },
      REPORT_WHO,
      {
        id: "usun",
        q: "Jak usunąć raport?",
        a: "Kliknij ikonę kosza obok raportu na liście.",
        keys: /usu|skasow|kosz/,
      },
    ],
  },
  "raporty-puste": {
    intro: "Nie masz jeszcze raportów. Zapytaj, a podpowiem, jak go zrobić.",
    questions: [
      {
        id: "dodaj",
        q: "Jak dodać raport?",
        a: "Otwórz Mapę, przeanalizuj działkę i kliknij Dodaj raport.",
        target: "Mapa",
        keys: /doda|zrob|zrób|now|utworz|utwórz/,
      },
      {
        id: "co",
        q: "Co będzie w raporcie?",
        a: "Werdykt o wodzie na działce, przyczyny, odległość od wody, rekomendacje i źródła danych.",
        keys: /co jest|co będzie|zawier|w raporcie|treś/,
      },
      REPORT_WHO,
    ],
  },
};

export const UNKNOWN =
  "Tego jeszcze nie umiem. Wybierz jedno z pytań poniżej albo zapytaj doradcę z ośrodka doradztwa rolniczego.";
