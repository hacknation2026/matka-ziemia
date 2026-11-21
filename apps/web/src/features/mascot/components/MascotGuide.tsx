"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MotherEarth from "./MotherEarth";

const HELLO =
  "Witaj! Jestem Matka Ziemia. Wpisz numer działki ewidencyjnej, wybierz uprawę i datę, a ja sprawdzę, czy Twojej ziemi brakuje wody.";

type Word = { text: string; start: number; t0: number; dur: number };

// Rozkłada zdanie na słowa z czasem wyświetlenia (napisy jak w karaoke).
function toWords(text: string): Word[] {
  let T = 0;
  return [...text.matchAll(/\S+/g)].map((m) => {
    const L = m[0].replace(/[^\p{L}]/gu, "").length;
    const w = { text: m[0], start: m.index ?? 0, t0: T, dur: 0.13 + 0.062 * L };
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
  text?: string;
  /** Sterowane z zewnątrz (np. przyciskiem „Pomocnik” w menu). Zamknięta Matka Ziemia:
   *  na desktopie zmniejsza się do 1/3 w prawym dolnym rogu, na telefonie znika. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// Matka Ziemia w rogu mapy: dymek z napisami i opcjonalnym głosem.
export default function MascotGuide({
  text = HELLO,
  open,
  onOpenChange,
}: Props) {
  const words = useMemo(() => toWords(text), [text]);
  const [active, setActive] = useState(-1);
  const [talking, setTalking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  // aktualne ustawienie głosu dla powitania po ponownym otwarciu (bez restartu efektu)
  const voiceRef = useRef(false);
  const raf = useRef(0);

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
    const step = (now: number) => {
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
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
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
      u.rate = 0.95;
      u.pitch = 1.1;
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

  // Po otwarciu (także ponownym) Matka Ziemia się wita; zamknięcie przerywa mowę.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => say(voiceRef.current), 500);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [open, say, stop]);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    voiceRef.current = next;
    if (next) say(true);
    else stop();
  };

  return (
    <div
      className={`pointer-events-none absolute right-2 bottom-0 left-2 z-[500] flex items-end justify-end gap-1 transition-[right,bottom,opacity,translate,visibility] duration-300 md:left-auto md:gap-2 ${
        open
          ? "md:right-16"
          : // desktop: zmniejszona w prawym dolnym rogu; telefon: płynnie znika w dół
            // (invisible po animacji — nie da się jej kliknąć ani złapać fokusem)
            "max-md:invisible max-md:translate-y-6 max-md:opacity-0 md:right-3 md:bottom-3"
      }`}
    >
      <div
        inert={!open}
        role="status"
        aria-live="polite"
        className={`pointer-events-auto mb-[28%] min-w-0 flex-1 origin-bottom-right md:w-72 md:flex-none rounded-2xl bg-white p-4 shadow-[0_12px_32px_-12px_rgb(0_0_0_/_0.35)] transition duration-200 ${
          open
            ? "scale-100 opacity-100"
            : "pointer-events-none scale-75 opacity-0"
        }`}
      >
        <p className="text-xs font-semibold text-leaf">Matka Ziemia</p>
        <p className="karaoke mt-2 text-[15px] leading-snug font-medium">
          {words.map((w, k) => (
            <span
              key={k}
              className={k === active ? "on" : k < active ? "said" : ""}
            >
              {w.text}{" "}
            </span>
          ))}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={toggleVoice}
            aria-pressed={voiceOn}
            className="inline-flex items-center gap-1.5 rounded-full bg-tile px-3 py-1.5 text-xs font-semibold transition hover:bg-line"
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
            {voiceOn ? "Wycisz" : "Włącz głos"}
          </button>
          <button
            type="button"
            onClick={() => say(voiceOn)}
            className="rounded-full bg-tile px-3 py-1.5 text-xs font-semibold transition hover:bg-line"
          >
            Powtórz
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full bg-tile px-3 py-1.5 text-xs font-semibold transition hover:bg-line"
          >
            Schowaj
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={open ? "Schowaj Matkę Ziemię" : "Pokaż Matkę Ziemię"}
        className={`pointer-events-auto aspect-[600/820] transition-[height] duration-300 ${
          open
            ? "h-[min(28vh,190px)] shrink-0 md:h-[min(46vh,380px)]"
            : // 1/3 pełnej wielkości z desktopu (na telefonie zamknięta jest ukryta)
              "h-[calc(min(46vh,380px)/3)] shrink-0"
        }`}
      >
        <MotherEarth speaking={speaking} talking={talking} sticker />
      </button>
    </div>
  );
}
