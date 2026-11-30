import * as THREE from 'three';
import type { BookSpread } from '../data/oceaniaLesson';

const imageCache = new Map<string, HTMLImageElement>();

export function preloadImage(url: string): Promise<HTMLImageElement> {
  if (imageCache.has(url)) {
    const cached = imageCache.get(url)!;
    if (cached.complete && cached.naturalWidth > 0) {
      return Promise.resolve(cached);
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function wrapRtlText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawParchmentBase(ctx: CanvasRenderingContext2D, w: number, h: number, isRightPage: boolean) {
  // Warm cream archival paper gradient
  const grad = ctx.createLinearGradient(isRightPage ? 0 : w, 0, isRightPage ? w : 0, 0);
  if (isRightPage) {
    // Spine is on the left edge of right page
    grad.addColorStop(0, '#cfc2a6');
    grad.addColorStop(0.05, '#efe5d0');
    grad.addColorStop(0.18, '#f8f2e4');
    grad.addColorStop(1, '#f3ebd8');
  } else {
    // Spine is on the right edge of left page
    grad.addColorStop(0, '#f3ebd8');
    grad.addColorStop(0.82, '#f8f2e4');
    grad.addColorStop(0.95, '#efe5d0');
    grad.addColorStop(1, '#cfc2a6');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle paper fiber speckles
  ctx.fillStyle = 'rgba(120, 95, 60, 0.035)';
  for (let i = 0; i < 650; i++) {
    const rx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const ry = (Math.sin(i * 78.233) * 24634.6345) % 1;
    const px = Math.abs(rx) * w;
    const py = Math.abs(ry) * h;
    ctx.fillRect(px, py, 2, 2);
  }

  // Ornamental double border
  ctx.strokeStyle = 'rgba(162, 125, 58, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.strokeStyle = 'rgba(162, 125, 58, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(46, 46, w - 92, h - 92);

  // Subtle compass watermark
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = 'rgba(162, 125, 58, 0.06)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 170, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 145, 0, Math.PI * 2);
  ctx.stroke();
  for (let a = 0; a < 8; a++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -180);
    ctx.lineTo(0, 180);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMiniOceaniaMap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  mapType: BookSpread['mapType']
) {
  ctx.save();

  // Map ocean background
  const oceanGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  oceanGrad.addColorStop(0, '#0a2d4d');
  oceanGrad.addColorStop(1, '#071d33');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(x, y, w, h);

  // Inner plot area leaving margin for longitude & latitude coordinates
  const padL = 56;
  const padR = 54;
  const padT = 30;
  const padB = 30;
  const px = x + padL;
  const py = y + padT;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  ctx.strokeStyle = '#c9a35b';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(201, 163, 91, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px, py, pw, ph);

  // Longitude meridians (113°E to 179°E)
  const longitudes = [
    { label: '113°E', frac: 0.08 },
    { label: '135°E', frac: 0.36 },
    { label: '155°E', frac: 0.64 },
    { label: '179°E', frac: 0.94 },
  ];
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  longitudes.forEach((lon) => {
    const gx = px + pw * lon.frac;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, py);
    ctx.lineTo(gx, py + ph);
    ctx.stroke();

    ctx.fillStyle = '#bae6fd';
    ctx.fillText(lon.label, gx, y + 20);
    ctx.fillText(lon.label, gx, y + h - 10);
  });

  // Latitude parallels (28°N, 0° Equator, 23.5°S Tropic, 54°S)
  const latitudes = [
    { label: '28°N', frac: 0.06, dashed: false, color: 'rgba(125, 211, 252, 0.25)' },
    { label: '0° استواء', frac: 0.34, dashed: true, color: 'rgba(251, 191, 36, 0.65)' },
    { label: '23.5°S', frac: 0.62, dashed: true, color: 'rgba(248, 113, 113, 0.45)' },
    { label: '54°S', frac: 0.94, dashed: false, color: 'rgba(125, 211, 252, 0.25)' },
  ];
  latitudes.forEach((lat) => {
    const gy = py + ph * lat.frac;
    ctx.save();
    if (lat.dashed) ctx.setLineDash([7, 5]);
    ctx.strokeStyle = lat.color;
    ctx.lineWidth = lat.dashed ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(px, gy);
    ctx.lineTo(px + pw, gy);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = lat.dashed ? '#fde68a' : '#bae6fd';
    ctx.font = 'bold 11px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lat.label, x + padL / 2, gy + 4);
    ctx.fillText(lat.label, x + w - padR / 2, gy + 4);
  });

  // Australia continent silhouette positioned accurately inside 113°E - 154°E & 10°S - 44°S
  ctx.save();
  const drawAusPath = () => {
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.11, py + ph * 0.56);
    ctx.lineTo(px + pw * 0.20, py + ph * 0.44);
    ctx.lineTo(px + pw * 0.31, py + ph * 0.41);
    ctx.lineTo(px + pw * 0.36, py + ph * 0.48);
    ctx.lineTo(px + pw * 0.43, py + ph * 0.40);
    ctx.lineTo(px + pw * 0.52, py + ph * 0.55);
    ctx.lineTo(px + pw * 0.54, py + ph * 0.74);
    ctx.lineTo(px + pw * 0.44, py + ph * 0.82);
    ctx.lineTo(px + pw * 0.34, py + ph * 0.76);
    ctx.lineTo(px + pw * 0.20, py + ph * 0.78);
    ctx.lineTo(px + pw * 0.10, py + ph * 0.70);
    ctx.closePath();
  };

  drawAusPath();
  ctx.fillStyle = mapType === 'climate' ? '#eab308' : '#74b868';
  ctx.fill();
  ctx.strokeStyle = '#0f291e';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Tasmania
  ctx.beginPath();
  ctx.arc(px + pw * 0.48, py + ph * 0.87, 10, 0, Math.PI * 2);
  ctx.fillStyle = mapType === 'climate' ? '#38bdf8' : '#74b868';
  ctx.fill();
  ctx.stroke();

  // Papua New Guinea (near 141°E-150°E, 5°S)
  ctx.fillStyle = mapType === 'climate' ? '#10b981' : '#34d399';
  ctx.beginPath();
  ctx.moveTo(px + pw * 0.36, py + ph * 0.32);
  ctx.lineTo(px + pw * 0.52, py + ph * 0.35);
  ctx.lineTo(px + pw * 0.49, py + ph * 0.39);
  ctx.lineTo(px + pw * 0.35, py + ph * 0.37);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // New Zealand (166°E - 178°E, 35°S - 47°S)
  const nzColor = mapType === 'climate' ? '#38bdf8' : '#4ade80';
  ctx.fillStyle = nzColor;
  ctx.beginPath();
  ctx.ellipse(px + pw * 0.82, py + ph * 0.76, 10, 22, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(px + pw * 0.77, py + ph * 0.86, 9, 24, 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (mapType === 'landforms') {
    // Clip inside Australia to draw all landform regions cleanly
    ctx.save();
    drawAusPath();
    ctx.clip();

    // Western Plateau (الهضاب الغربية)
    ctx.fillStyle = '#c27832';
    ctx.fillRect(px + pw * 0.08, py + ph * 0.42, pw * 0.21, ph * 0.38);

    // Victoria Desert (صحراء فكتوريا)
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.25, py + ph * 0.65, pw * 0.11, ph * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Central Plains (السهول الوسطى)
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(px + pw * 0.30, py + ph * 0.44, pw * 0.15, ph * 0.36);

    // Australian Alps / Great Dividing Range (جبال الألب الأسترالية - الحاجز الكبير)
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.45, py + ph * 0.41);
    ctx.quadraticCurveTo(px + pw * 0.54, py + ph * 0.60, px + pw * 0.49, py + ph * 0.80);
    ctx.lineTo(px + pw * 0.44, py + ph * 0.79);
    ctx.quadraticCurveTo(px + pw * 0.48, py + ph * 0.60, px + pw * 0.42, py + ph * 0.43);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Hydrographic Network: Darling & Murray Rivers (نهرا دارلينج وموراي)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.47, py + ph * 0.56);
    ctx.quadraticCurveTo(px + pw * 0.40, py + ph * 0.66, px + pw * 0.38, py + ph * 0.77);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.47, py + ph * 0.73);
    ctx.quadraticCurveTo(px + pw * 0.42, py + ph * 0.75, px + pw * 0.38, py + ph * 0.77);
    ctx.stroke();

    // Landform Labels in Arabic
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px Cairo, sans-serif';
    ctx.fillStyle = '#fef3c7';
    ctx.fillText('الهضاب الغربية', px + pw * 0.19, py + ph * 0.56);
    ctx.fillText('صحراء فكتوريا', px + pw * 0.25, py + ph * 0.69);
    ctx.fillStyle = '#ecfccb';
    ctx.fillText('السهول الوسطى', px + pw * 0.37, py + ph * 0.57);
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('دارلينج وموراي', px + pw * 0.35, py + ph * 0.71);
    ctx.fillStyle = '#fde68a';
    ctx.fillText('الألب الأسترالية', px + pw * 0.58, py + ph * 0.63);
    ctx.fillText('(الحاجز الكبير)', px + pw * 0.58, py + ph * 0.69);
    ctx.fillStyle = '#86efac';
    ctx.fillText('السهول الجنوبية', px + pw * 0.79, py + ph * 0.66);
    ctx.fillText('الشرقية (نيوزيلندا)', px + pw * 0.79, py + ph * 0.71);
  } else if (mapType === 'climate') {
    // Clip inside Australia for accurate climate bands
    ctx.save();
    drawAusPath();
    ctx.clip();

    // Desert climate (صحراوي: وسط وغرب أستراليا)
    ctx.fillStyle = '#d97706';
    ctx.fillRect(px + pw * 0.08, py + ph * 0.52, pw * 0.34, ph * 0.27);

    // Tropical climate (مداري: شمال أستراليا)
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(px + pw * 0.08, py + ph * 0.38, pw * 0.46, ph * 0.15);

    // Temperate Oceanic (محيطي معتدل: جنوب شرق أستراليا)
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(px + pw * 0.38, py + ph * 0.69, pw * 0.18, ph * 0.15);
    ctx.restore();

    // Equatorial zone band around 0° (مناخ استوائي)
    ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
    ctx.fillRect(px, py + ph * 0.25, pw, ph * 0.16);

    // Climate Labels + Legend
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px Cairo, sans-serif';
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText('إقليم استوائي (خط الاستواء)', px + pw * 0.55, py + ph * 0.29);
    ctx.fillStyle = '#bbf7d0';
    ctx.fillText('مناخ مداري', px + pw * 0.33, py + ph * 0.47);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText('مناخ صحراوي', px + pw * 0.26, py + ph * 0.64);
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('محيطي معتدل', px + pw * 0.72, py + ph * 0.80);
  }

  // Island archipelagos dots
  const islandDots = [
    [0.57, 0.38], [0.62, 0.42], [0.68, 0.47], [0.73, 0.45],
    [0.44, 0.19], [0.54, 0.18], [0.63, 0.22], [0.70, 0.25],
    [0.80, 0.36], [0.87, 0.44], [0.91, 0.52], [0.83, 0.55],
  ];
  ctx.fillStyle = '#fde68a';
  islandDots.forEach(([ix, iy]) => {
    ctx.beginPath();
    ctx.arc(px + pw * ix, py + ph * iy, 4.2, 0, Math.PI * 2);
    ctx.fill();
  });

  if (mapType === 'archipelagos') {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.58, py + ph * 0.21, 115, 32, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.58, py + ph * 0.41, 115, 42, 0.22, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.82, py + ph * 0.58, 72, 96, -0.15, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Core continent & ocean labels
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  if (mapType === 'oceania_overview' || mapType === 'archipelagos') {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 19px Cairo, sans-serif';
    ctx.fillText('أستراليا', px + pw * 0.31, py + ph * 0.61);
    if (mapType === 'oceania_overview') {
      ctx.font = 'bold 13px Cairo, sans-serif';
      ctx.fillText('7.7 م كم²', px + pw * 0.31, py + ph * 0.68);
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText('بابوا غينيا (462 ألف)', px + pw * 0.44, py + ph * 0.30);
      ctx.fillText('نيوزيلندا (268 ألف)', px + pw * 0.78, py + ph * 0.95);
    }
  }

  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 15px Cairo, sans-serif';
  ctx.fillText('المحيط الهادي', px + pw * 0.80, py + ph * 0.14);
  ctx.fillText('المحيط الهندي', px + pw * 0.12, py + ph * 0.88);

  if (mapType === 'archipelagos') {
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('ميكرونيزيا', px + pw * 0.58, py + ph * 0.12);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText('ميلانيزيا', px + pw * 0.60, py + ph * 0.51);
    ctx.fillStyle = '#fcd34d';
    ctx.fillText('بولينيزيا', px + pw * 0.86, py + ph * 0.38);
  }

  // Compact Legend box in bottom-left inside map
  if (mapType === 'landforms' || mapType === 'climate') {
    const legW = 148;
    const legH = mapType === 'landforms' ? 88 : 74;
    const lx = px + 8;
    const ly = py + ph - legH - 8;
    ctx.fillStyle = 'rgba(8, 16, 28, 0.85)';
    ctx.fillRect(lx, ly, legW, legH);
    ctx.strokeStyle = 'rgba(201, 163, 91, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(lx, ly, legW, legH);

    const legendItems =
      mapType === 'landforms'
        ? [
            { color: '#78350f', label: 'جبال الحاجز الكبير' },
            { color: '#c27832', label: 'الهضاب الغربية' },
            { color: '#65a30d', label: 'السهول الوسطى والجنوبية' },
            { color: '#f59e0b', label: 'صحراء فكتوريا' },
            { color: '#38bdf8', label: 'نهرا دارلينج وموراي' },
          ]
        : [
            { color: '#10b981', label: 'مناخ استوائي' },
            { color: '#22c55e', label: 'مناخ مداري' },
            { color: '#d97706', label: 'مناخ صحراوي' },
            { color: '#0284c7', label: 'محيطي معتدل' },
          ];

    ctx.textAlign = 'right';
    ctx.font = 'bold 11px Cairo, sans-serif';
    legendItems.forEach((item, idx) => {
      const iy = ly + 15 + idx * 16;
      ctx.fillStyle = item.color;
      ctx.fillRect(lx + legW - 18, iy - 8, 10, 10);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(item.label, lx + legW - 24, iy + 1);
    });
  }

  ctx.restore();
}

export function createCoverTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1360;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep royal ocean-navy leather cover
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0a2240');
  bg.addColorStop(0.5, '#0e3259');
  bg.addColorStop(1, '#07172c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Leather grain
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 1800; i++) {
    const px = Math.abs(Math.sin(i * 19.31) * 91234) % w;
    const py = Math.abs(Math.cos(i * 41.17) * 53219) % h;
    ctx.fillRect(px, py, 2, 2);
  }

  // Gold filigree border
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 48, w - 96, h - 96);
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(68, 68, w - 136, h - 136);

  // Corner gold medallions
  const corners = [
    [68, 68],
    [w - 68, 68],
    [68, h - 68],
    [w - 68, h - 68],
  ];
  ctx.fillStyle = '#d4af37';
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
  });

  // Oceania golden emblem in center
  ctx.save();
  ctx.translate(w / 2, h * 0.54);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 230, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 200, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized Australia + New Zealand + Islands silhouette in gold
  ctx.fillStyle = '#e5c158';
  ctx.beginPath();
  ctx.moveTo(-125, 10);
  ctx.lineTo(-75, -55);
  ctx.lineTo(-20, -65);
  ctx.lineTo(15, -35);
  ctx.lineTo(45, -72);
  ctx.lineTo(95, 5);
  ctx.lineTo(100, 90);
  ctx.lineTo(50, 125);
  ctx.lineTo(-5, 95);
  ctx.lineTo(-70, 102);
  ctx.lineTo(-128, 70);
  ctx.closePath();
  ctx.fill();

  // New Zealand
  ctx.beginPath();
  ctx.ellipse(148, 95, 12, 32, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(122, 142, 11, 28, 0.65, 0, Math.PI * 2);
  ctx.fill();

  // Pacific island arc
  const dots = [
    [-20, -135], [35, -142], [90, -125], [135, -95], [160, -45], [105, -60], [50, -102],
  ];
  dots.forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.arc(dx, dy, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // Arabic Title Typography
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  ctx.fillStyle = '#f5d97e';
  ctx.font = 'bold 88px Amiri, Cairo, serif';
  ctx.fillText('أطلس الجغرافيا', w / 2, 220);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 50px Cairo, sans-serif';
  ctx.fillText('قارة أوقيانوسيا', w / 2, 305);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 28px Cairo, sans-serif';
  ctx.fillText('الوضعية التعليمية الأولى · الخصائص الطبيعية والهولوغرام التفاعلي', w / 2, 370);

  // Bottom touch prompt plaque
  ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(w / 2 - 240, h - 220, 480, 74, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 30px Cairo, sans-serif';
  ctx.fillText('المس الغلاف لفتح الكتاب ثلاثي الأبعاد', w / 2, h - 173);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function drawHotspotPlates(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hotspots: BookSpread['hotspots'],
  compactMode: boolean
) {
  const labelPad = compactMode ? 52 : 70;
  for (const hotspot of hotspots) {
    const px = hotspot.rect.x * w;
    const py = hotspot.rect.y * h;
    const pw = hotspot.rect.w * w;
    const ph = hotspot.rect.h * h;

    // Emitter dark slate frame
    ctx.fillStyle = '#0b1628';
    ctx.beginPath();
    ctx.roundRect(px - 8, py - 8, pw + 16, ph + labelPad, 12);
    ctx.fill();

    // Glowing cyan/gold hologram frame border
    ctx.strokeStyle = hotspot.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(px - 8, py - 8, pw + 16, ph + labelPad, 12);
    ctx.stroke();

    // Draw real photo if loaded
    const img = imageCache.get(hotspot.imageUrl);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 7);
    ctx.clip();

    if (img && img.complete && img.naturalWidth > 0) {
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const boxAspect = pw / ph;
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (imgAspect > boxAspect) {
        sw = img.naturalHeight * boxAspect;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / boxAspect;
        sy = (img.naturalHeight - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, px, py, pw, ph);
    } else {
      const phGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
      phGrad.addColorStop(0, '#0f2942');
      phGrad.addColorStop(1, '#164e63');
      ctx.fillStyle = phGrad;
      ctx.fillRect(px, py, pw, ph);
    }
    ctx.restore();

    // Hologram corner target marks
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    const cLen = 14;
    ctx.beginPath();
    ctx.moveTo(px + 5, py + 5 + cLen);
    ctx.lineTo(px + 5, py + 5);
    ctx.lineTo(px + 5 + cLen, py + 5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(px + pw - 5 - cLen, py + 5);
    ctx.lineTo(px + pw - 5, py + 5);
    ctx.lineTo(px + pw - 5, py + 5 + cLen);
    ctx.stroke();

    // Label below photo inside plate
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = compactMode ? 'bold 17px Cairo, sans-serif' : 'bold 19px Cairo, sans-serif';
    ctx.fillText(hotspot.title, px + pw / 2, py + ph + (compactMode ? 20 : 25), pw - 10);

    ctx.fillStyle = hotspot.accentHex;
    ctx.font = compactMode ? 'bold 13px Cairo, sans-serif' : 'bold 15px Cairo, sans-serif';
    ctx.fillText('المس لإسقاط الهولوغرام ✦', px + pw / 2, py + ph + (compactMode ? 40 : 49));
    ctx.restore();
  }
}

export function drawRightPageCanvas(
  canvas: HTMLCanvasElement,
  spread: BookSpread
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  drawParchmentBase(ctx, w, h, true);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  const rightHotspots = spread.hotspots.filter((spot) => spot.pageSide === 'right');
  const hasRightPlates = rightHotspots.length > 0;

  // Header kicker
  ctx.fillStyle = '#0369a1';
  ctx.font = 'bold 23px Cairo, sans-serif';
  ctx.fillText(spread.chapterLabel, w - 84, 102);

  // Main title
  ctx.fillStyle = '#0f172a';
  ctx.font = hasRightPlates ? 'bold 38px Amiri, Cairo, serif' : 'bold 44px Amiri, Cairo, serif';
  const afterTitleY = wrapRtlText(ctx, spread.rightTitle, w - 84, 158, w - 168, 48);

  // Subtitle
  ctx.fillStyle = '#475569';
  ctx.font = '600 22px Cairo, sans-serif';
  let cursorY = wrapRtlText(ctx, spread.rightSubtitle, w - 84, afterTitleY + 4, w - 168, 32);

  // Divider line
  ctx.strokeStyle = 'rgba(162, 125, 58, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, cursorY + 6);
  ctx.lineTo(w - 84, cursorY + 6);
  ctx.stroke();
  cursorY += 38;

  // Sections
  for (const section of spread.rightSections) {
    ctx.fillStyle = 'rgba(14, 116, 144, 0.10)';
    ctx.fillRect(84, cursorY - 26, w - 168, 40);
    ctx.fillStyle = '#0e7490';
    ctx.font = hasRightPlates ? 'bold 25px Cairo, sans-serif' : 'bold 29px Cairo, sans-serif';
    ctx.fillText(section.heading, w - 100, cursorY + 2);
    cursorY += 44;

    ctx.fillStyle = '#1e293b';
    ctx.font = hasRightPlates ? '600 22px Cairo, sans-serif' : '600 25px Cairo, sans-serif';
    for (const item of section.items) {
      cursorY = wrapRtlText(ctx, item, w - 94, cursorY, w - 188, hasRightPlates ? 33 : 38);
      cursorY += hasRightPlates ? 6 : 10;
    }
    cursorY += hasRightPlates ? 10 : 18;
  }

  // Optional right-page interactive hologram plates
  if (hasRightPlates) {
    drawHotspotPlates(ctx, w, h, rightHotspots, false);
  }

  // Page footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#78716c';
  ctx.font = '600 21px Cairo, sans-serif';
  ctx.fillText(`صفحة ${spread.id * 2 - 1} · أطلس أوقيانوسيا`, w / 2, h - 56);
}

export function createRightPageTexture(
  spread: BookSpread,
  anisotropy: number
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  drawRightPageCanvas(canvas, spread);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return { texture: tex, canvas };
}

export function drawLeftPageCanvas(
  canvas: HTMLCanvasElement,
  spread: BookSpread
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  drawParchmentBase(ctx, w, h, false);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  const leftHotspots = spread.hotspots.filter((spot) => spot.pageSide === 'left');
  const isFourGrid = leftHotspots.length > 2;

  // Title
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 36px Amiri, Cairo, serif';
  ctx.fillText(spread.leftTitle, w - 84, 102);

  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 21px Cairo, sans-serif';
  ctx.fillText(spread.leftSubtitle, w - 84, 140);

  // Map at top portion (slightly tighter when 4 photo plates sit below)
  drawMiniOceaniaMap(ctx, 84, 162, w - 168, isFourGrid ? 368 : 440, spread.mapType);

  // Interactive Hologram Photo Plates
  drawHotspotPlates(ctx, w, h, leftHotspots, isFourGrid);

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#78716c';
  ctx.font = '600 21px Cairo, sans-serif';
  ctx.fillText(`صفحة ${spread.id * 2} · المس أي صورة لإسقاط الهولوغرام`, w / 2, h - 56);
}

export function createLeftPageTexture(
  spread: BookSpread,
  anisotropy: number
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  drawLeftPageCanvas(canvas, spread);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return { texture: tex, canvas };
}

export function createWoodDeskTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1410';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.045) * 14 + Math.cos(y * 0.11) * 6;
    const tone = 22 + Math.floor((Math.sin(y * 0.09 + wave * 0.05) + 1) * 9);
    ctx.fillStyle = `rgb(${tone + 12}, ${tone + 4}, ${tone})`;
    ctx.fillRect(0, y, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = anisotropy;
  return tex;
}

export function createCompassDialTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, 240);
  bg.addColorStop(0, '#fdf8ec');
  bg.addColorStop(1, '#dfd1b1');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 250, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#4a3519';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    const r1 = i % 3 === 0 ? 196 : 210;
    ctx.strokeStyle = '#4a3519';
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.lineTo(cx + Math.cos(ang) * 222, cy + Math.sin(ang) * 222);
    ctx.stroke();
  }

  // Compass rose star
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = i === 0 ? '#b91c1c' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, -140);
    ctx.lineTo(22, -22);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(0, -140);
    ctx.lineTo(-22, -22);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 34px Cairo, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ش', cx, cy - 165);
  ctx.fillText('ج', cx, cy + 168);
  ctx.fillText('ق', cx + 168, cy);
  ctx.fillText('غ', cx - 168, cy);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createGlobeTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const ocean = ctx.createLinearGradient(0, 0, 0, h);
  ocean.addColorStop(0, '#1e4e79');
  ocean.addColorStop(0.5, '#0c4a6e');
  ocean.addColorStop(1, '#1e4e79');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, w, h);

  // Lat/lon grid (30 deg steps)
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += w / 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += h / 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Equator (0°) & Prime Meridian (0°)
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  // Continents approximation
  ctx.fillStyle = '#84a96c';
  // Americas
  ctx.beginPath();
  ctx.ellipse(240, 175, 65, 85, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(310, 330, 48, 82, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Eurasia + Africa
  ctx.beginPath();
  ctx.ellipse(620, 155, 130, 75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(545, 290, 62, 78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Highlighted Oceania Astronomical Frame: 113°E..179°E, 28°N..54°S
  // In equirectangular 0..360 centered at 0° Greenwich = w/2:
  const x113E = w * (0.5 + 113 / 360);
  const x179E = w * (0.5 + 179 / 360);
  const y28N = h * ((90 - 28) / 180);
  const y54S = h * ((90 + 54) / 180);

  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 5]);
  ctx.strokeRect(x113E, y28N, x179E - x113E, y54S - y28N);
  ctx.restore();

  // Highlighted Oceania landmasses inside the frame
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(x113E + 58, h * 0.64, 46, 30, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.ellipse(x179E - 18, h * 0.72, 11, 22, 0.4, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}
