"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MotherEarth from "./MotherEarth";
import { HELP, TOUR, UNKNOWN, type GuideContext } from "./guideContent";

// Samouczek widzi się raz na konto: znacznik w koncie zapisuje rodzic przez `onTourDone`.

/** Na telefonie konto jest w górnym pasku, a nie w lewym dolnym rogu. */
const isPhone = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(max-width: 767px)").matches;

type Word = { text: string; start: number; t0: number; dur: number };

// Rozkłada zdanie na słowa z czasem wyświetlenia (napisy jak w karaoke).
function toWords(text: string): Word[] {
  let T = 0;
  return [...text.matchAll(/\S+/g)].map((m) => {
    const L = m[0].replace(/[^\p{L}]/gu, "").length;
    const w = { text: m[0], start: m.index ?? 0, t0: T, dur: 0.11 + 0.052 * L };
    T += w.dur;
    if (/,$/.test(w.text)) T += 0.28;
    if (/[.!?]$/.test(w.text)) T += 0.5;
    return w;
  });
}

function polishVoice() {
  const pl = speechSynthesis.getVoices().filter((v) => /^pl/i.test(v.lang));
  return (
    pl.find((v) => /zofia|ewa|paulina|female|google/i.test(v.name)) ?? pl[0]
  );
}

type Props = {
  /** Sterowane z zewnątrz (przycisk „Pomocnik” w menu). Zamknięta Matka Ziemia znika. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Co jest teraz na ekranie: od tego zależą sugerowane pytania. */
  context: GuideContext;
  /** Konto ma już znacznik obejrzanego samouczka. */
  tourSeen?: boolean;
  /** Wywoływane po „Rozumiem” albo „Pomiń samouczek”. */
  onTourDone?: () => void;
};

// Matka Ziemia: przy pierwszym wejściu prowadzi samouczek krok po kroku,
// potem się chowa i wraca z „Pomocnika” z sugerowanymi pytaniami.
export default function MascotGuide({
  open,
  onOpenChange,
  context,
  tourSeen = false,
  onTourDone,
}: Props) {
  const [touring, setTouring] = useState(false);
  const [step, setStep] = useState(0);
  const [questionId, setQuestionId] = useState<string | null>(null);
  const [custom, setCustom] = useState<string | null>(null);
  const [asked, setAsked] = useState<string[]>([]);
  const [small, setSmall] = useState(false);
  const [draft, setDraft] = useState("");

  const help = HELP[context];
  const question = help.questions.find((q) => q.id === questionId);
  const tourStep = TOUR[step];
  const text = touring
    ? tourStep.mobile && isPhone()
      ? tourStep.mobile
      : tourStep.text
    : (custom ?? question?.a ?? help.intro);
  const target = touring ? tourStep.target : question?.target;

  const words = useMemo(() => toWords(text), [text]);
  const [active, setActive] = useState(-1);
  const [talking, setTalking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  // aktualne ustawienie głosu (bez restartu efektu)
  const voiceRef = useRef(true);
  const raf = useRef(0);

  // Pierwsze wejście: samouczek.
  useEffect(() => {
    if (tourSeen) return;
    const t = setTimeout(() => {
      setTouring(true);
      setStep(0);
      onOpenChange(true);
    }, 600);
    return () => clearTimeout(t);
    // tylko raz, po wejściu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Inny ekran = inne pytania, zaczynamy od powitania. Zamknięcie też wraca do powitania,
  // a otwarcie z menu pokazuje Matkę Ziemię w pełnej wielkości.
  // Stan poprawiamy w trakcie renderu po zmianie propsów (zalecany przez Reacta wzorzec
  // zamiast setState w efekcie, który dawał dodatkowy render ze starym stanem).
  const [prev, setPrev] = useState({ context, open });
  if (prev.context !== context || prev.open !== open) {
    setPrev({ context, open });
    if (prev.context !== context || !open) {
      setQuestionId(null);
      setCustom(null);
    }
    if (open && !prev.open) setSmall(false);
  }

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    if (typeof window !== "undefined" && "speechSynthesis" in window)
      speechSynthesis.cancel();
    setTalking(false);
    setSpeaking(false);
  }, []);

  // Napisy bez głosu: słowa podświetlają się w swoim tempie.
  const playSilent = useCallback(() => {
    const list = words;
    const total = list.at(-1) ? list.at(-1)!.t0 + list.at(-1)!.dur : 0;
    const t0 = performance.now();
    setTalking(true);
    const tick = (now: number) => {
      const since = (now - t0) / 1000;
      let k = -1;
      list.forEach((w, i) => {
        if (since >= w.t0) k = i;
      });
      setActive(k);
      setSpeaking(k >= 0 && since < list[k].t0 + list[k].dur - 0.03);
      if (since > total + 0.2) {
        setActive(list.length);
        setTalking(false);
        setSpeaking(false);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [words]);

  const say = useCallback(
    (withVoice: boolean) => {
      stop();
      setActive(-1);
      if (!withVoice || !("speechSynthesis" in window)) return playSilent();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "pl-PL";
      const v = polishVoice();
      if (v) u.voice = v;
      u.rate = 1.2;
      u.pitch = 1.4;
      let mouthTimer = 0;
      u.onstart = () => {
        setTalking(true);
        setSpeaking(true);
      };
      u.onboundary = (e) => {
        if (e.name && e.name !== "word") return;
        let k = 0;
        words.forEach((w, i) => {
          if (w.start <= e.charIndex) k = i;
        });
        setActive(k);
        setSpeaking(true);
        clearTimeout(mouthTimer);
        mouthTimer = window.setTimeout(() => setSpeaking(false), 260);
      };
      u.onend = () => {
        setActive(words.length);
        setTalking(false);
        setSpeaking(false);
      };
      u.onerror = () => playSilent();
      speechSynthesis.speak(u);
    },
    [playSilent, stop, text, words],
  );

  // Każdy nowy tekst Matka Ziemia wypowiada; schowanie przerywa mowę.
  useEffect(() => {
    if (!open || small) return;
    const t = setTimeout(() => say(voiceRef.current), 250);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [open, small, say, stop]);

  // To, o czym mówi, zostaje wyraźne, a reszta ekranu lekko przygasa (bez ramek).
  useEffect(() => {
    if (!open || small || !target) return;
    const root = document.documentElement;
    const els = document.querySelectorAll<HTMLElement>(
      `[data-guide="${CSS.escape(target)}"]`,
    );
    if (!els.length) return;
    root.dataset.guideFocus = "";
    els.forEach((el) => (el.dataset.guideOn = ""));
    return () => {
      delete root.dataset.guideFocus;
      els.forEach((el) => delete el.dataset.guideOn);
    };
  }, [open, small, target]);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    voiceRef.current = next;
    if (next) say(true);
    else stop();
  };

  const endTour = () => {
    onTourDone?.();
    setTouring(false);
    setStep(0);
    onOpenChange(false);
  };

  const ask = (id: string) => {
    setCustom(null);
    setQuestionId(id);
    setAsked((a) => (a.includes(id) ? a : [...a, id]));
  };

  const askOwn = (e: React.FormEvent) => {
    e.preventDefault();
    const v = draft.toLowerCase().trim();
    if (!v) return;
    setDraft("");
    const hit = help.questions.find((q) => q.keys.test(v));
    if (hit) ask(hit.id);
    else {
      setQuestionId(null);
      setCustom(UNKNOWN);
    }
  };

  const chip =
    "rounded-full bg-white/75 px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition hover:bg-white disabled:cursor-default disabled:opacity-40";

  return (
    <div
      className={`pointer-events-none absolute right-2 bottom-0 left-2 z-[500] flex items-end justify-end gap-1 transition-[opacity,translate,visibility] duration-300 md:right-16 md:left-auto md:gap-2 ${
        open ? "" : "invisible translate-y-6 opacity-0"
      }`}
    >
      <div
        inert={!open || small}
        role="status"
        aria-live="polite"
        className={`pointer-events-auto relative mb-[28%] min-w-0 flex-1 origin-bottom-right rounded-[20px] border border-white/70 bg-[rgb(222_244_228/0.66)] p-4 shadow-[0_18px_40px_-22px_rgb(0_0_0/0.55)] backdrop-blur-[16px] backdrop-saturate-150 transition duration-200 md:w-[360px] md:flex-none ${
          open && !small
            ? "scale-100 opacity-100"
            : "pointer-events-none scale-75 opacity-0"
        }`}
      >
        {/* ogonek dymka w stronę Matki Ziemi */}
        <span
          aria-hidden="true"
          className="absolute -right-3 bottom-10 h-5 w-3 bg-[rgb(222_244_228/0.66)] backdrop-blur-[16px] [clip-path:polygon(0_0,100%_50%,0_100%)]"
        />
        <div className="flex items-center gap-2">
          <p className="flex-1 text-xs font-semibold text-leaf-2">
            Matka Ziemia{touring ? "" : " · Pomocnik"}
          </p>
          {touring && (
            <span className="text-[11.5px] font-bold text-muted tabular-nums">
              {step + 1} z {TOUR.length}
            </span>
          )}
          <button
            type="button"
            onClick={toggleVoice}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? "Wycisz" : "Włącz głos"}
            title={voiceOn ? "Wycisz" : "Włącz głos"}
            className="grid size-7 place-items-center rounded-full bg-white/75 transition hover:bg-white aria-pressed:bg-leaf aria-pressed:text-white"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M11 5 6 9H2v6h4l5 4V5z" />
              {voiceOn ? (
                <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              ) : (
                <path d="m16 9 5 6m0-6-5 6" />
              )}
            </svg>
          </button>
          <button
            type="button"
            onClick={touring ? endTour : () => onOpenChange(false)}
            aria-label={touring ? "Zamknij samouczek" : "Schowaj Matkę Ziemię"}
            className="-mr-1.5 grid size-7 place-items-center rounded-full text-lg leading-none text-muted transition hover:bg-white/60"
          >
            ×
          </button>
        </div>

        <p className="karaoke mt-2 text-[15px] leading-snug font-medium">
          {words.map((w, k) => (
            // spacja poza słowem, żeby zielone podświetlenie obejmowało samo słowo
            <span key={`${text}-${k}`}>
              <span className={k === active ? "on" : k < active ? "said" : ""}>
                {w.text}
              </span>{" "}
            </span>
          ))}
        </p>

        {touring ? (
          <div className="mt-3 flex items-center justify-end gap-1.5">
            {step < TOUR.length - 1 && (
              <button
                type="button"
                onClick={endTour}
                className="mr-auto text-xs font-semibold whitespace-nowrap text-muted transition hover:text-soil"
              >
                Pomiń samouczek
              </button>
            )}
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className={chip}
            >
              Wstecz
            </button>
            <button
              type="button"
              onClick={() =>
                step < TOUR.length - 1 ? setStep(step + 1) : endTour()
              }
              className="rounded-full bg-leaf px-4 py-1.5 text-[13px] font-bold whitespace-nowrap text-white transition hover:bg-leaf-2"
            >
              {tourStep.next ?? "Dalej"}
            </button>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-1.5">
            <p className="text-[11px] font-bold tracking-[0.06em] text-[#557060] uppercase">
              {question ? "Zapytaj jeszcze" : "Sugerowane pytania"}
            </p>
            <div className="flex max-h-[34vh] flex-col gap-1.5 overflow-y-auto">
              {help.questions.map((q) => {
                const current = q.id === questionId;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => ask(q.id)}
                    aria-current={current || undefined}
                    className={`flex items-center gap-2.5 rounded-[14px] px-3 py-2 text-left text-[13.5px] font-semibold transition ${
                      current
                        ? "bg-leaf text-white"
                        : `bg-white/80 hover:bg-white ${asked.includes(q.id) ? "text-[#557060]" : ""}`
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-[22px] shrink-0 place-items-center rounded-full text-xs ${
                        current ? "bg-white/25" : "bg-leaf-soft text-leaf-2"
                      }`}
                    >
                      ?
                    </span>
                    {q.q}
                  </button>
                );
              })}
            </div>
            <form
              onSubmit={askOwn}
              className="mt-1 flex items-center gap-1.5 rounded-full bg-white/60 py-1 pr-1 pl-3.5"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Albo zapytaj własnymi słowami…"
                aria-label="Twoje pytanie"
                className="h-8 min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted"
              />
              <button
                type="submit"
                aria-label="Zapytaj"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-leaf text-white transition hover:bg-leaf-2"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </form>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => setSmall((s) => !s)}
        aria-label={small ? "Powiększ Matkę Ziemię" : "Zmniejsz Matkę Ziemię"}
        title="Kliknij, żeby zmniejszyć albo powiększyć"
        className={`pointer-events-auto aspect-[600/820] shrink-0 transition-[height] duration-300 ${
          small
            ? "h-[min(16vh,110px)] md:h-[min(24vh,190px)]"
            : "h-[min(28vh,190px)] md:h-[min(50vh,420px)]"
        }`}
      >
        <MotherEarth speaking={speaking} talking={talking} sticker />
      </button>
    </div>
  );
}
