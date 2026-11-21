type Size = { x: number; y: number };

// Najmniejszy zoom, przy którym prostokąt (jego rozmiar w px przy zoomie 0) zajmuje
// co najmniej `coverage` powierzchni widoku. Zakłada, że widok nie wyjeżdża poza
// prostokąt (maxBounds), więc liczy się tylko część prostokąta mieszcząca się w widoku.
export function minZoomForCoverage(box: Size, view: Size, coverage = 0.5) {
  const covered = (z: number) => {
    const scale = 2 ** z;
    return (
      Math.min(1, (box.x * scale) / view.x) *
      Math.min(1, (box.y * scale) / view.y)
    );
  };
  let lo = 0;
  let hi = 30;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (covered(mid) >= coverage) hi = mid;
    else lo = mid;
  }
  return hi;
}
