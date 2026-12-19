import { buildingScale, copper, performanceOf, teal, type Lab } from "./campus";
import { dark, footprint, glass, Paint, rim, roof, steel } from "../utils/paint";

function aerial(p: Paint, x: number, y: number, height: number) {
  p.rect(x - 2, y - 5, 4, 7, dark);
  p.rect(x - 0.6, y - height, 1.2, height, rim);
  p.rect(x - 2, y - height * 0.65, 4, 1, rim);
  p.beacon(x, y - height, copper, 1.25);
}

function steps(p: Paint, width: number, y: number, count: number) {
  for (let i = 0; i < count; i++) {
    const w = width + i * 1.25;
    p.rect(-w, y + i * 3, 2 * w, 3, dark);
    p.rect(-w, y + i * 3, 2 * w, 1.5, "#49606A");
    p.rect(-w, y + i * 3, 2, 1.5, "#AEFFF1");
    p.rect(w - 2, y + i * 3, 2, 1.5, "#AEFFF1");
  }
}

function vent(p: Paint, x: number, y: number, width: number) {
  p.rect(x, y, width, 9, dark);
  p.rect(x, y, width, 1, rim);
  for (let i = 2; i < width; i += 3) p.rect(x + i, y + 2, 1, 5, roof);
}

function drum(p: Paint, w: number, base: number, height: number, color: string) {
  const d = w * 0.48;
  const cap = base - height;
  const side = p.ctx.createLinearGradient(-w, 0, w, 0);
  side.addColorStop(0, dark);
  side.addColorStop(0.26, "#2E4350");
  side.addColorStop(0.7, "#11212B");
  side.addColorStop(1, dark);
  p.oval(0, base, w, d, side, color);
  p.rect(-w, cap, w * 2, height, side);
  for (let j = -w + 2; j < w; j += 4) {
    const y = cap + Math.sqrt(w * w - j * j) * 0.48;
    p.rect(j, y, 1.5, height - 1, p.random() < 0.25 ? color + "88" : dark);
  }
  p.oval(0, cap, w, d, roof, rim);
  p.oval(0, cap, w * 0.81, d * 0.81, dark, color, 1.4);
  p.oval(0, cap, w * 0.63, d * 0.63, steel, "#4E6F79");
}

export function drawHub(p: Paint, logo: HTMLImageElement | null) {
  p.glow(0, 10, 230, "#00C9A74A", 0.54);
  p.polygon(footprint(165, 68, 5), "#040A0F9E", "#10232A");
  p.block(155, 65, 0, 8, steel, dark, "#54747A");
  p.block(147, 61, -8, 4, roof, glass, teal);
  p.block(136, 56, -12, 4, steel, dark, rim);
  p.line([[-124, -2], [-55, 34], [55, 34], [124, -2]], "#86ADAE", 1);

  // The terraced outer wings frame the recessed central entrance.
  for (const side of [-1, 1]) {
    p.at(side * 92, -17, () => {
      for (let i = 0; i < 3; i++) {
        const y = -i * 16;
        p.block(44 - i * 3, 24, y, 12, steel, glass, teal, 0.26, teal);
        p.block(46 - i * 3, 26, y - 12, 4, roof, dark, rim, 0.26);
      }
      vent(p, -13, -53, 26);
      aerial(p, side * 12, -58, 25);
    });
  }
  p.block(105, 45, -17, 17, roof, glass, rim, 0.55, teal);
  p.block(108, 47, -34, 5, roof, dark, "#7FA19F", 0.55);
  p.block(97, 41, -39, 7, steel, glass, teal, 0.55);
  p.block(90, 37, -46, 79, roof, p.gradient(-124, -18, steel, dark), rim, 0.55);
  // Sloping ranks of sunshades and vertical fins on the two oblique faces.
  for (const side of [-1, 1]) {
    for (let level = 0; level < 8; level++) {
      const y = -121 + level * 9.5;
      p.line([[side * 89, y], [side * 50, y + 36]], "#006660", 4);
      p.line([[side * 89, y], [side * 50, y + 36]], teal, 1);
    }
    for (let i = 0; i < 6; i++) {
      const x = 50 + 7.5 * i, y = -88 - i * 6.85;
      p.rect(side * x - 2.5, y, 5, 79, "#101D25");
      p.rect(side * x - 2.5, y, 1.3, 79, "#628594");
    }
    p.rect(side * 46 - 1, -90, 2, 80, teal);
    p.glow(side * 46, -47, 12, "#00C9A740", 4.1);
  }
  p.rect(-41, -88, 82, 77, "#425A64");
  p.rect(-40, -88, 80, 76, p.gradient(-88, -10, "#0B171E", "#122B32"));
  p.glow(0, -48, 42, "#00C9A726");
  if (logo) {
    const w = 52;
    const h = (w * logo.naturalHeight) / logo.naturalWidth;
    p.ctx.drawImage(logo, -w / 2, -50 - h / 2, w, h);
  }
  p.block(95, 39, -125, 6, steel, dark, "#67E9D5", 0.55);
  p.block(88, 35, -131, 3, roof, glass, rim, 0.55);
  p.polygon(footprint(79, 30, -134, 0.55), p.gradient(-164, -104, "#13222D", roof), "#101B22");
  for (const side of [-1, 1]) {
    p.line([[side * 72, -131], [side * 40, -109], [side * 9, -109]], "#668897");
    p.line([[side * 73, -127], [side * 40, -105], [side * 9, -105]], "#122631");
    p.line([[side * 68, -105], [side * 52, -93], [side * 27, -93]], "#A9FDF0", 1.6);
    p.glow(side * 58, -90, 46, "#00C9A742", 0.62);
    p.glow(side * 95, -15, 47, "#00C9A72B");
    vent(p, side * 51 - 9, -137, 18);
    vent(p, side * 40 - 8, -150, 16);
    aerial(p, side * 46, -154, side === 1 ? 17 : 33);
  }
  drum(p, 32, -135, 6, teal);
  p.oval(0, -141, 12, 6, "#0D413F", "#57F4DC", 1.4);
  p.glow(0, -141, 32, "#00C9A73D");
  p.rect(-23, 2, 46, 25, "#081113");
  for (let x = -20; x < 20; x += 7) p.rect(x, 7, 5, 18, "#58CDBE");
  p.rect(-30, 2, 60, 5, dark);
  p.rect(-30, 2, 60, 1.6, "#8BF2E4");
  steps(p, 26, 26, 14);
  p.glow(0, 25, 60, "#00C9A745", 0.45);
  for (const x of [-56, -43, 43, 56]) {
    p.rect(x - 2, 45, 4, 10, dark);
    p.rect(x - 2, 45, 4, 2, "#C9FFF5");
    p.glow(x, 45, 15, "#00C9A777");
  }
}

function dome(p: Paint, y: number, w: number, color: string) {
  const cap = p.ctx.createRadialGradient(-w / 3, y - w * 0.6, 0, 0, y, w);
  cap.addColorStop(0, "#5D7983");
  cap.addColorStop(1, dark);
  p.oval(0, y, w, w * 0.46, cap, color, 1.5);
  p.ctx.beginPath();
  p.ctx.arc(0, y, w, Math.PI, 2 * Math.PI);
  p.ctx.fillStyle = cap;
  p.ctx.fill();
  p.ctx.strokeStyle = rim;
  p.ctx.stroke();
  for (let j = 1; j <= 3; j++) {
    p.ctx.beginPath();
    p.ctx.ellipse(0, y, w * j / 4, w, 0, Math.PI, 2 * Math.PI);
    p.ctx.ellipse(0, y, w * j / 4, w * 0.4, 0, 0, Math.PI);
    p.ctx.strokeStyle = "#83A9B275";
    p.ctx.stroke();
  }
  p.line([[0, y - w], [0, y + w * 0.4]], color);
}

function storey(p: Paint, y: number, w: number, d: number, color: string, cut = 0.45) {
  p.block(w, d, y, 10, steel, glass, color, cut, color);
  p.block(w + 2, d + 1, y - 10, 4, roof, dark, rim, cut);
}

function labStructure(p: Paint, form: Lab["form"], color: string) {
  switch (form) {
    case "training":
      for (const side of [-1, 1]) {
        p.at(side * 34, -3, () => {
          for (let j = 0; j < 4; j++) storey(p, -j * 14, 30, 22, color, 0.28);
          p.block(20, 13, -56, 7, steel, glass, color, 0.25);
          vent(p, -8, -69, 16);
        });
      }
      p.block(38, 10, -28, 9, roof, glass, color, 0.8, color);
      aerial(p, -34, -67, 23);
      break;
    case "compute":
      // Chilled server halls: parallel blade racks and roof-mounted cooling units.
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 39;
        const height = 63 - i * 6;
        p.at(x, 0, () => {
          p.block(25, 25, 0, height, roof, glass, rim, 0.42);
          for (let j = -9; j <= 9; j += 4) {
            p.rect(j, -height + 28, 2, height - 6, color + "A0");
            p.rect(j + 1, -height + 28, 1, height - 6, dark);
          }
          for (let k = 1; k < height / 8; k++) {
            p.line([[12, 23 - 8 * k], [24, 1 - 8 * k]], "#506875", 2);
          }
          p.block(26, 26, -height, 4, steel, dark, color);
          for (let j = -1; j <= 1; j++) {
            p.oval(0, -height - 4 + j * 11, 9, 4.5, dark, rim);
            p.oval(0, -height - 4 + j * 11, 3, 1.5, roof);
          }
        });
      }
      aerial(p, -41, -75, 16);
      break;
    case "dome":
    case "observatory":
      for (let i = 0; i < 3; i++) drum(p, 52 - i * 5, -14 * i, 12, color);
      if (form === "dome") dome(p, -43, 34, color);
      else {
        drum(p, 30, -42, 9, color);
        aerial(p, 0, -51, 40);
        for (const y of [-64, -74]) p.oval(0, y, 14, 6, "#19303C", rim);
      }
      break;
    case "storage":
      for (const [x, y, h] of [[0, -13, 53], [-38, 7, 38], [38, 7, 38], [0, 20, 30]]) {
        p.at(x, y, () => {
          drum(p, 22, 0, h / 2, color);
          drum(p, 22, -h / 2, h / 2, color);
        });
      }
      break;
    case "tower":
    case "terraces":
    case "archive": {
      const floors = form === "tower" ? 5 : form === "archive" ? 3 : 4;
      const cut = form === "terraces" ? 0.18 : form === "tower" ? 0.62 : 0.32;
      for (let i = 0; i < floors; i++) {
        const w = 61 - i * (form === "tower" ? 3 : 7);
        storey(p, -i * 14, w, 28 - i * 2, color, cut);
      }
      const top = -floors * 14;
      if (form === "terraces") {
        p.at(0, top, () => drum(p, 20, 0, 12, color));
      } else {
        p.block(27, 11, top, 9, steel, dark, color);
        vent(p, -14, top - 14, 28);
      }
      aerial(p, -23, top - 6, 25);
      aerial(p, -16, top - 8, 15);
      break;
    }
  }
}

export function drawLab(p: Paint, lab: Lab) {
  const { color } = performanceOf(lab.score);
  const scale = buildingScale(lab.score);
  p.glow(0, 0, 140, color + "36", 0.6);
  p.at(0, 0, () => {
    p.polygon(footprint(99, 48, 4), "#040A0F96");
    p.block(93, 44, 2, 8, steel, dark, "#58747D");
    p.block(87, 40, -6, 3, roof, glass, color + "A0");
    p.block(75, 34, -9, 5, steel, dark, rim);
    p.at(0, -14, () => storey(p, 0, 67, 30, color));
    p.at(0, -28, () => {
      p.ctx.scale(1, 0.66 + lab.score * 0.004);
      labStructure(p, lab.form, color);
    });
    const edge = color + Math.round(60 + lab.score * 1.9).toString(16);
    p.line([[-79, -7], [-35, 26], [35, 26], [79, -7]], edge, 1.6);
    steps(p, 12, 16, 10);
    for (const side of [-1, 1]) {
      p.beacon(side * 34, 26, color);
      p.glow(side * 43, -7, 48, color + "32");
      p.glow(side * 34, 32, 42, color + "42", 0.37);
    }
  }, scale);
}
