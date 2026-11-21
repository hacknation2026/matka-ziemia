// Dorysowuje detale Matki Ziemi i porusza nią (oddech, mruganie, usta, globus).
// Przeniesione 1:1 z zaakceptowanej wizualizacji „Kropla”.
const NS = "http://www.w3.org/2000/svg";
const LEAFC = ["#2E7F5E", "#3A9470", "#7BC24F", "#5DB585", "#226650"];

type Attrs = Record<string, string | number>;

export type MouthState = {
  /** Postać mówi (porusza głową i ręką). */
  talking: () => boolean;
  /** Usta są w tej chwili otwarte na słowo. */
  speaking: () => boolean;
};

export function animateMotherEarth(svg: SVGSVGElement, mouth: MouthState) {
  const $ = <T extends Element = SVGElement>(id: string) =>
    svg.querySelector(`#${id}`) as T;
  const el = (tag: string, attrs: Attrs, parent?: Element) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, String(attrs[k]));
    parent?.appendChild(e);
    return e;
  };
  let sd = 11;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const leafAt = (
    p: Element,
    x: number,
    y: number,
    rot: number,
    sc: number,
    col: string,
  ) =>
    el(
      "use",
      {
        href: "#leaf",
        transform: `translate(${x} ${y}) rotate(${rot}) scale(${sc})`,
        fill: col,
      },
      p,
    );

  // liście wzdłuż włosów
  const backLeaves = $("backLeaves");
  for (let i = 0; i < 34; i++) {
    const s = i % 2 ? 1 : -1;
    const k = Math.floor(i / 2) / 16;
    const y = 170 + k * 520;
    const x = 300 + s * (114 + Math.sin(k * 5) * 6 + k * 20);
    leafAt(
      backLeaves,
      x,
      y,
      s * (70 + rnd() * 40) + (rnd() - 0.5) * 30,
      0.7 + rnd() * 0.5,
      LEAFC[(rnd() * LEAFC.length) | 0],
    );
  }
  for (let i = 0; i < 10; i++)
    leafAt(
      backLeaves,
      140 + i * 35,
      676 + Math.sin(i) * 12,
      180 + (rnd() - 0.5) * 60,
      0.8,
      LEAFC[i % LEAFC.length],
    );
  const fl = $("frontLeaves");
  (
    [
      [190, 430, -160],
      [208, 380, -120],
      [218, 330, -110],
      [226, 280, -100],
      [410, 430, 160],
      [392, 380, 120],
      [382, 330, 110],
      [374, 280, 100],
      [198, 448, -170],
      [402, 448, 170],
    ] as const
  ).forEach(([x, y, r], i) =>
    leafAt(fl, x, y, r, 0.7, LEAFC[i % LEAFC.length]),
  );

  // wianek
  const crown = $("crown");
  const flower = (x: number, y: number, r: number, c: string) => {
    const g = el("g", { transform: `translate(${x} ${y}) scale(${r})` }, crown);
    for (let k = 0; k < 5; k++)
      el(
        "ellipse",
        {
          cx: 0,
          cy: -7,
          rx: 4.6,
          ry: 7,
          fill: c,
          transform: `rotate(${k * 72})`,
        },
        g,
      );
    el("circle", { r: 3.6, fill: "#E5862B" }, g);
  };
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.12 + i * 0.095);
    const x = 300 - Math.cos(a) * 74;
    const y = 170 - Math.sin(a) * 40;
    if (i % 2)
      leafAt(
        crown,
        x,
        y + 4,
        (a * 180) / Math.PI - 90 + (i % 4 ? 30 : -30),
        0.55,
        "#7BC24F",
      );
    flower(x, y, i === 4 ? 1.25 : 0.95, i % 2 ? "#F2B636" : "#FFF3D6");
  }

  // dekolt i dół sukienki
  const nl = $("neckLeaves");
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const x = 200 + t * 200;
    const y =
      400 +
      Math.sin(t * Math.PI * 2) * -16 +
      (Math.abs(t - 0.5) < 0.08 ? 14 : 0);
    leafAt(nl, x, y, 180 + (t - 0.5) * 60, 0.5, i % 2 ? "#7BC24F" : "#5DB585");
  }
  const hem = $("hem");
  for (let i = 0; i < 22; i++)
    leafAt(
      hem,
      140 + i * 15.5,
      812,
      180 + (rnd() - 0.5) * 40,
      0.8,
      i % 2 ? "#7BC24F" : "#3F8A4C",
    );

  // oczy (szmaragdowe)
  const eyesG = $("eyes");
  const defs = svg.querySelector("defs")!;
  const ig = el(
    "radialGradient",
    { id: "gIris", cx: ".5", cy: ".55", r: ".55" },
    defs,
  );
  (
    [
      ["0", "#B8F0C0"],
      [".45", "#3FA66A"],
      [".8", "#1F6B45"],
      ["1", "#0C3A24"],
    ] as const
  ).forEach(([o, c]) => el("stop", { offset: o, "stop-color": c }, ig));
  const sh = el(
    "radialGradient",
    { id: "gShadow", cx: ".5", cy: ".7", r: ".6" },
    defs,
  );
  (
    [
      ["0", "#8A4A3A", 0.45],
      ["1", "#8A4A3A", 0],
    ] as const
  ).forEach(([o, c, op]) =>
    el("stop", { offset: o, "stop-color": c, "stop-opacity": op }, sh),
  );
  const eyes: { iris: Element; lidG: Element; lashG: Element }[] = [];
  (
    [
      [272, -1],
      [328, 1],
    ] as const
  ).forEach(([cx, s]) => {
    const g = el("g", {}, eyesG);
    const outer = cx + s * 22;
    const inner = cx - s * 20;
    const top = `C${cx - s * 16} 199 ${cx + s * 14} 196 ${outer} 211`;
    const shape = `M${inner} 217 ${top} C${cx + s * 18} 229 ${cx - s * 12} 234 ${inner} 217Z`;
    el(
      "ellipse",
      { cx: cx + s * 2, cy: 202, rx: 27, ry: 12, fill: "url(#gShadow)" },
      g,
    );
    el(
      "path",
      {
        d: `M${inner + s * 1} 207 C${cx - s * 14} 191 ${cx + s * 12} 188 ${outer - s * 1} 202`,
        fill: "none",
        stroke: "#8A4E2C",
        "stroke-opacity": 0.45,
        "stroke-width": 1.6,
        "stroke-linecap": "round",
      },
      g,
    );
    const clipId = "ce" + cx;
    const cp = el("clipPath", { id: clipId }, g);
    el("path", { d: shape }, cp);
    el("path", { d: shape, fill: "#FFF8F2" }, g);
    const innerG = el("g", { "clip-path": `url(#${clipId})` }, g);
    const iris = el("g", {}, innerG);
    const ix = cx + s * 1;
    el(
      "circle",
      {
        cx: ix,
        cy: 216.5,
        r: 12.2,
        fill: "url(#gIris)",
        stroke: "#3A1A06",
        "stroke-width": 1.4,
      },
      iris,
    );
    el("circle", { cx: ix, cy: 217, r: 5.4, fill: "#160B04" }, iris);
    el("circle", { cx: ix - 3.6, cy: 212, r: 3.2, fill: "#fff" }, iris);
    el(
      "circle",
      { cx: ix + 4.6, cy: 221.5, r: 1.5, fill: "#fff", opacity: 0.9 },
      iris,
    );
    el(
      "path",
      {
        d: `M${ix - 7} 224 Q${ix} 228 ${ix + 7} 224`,
        fill: "none",
        stroke: "#FFD58A",
        "stroke-opacity": 0.6,
        "stroke-width": 1.5,
      },
      iris,
    );
    const lidG = el("g", {}, innerG);
    el(
      "path",
      {
        d: `M${inner - s * 3} 170 L${outer + s * 3} 170 L${outer + s * 3} 211 Q${cx} 199 ${inner - s * 3} 216Z`,
        fill: "#C98457",
      },
      lidG,
    );
    el(
      "path",
      {
        d: `M${inner} 216 Q${cx} 201 ${outer} 211`,
        fill: "none",
        stroke: "#7A3E20",
        "stroke-opacity": 0.3,
        "stroke-width": 3,
      },
      lidG,
    );
    const lashG = el("g", {}, g);
    el(
      "path",
      {
        d: `M${inner} 217 Q${cx} 199 ${outer} 211 L${outer + s * 9} 204 L${outer - s * 1} 214 Q${cx} 204 ${inner} 217Z`,
        fill: "#1E120A",
      },
      lashG,
    );
    (
      [
        [0.62, 7],
        [0.78, 8],
        [0.92, 9],
      ] as const
    ).forEach(([k, len]) => {
      const x = inner + (outer - inner) * k;
      const y = 217 + (211 - 217) * k - (1 - Math.pow(2 * k - 1, 2)) * 9;
      el(
        "path",
        {
          d: `M${x} ${y + 1} Q${x + s * len * 0.5} ${y - len * 0.5} ${x + s * len * 1.2} ${y - len * 0.55}`,
          fill: "none",
          stroke: "#1E120A",
          "stroke-width": 1.6,
          "stroke-linecap": "round",
        },
        lashG,
      );
    });
    el(
      "path",
      {
        d: `M${inner + s * 3} 220 C${cx - s * 10} 232 ${cx + s * 16} 229 ${outer - s * 2} 214`,
        fill: "none",
        stroke: "#5A3018",
        "stroke-opacity": 0.5,
        "stroke-width": 1.3,
        "stroke-linecap": "round",
      },
      g,
    );
    eyes.push({ iris, lidG, lashG });
  });

  // kontynenty (dwie kopie obok siebie, żeby globus kręcił się bez przerwy)
  const lands = $("lands");
  const shapes = [
    "M20 40 C40 10 90 14 104 40 C116 62 96 74 100 98 C104 124 80 150 60 140 C44 132 50 110 34 96 C16 82 6 60 20 40Z",
    "M150 70 C176 52 214 60 224 84 C232 104 214 116 220 136 C226 160 204 182 186 172 C170 162 170 140 156 128 C140 114 132 84 150 70Z",
    "M60 170 C80 160 110 166 118 184 C124 200 106 210 92 214 C76 218 56 206 52 192 C50 182 52 174 60 170Z",
    "M180 20 C196 12 216 18 218 30 C220 42 204 46 192 44 C180 42 172 28 180 20Z",
  ];
  const dry = [
    "M70 60 C82 54 92 62 88 74 C84 84 70 84 66 74 C64 68 66 62 70 60Z",
    "M176 96 C190 90 204 98 200 112 C196 122 182 124 176 114 C172 106 172 100 176 96Z",
  ];
  const landG = el("g", {}, lands);
  for (let c = 0; c < 2; c++) {
    const g = el("g", { transform: `translate(${184 + c * 240} 446)` }, landG);
    shapes.forEach((d, i) =>
      el("path", { d, fill: i % 2 ? "#5FAE45" : "#4E9F3E" }, g),
    );
    dry.forEach((d) => el("path", { d, fill: "#E2BC5C" }, g));
  }

  // patrzy w stronę kursora
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    look.tx = Math.max(
      -1,
      Math.min(1, (e.clientX - (r.left + r.width / 2)) / 400),
    );
    look.ty = Math.max(
      -1,
      Math.min(1, (e.clientY - (r.top + r.height * 0.3)) / 400),
    );
  };
  addEventListener("pointermove", onMove);

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let blinkAt = performance.now() + 1500;
  let mouthO = 0;
  const clock0 = performance.now();
  const whole = $("whole"),
    head = $("head"),
    backHair = $("backHair");
  const mIn = $("mIn"),
    mCav = $("mCav"),
    mTeeth = $("mTeeth"),
    mLine = $("mLine");
  const lipL = $("lipL"),
    lipU = $("lipU"),
    drop = $("drop"),
    armR = $("armR"),
    handR = $("handR");
  const tongue = $("mTongue");
  tongue.style.opacity = "0";

  let raf = 0;
  const tick = (now: number) => {
    const t = (now - clock0) / 1000;
    const amp = reduce ? 0.3 : 1;
    const speaking = mouth.speaking();
    const talking = mouth.talking();

    // usta: łagodnie się otwierają, kąciki zostają złączone
    const target = speaking
      ? 0.3 +
        0.7 *
          Math.abs(Math.sin(t * 14 + Math.sin(t * 4.3) * 2)) *
          (0.6 + 0.4 * Math.sin(t * 2.1))
      : 0;
    mouthO += (target - mouthO) * 0.35;
    const g = mouthO * 9,
      LX = 274,
      RX = 326,
      CY = 256;
    const q = (c: number) => (2 * c - CY).toFixed(2);
    const ui = 260,
      li = 260 + g,
      lo = 269 + g * 0.75;
    const cav = `M${LX} ${CY} Q300 ${q(ui)} ${RX} ${CY} Q300 ${q(li)} ${LX} ${CY}Z`;
    mIn.setAttribute("d", cav);
    mCav.setAttribute("d", cav);
    mTeeth.setAttribute(
      "d",
      `M${LX} ${CY} Q300 ${q(ui)} ${RX} ${CY} L${RX} ${CY + 2} Q300 ${q(ui + 1.8)} ${LX} ${CY + 1.5}Z`,
    );
    lipU.setAttribute(
      "d",
      `M${LX} ${CY} C284 248.5 293 248.5 300 251.5 C307 248.5 316 248.5 ${RX} ${CY} Q300 ${q(ui)} ${LX} ${CY}Z`,
    );
    lipL.setAttribute(
      "d",
      `M${LX} ${CY} Q300 ${q(li)} ${RX} ${CY} Q300 ${q(lo)} ${LX} ${CY}Z`,
    );
    mLine.setAttribute(
      "d",
      `M${LX + 3} ${CY + 0.5} Q300 ${q(ui + 0.3)} ${RX - 3} ${CY + 0.5}`,
    );
    mLine.style.opacity = g < 1 ? "1" : "0";

    // oddech i kołysanie
    const breathe = Math.sin(t * 1.6);
    whole.setAttribute(
      "transform",
      `translate(0 ${(breathe * 2 * amp).toFixed(2)}) rotate(${(Math.sin(t * 0.5) * 0.8 * amp).toFixed(2)} 300 800)`,
    );
    look.x += (look.tx - look.x) * 0.06;
    look.y += (look.ty - look.y) * 0.06;
    const tilt =
      Math.sin(t * 0.8) * 2.2 * amp +
      (talking ? Math.sin(t * 2.4) * 1.2 * amp : 0) +
      look.x * 3;
    head.setAttribute(
      "transform",
      `rotate(${tilt.toFixed(2)} 300 300) translate(${(look.x * 3).toFixed(2)} ${(look.y * 2 + (talking ? Math.sin(t * 5) * 0.8 : 0)).toFixed(2)})`,
    );
    backHair.setAttribute(
      "transform",
      `rotate(${(tilt * 0.5 + Math.sin(t * 1.1) * 0.8).toFixed(2)} 300 160)`,
    );
    eyes.forEach((e) =>
      e.iris.setAttribute(
        "transform",
        `translate(${(look.x * 4).toFixed(2)} ${(look.y * 1.5).toFixed(2)})`,
      ),
    );

    // spokojne mrugnięcie
    if (now > blinkAt) {
      const b = (now - blinkAt) / 170;
      const s = b < 1 ? 1 - b : b < 2 ? b - 1 : 1;
      const k = 1 - Math.max(0, s);
      eyes.forEach((e) => {
        e.lidG.setAttribute("transform", `translate(0 ${(k * 26).toFixed(2)})`);
        e.lashG.setAttribute(
          "transform",
          `translate(0 ${(k * 14).toFixed(2)})`,
        );
      });
      if (b >= 2) {
        blinkAt = now + 2400 + Math.random() * 3000;
        eyes.forEach((e) => {
          e.lidG.removeAttribute("transform");
          e.lashG.removeAttribute("transform");
        });
      }
    }

    // globus się kręci, kropelka krąży jak księżyc
    landG.setAttribute(
      "transform",
      `translate(${(-(t * 14) % 240).toFixed(2)} 0)`,
    );
    const oa = t * 0.7;
    drop.setAttribute(
      "transform",
      `translate(${(300 + Math.cos(oa) * 175).toFixed(1)} ${(560 + Math.sin(oa * 2) * 14 - 40).toFixed(1)}) scale(${(0.85 + Math.sin(oa) * 0.15).toFixed(3)})`,
    );
    drop.style.opacity = Math.sin(oa) < -0.2 ? "0.55" : "1";

    // lekki gest ręką podczas mówienia
    const armT = talking
      ? `rotate(${(Math.sin(t * 2.2) * 1.2).toFixed(2)} 394 360)`
      : "";
    armR.setAttribute("transform", armT);
    handR.setAttribute(
      "transform",
      `${armT} translate(388 624) scale(-1 1) rotate(38) scale(1.15)`,
    );

    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("pointermove", onMove);
  };
}
