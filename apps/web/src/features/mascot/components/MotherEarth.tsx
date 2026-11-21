"use client";

import { useEffect, useRef } from "react";
import { animateMotherEarth } from "./animateMotherEarth";
import { MOTHER_EARTH_SVG } from "./motherEarthMarkup";

type Props = {
  /** Usta otwarte na słowo (karaoke). */
  speaking?: boolean;
  /** Postać mówi: rusza głową i ręką. */
  talking?: boolean;
  /** Biały obrys jak naklejka, żeby postać nie zlewała się z ciemnym tłem. */
  sticker?: boolean;
  className?: string;
};

// Animowana Matka Ziemia (oddycha, mruga, globus się kręci).
export default function MotherEarth({
  speaking = false,
  talking = false,
  sticker = false,
  className = "",
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const state = useRef({ speaking, talking });

  useEffect(() => {
    state.current = { speaking, talking };
  }, [speaking, talking]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.innerHTML = MOTHER_EARTH_SVG;
    if (!sticker) svg.querySelector("#sticker")?.removeAttribute("filter");
    const stop = animateMotherEarth(svg, {
      speaking: () => state.current.speaking,
      talking: () => state.current.talking,
    });
    return () => {
      stop();
      svg.innerHTML = "";
    };
  }, [sticker]);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 600 820"
      role="img"
      aria-label="Matka Ziemia"
      className={`block h-full w-full ${className}`}
    />
  );
}
