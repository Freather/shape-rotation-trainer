// 화면에 있는 문제 그림을 한 장의 PNG로 모은다 (Claude에게 보여 주거나 복사할 때)
const CELL = 230;
const GAP = 14;
const HEAD = 26;

async function toImage(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const c = svg.cloneNode(true) as SVGSVGElement;
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const box = svg.viewBox.baseVal;
  const ratio = box && box.width ? box.height / box.width : 1;
  const w = ratio > 1 ? CELL / ratio : CELL;
  c.setAttribute('width', `${w * 2}`);
  c.setAttribute('height', `${w * ratio * 2}`);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(c))}`;
  await img.decode();
  return img;
}

/** 문제 화면의 그림(제시된 그림 줄, 보기 줄)을 흰 바탕에 그린다. 그림이 없으면 null */
export async function captureQuestion(): Promise<HTMLCanvasElement | null> {
  const root = document.querySelector('.question');
  if (!root) return null;
  const marks = '①②③④⑤';
  const rows: { label: string; svg: SVGSVGElement }[][] = [
    [...root.querySelectorAll<SVGSVGElement>('.stem .fig > svg')].map((svg, i) => ({ label: `문제 그림 ${i + 1}`, svg })),
    [...root.querySelectorAll('.option')].flatMap((o, i) => {
      const svg = o.querySelector<SVGSVGElement>('.fig > svg');
      return svg ? [{ label: `보기 ${marks[i]}`, svg }] : [];
    }),
  ].filter((r) => r.length);
  if (!rows.length) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(...rows.map((r) => r.length)) * (CELL + GAP) + GAP;
  canvas.height = rows.length * (CELL + HEAD + GAP) + GAP;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#111';
  g.font = '600 16px sans-serif';
  for (const [r, row] of rows.entries())
    for (const [i, { label, svg }] of row.entries()) {
      const img = await toImage(svg);
      const k = Math.min(CELL / img.width, CELL / img.height);
      const [x, y] = [GAP + i * (CELL + GAP), GAP + r * (CELL + HEAD + GAP)];
      g.fillText(label, x, y + 16);
      g.drawImage(img, x + (CELL - img.width * k) / 2, y + HEAD + (CELL - img.height * k) / 2, img.width * k, img.height * k);
    }
  return canvas;
}
