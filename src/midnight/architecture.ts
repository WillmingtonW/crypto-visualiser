import { footprint, Paint } from "../utils/paint";
import type { Plot } from "./district";

export const teal = "#00C9A7";
export const green = "#76B900";
const black = "#070D11";

function steps(p: Paint, y: number, w: number, count: number) {
  for (let i = 0; i < count; i++) {
    const half = w + i;
    p.rect(-half, y + i * 2.5, half * 2, 2.5, black);
    p.rect(-half, y + i * 2.5, half * 2, 1, "#65797B");
  }
}

// A dark stone medallion set into the crescent of the civic colonnade.
// Its face is parallel to the screen so the supplied mark isn't distorted.
export function plaza(p: Paint, lit: boolean) {
  const stone = lit ? "#23977E" : "#28383F";
  const rim = lit ? "#BDFFDD" : "#506669";
  for (let i = 0; i < 3; i++) {
    const w = 79 - 5 * i;
    p.oval(0, 2 - i * 4, w, w * 0.48, black);
    p.oval(0, -i * 4, w, w * 0.48, stone, i === 1 ? teal : rim, 1.3);
  }
  p.oval(0, -8, 62, 29, "#101E23", rim);
  p.oval(0, -8, 52, 24, stone, teal + "80");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * (32 + i * 5.4), y = -20 + i * 4;
      const h = 23 - i * 2;
      p.rect(x - 2, y - h, 5, h, black);
      p.rect(x - 2, y - h, 1.75, h, rim);
      p.rect(x - 3, y - h, 7, 2, teal + "95");
    }
    p.line([[side * 30, -45], [side * 61, -12]], black, 5);
    p.line([[side * 30, -47], [side * 61, -14]], rim, 1.5);
    for (let j = 0; j < 5; j++) {
      const a = (j + 1) * 0.23;
      p.beacon(side * 65 * Math.cos(a), -7 + 31 * Math.sin(a), lit ? "#ADFFED" : "#447E79", 1.45);
    }
  }
  p.block(43, 14, -4, 9, stone, black, rim, 0.48);
  p.block(36, 12, -13, 4, stone, black, teal, 0.48);
  steps(p, -1, 10, 15);
  p.oval(0, -35, 32, 32, black, rim, 2);
  p.oval(0, -35, 28, 28, p.gradient(-64, -6, lit ? "#08372F" : "#17292E", black), lit ? "#4AFFB2" : "#3E585C");
  if (lit) p.glow(0, 18, 58, "#66FFAC99", 0.4);
}

export function tower(p: Paint, { w, h, building }: Plot, lit: boolean) {
  const { seed, neonEdge } = building;
  const roof = lit ? "#46CDAC" : "#324650";
  const rim = lit ? "#BDFFE4" : "#627E86";
  const face = lit ? "#116256" : "#14202A";
  const trim = seed % 7 === 0 ? green : teal;
  const edge = lit ? "#59FFAC" : neonEdge ? trim + "CB" : "#547176";
  const panes = lit ? "#C0FFDC" : "#60A4A3";
  const variant = seed % 6;
  const base = -10;
  const height = h + base;
  // The paint stream resets per cached sprite. Offset the first window
  // per block but keep the same panes occupied across lighting variants.
  for (let i = 0; i < seed % 97; i++) p.random();

  // Recessed lobby with a projecting canopy and lit transom.
  p.block(w + 7, 25, 1, 5, roof, black, rim, 0.2);
  p.block(w, 21, -4, 8, face, black, edge, 0.31, panes);
  p.rect(-8, 10, 16, 9, black);
  for (let j = -6; j <= 6; j += 4) p.rect(j - 1, 10, 2.6, 8, panes);
  p.rect(-11, 10, 22, 2, edge);
  steps(p, 18, 8, 4);
  p.glow(0, 21, 30, lit ? "#65FFAECD" : "#48B5A04D", 0.44);

  function storey(y: number, width: number, depth: number, size: number, cut: number) {
    p.block(width, depth, y, size, roof, face, "#080E14", cut, panes);
    p.block(width + 1, depth + 1, y - size + 2, 2.5, roof, black, rim, cut);
  }

  if (variant === 4 && height < 40) {
    // Glass winter gardens along the low southern edge.
    const y = -h + 13;
    storey(base, w * 0.9, 17, base - y, 0.46);
    const glass = p.ctx.createRadialGradient(-8, y - 14, 0, 0, y, 26);
    glass.addColorStop(0, lit ? "#80D9BD" : "#386961");
    glass.addColorStop(1, "#0B1B22");
    p.oval(0, y, 24, 11, glass, edge, 1.5);
    p.ctx.beginPath();
    p.ctx.ellipse(0, y, 24, 19, 0, Math.PI, Math.PI * 2);
    p.ctx.fillStyle = glass;
    p.ctx.fill();
    for (const r of [9, 17, 24]) {
      p.ctx.beginPath();
      p.ctx.ellipse(0, y, r, 19, 0, Math.PI, Math.PI * 2);
      p.ctx.ellipse(0, y, r, 11, 0, 0, Math.PI);
      p.ctx.strokeStyle = rim;
      p.ctx.lineWidth = 1;
      p.ctx.stroke();
    }
  } else if (variant === 2) {
    // Fluted roundhouse with concentric skylights.
    const r = w * 0.83;
    const wall = p.ctx.createLinearGradient(-r, 0, r, 0);
    wall.addColorStop(0, face);
    wall.addColorStop(0.3, roof);
    wall.addColorStop(1, black);
    p.oval(0, base, r, 17, wall);
    p.rect(-r, -h, r * 2, height, wall);
    for (let x = -r + 2; x < r; x += 4) {
      const y = 17 * Math.sqrt(1 - (x / r) ** 2);
      p.rect(x, y - h, 2, height, p.random() < 0.2 ? panes : black);
    }
    for (let y = -h; y < base - 5; y += 14) {
      p.ctx.beginPath();
      p.ctx.ellipse(0, y, r, 17, 0, 0, Math.PI);
      p.ctx.strokeStyle = black;
      p.ctx.lineWidth = 3;
      p.ctx.stroke();
    }
    p.oval(0, -h, r, 17, roof, edge, 1.5);
    p.oval(0, -h, r - 6, 13, black, rim);
    p.oval(0, -h, r - 12, 10, face, edge);
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8;
      p.line([[(r - 11) * Math.cos(a), -h + 10 * Math.sin(a)],
        [(r - 7) * Math.cos(a), -h + 13 * Math.sin(a)]], rim, 1.2);
    }
    p.oval(0, -h - 2, r * 0.38, 6, roof, black, 2);
  } else if (variant === 4) {
    // Split residential slabs and a glazed skywalk.
    for (const side of [-1, 1]) {
      const span = height * (side < 0 ? 1 : 0.74);
      p.at(side * 0.51 * w, 0, () => {
        const n = Math.max(1, Math.round(span / 12));
        for (let i = 0; i < n; i++) storey(base - i * span / n, 0.4 * w, 12, span / n, 0.34);
        p.block(9, 5, base - span, 4, roof, black, edge);
      });
    }
    p.block(w * 0.38, 6, base - height * 0.28, 9, roof, black, edge, 0.7, panes);
    p.line([[-12, base - height * 0.28 - 2], [12, base - height * 0.28 - 2]], trim, 1.5);
  } else if (variant === 1 || variant === 3) {
    // Vertical glass fins, offset penthouse and a thin illuminated cornice.
    const cut = variant === 1 ? 0.17 : 0.54;
    const r = w * (variant === 1 ? 0.92 : 0.72);
    const rise = variant === 1 ? 6 : height * 0.22;
    const top = -h + rise;
    p.block(r, 17, base, height - rise, roof, p.gradient(top, base, roof, black), rim, cut);
    for (let x = -r + 2; x < r; x += 4.5) {
      const y = Math.min(1, (r - Math.abs(x)) / (r * (1 - cut))) * 17;
      p.rect(x, top + y, 2.7, height - rise, black);
      for (let j = 3; j < height - rise - 4; j += 7) {
        if (p.random() < 0.32) p.rect(x, top + y + j, 2.7, 4, panes);
      }
    }
    for (const side of [-1, 1]) {
      p.rect(side * r * cut, top + 17, 1.5, height - rise, edge);
    }
    p.polygon(footprint(r + 1, 17, top, cut), roof, edge, 1.3);
    p.block(r * 0.65, 11, top, rise, roof, face, rim, cut, panes);
    p.block(r * 0.48, 7, -h, 3, black, face, edge, cut);
  } else {
    // Horizontal ribbon glazing; the stepped variant has deep garden setbacks.
    const floors = Math.max(2, Math.round(height / 13));
    for (let i = 0; i < floors; i++) {
      const t = i / floors;
      const r = w * (0.89 - t * (variant === 5 ? 0.43 : 0.08));
      storey(base - t * height, r, 18 - t * 6, height / floors, variant === 5 ? 0.28 : 0.46);
      if (i % 3 === 0) p.line([[-r, base - t * height], [-r * (variant === 5 ? 0.28 : 0.46), base - t * height + 18 - t * 6]], edge, 1.6);
    }
    p.block(17, 8, -h, 4, roof, black, rim);
    for (let x = -7; x <= 7; x += 3) p.rect(x, -h - 7, 1.5, 6, black);
  }
  if (neonEdge && h > 48) {
    const x = variant === 4 ? -w * 0.51 : -12;
    p.rect(x - 2, -h - 9, 5, 8, black);
    p.rect(x, -h - 22, 1.2, 19, rim);
    p.rect(x - 2, -h - 12, 5, 1.5, rim);
    p.beacon(x + 0.5, -h - 22, trim, 1.65);
  }
}
