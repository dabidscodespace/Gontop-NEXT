"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share2, X } from "lucide-react";

import { formatBDT } from "@/lib/money";

export type ShareProfileData = {
  name: string;
  verified: boolean;
  picture: string | null;
  memberSince: string;
  level: { name: string; color: string };
  orderCount: number;
  totalSpent: number;
  monthSpent: number;
  topGames: { name: string; image: string | null; spent: number }[];
};

const SIZE = 1080;
const BRAND = "#f96000";
const DARK = "#18181b";
const MUTED = "#71717a";
const PANEL = "#f4f4f5";
const EDGE = "#e4e4e7";
const TRACK = "#e4e4e7";
const VERIFIED = "#10b981";

/** Loads an image as a blob so the canvas is never tainted. Cross-origin images that block CORS are skipped. */
async function loadImage(src: string | null, width = 640): Promise<ImageBitmap | null> {
  if (!src) return null;
  try {
    const response = await fetch(src, { mode: "cors" });
    if (!response.ok) return null;
    return await createImageBitmap(await response.blob(), { resizeWidth: width, resizeQuality: "high" });
  } catch {
    return null;
  }
}

function fitSize(ctx: CanvasRenderingContext2D, text: string, weight: number, start: number, min: number, maxWidth: number, family: string) {
  let size = start;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > min && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  return size;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end)}…`).width > maxWidth) end -= 1;
  return `${text.slice(0, end)}…`;
}

/** Finds the visible pixels of a logo so transparent padding does not shrink it. */
function logoSource(img: ImageBitmap) {
  const full = { sx: 0, sy: 0, sw: img.width, sh: img.height };
  try {
    const probe = document.createElement("canvas");
    probe.width = img.width;
    probe.height = img.height;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    if (!pctx) return full;
    pctx.drawImage(img, 0, 0);
    const { data } = pctx.getImageData(0, 0, probe.width, probe.height);
    let minX = probe.width;
    let minY = probe.height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < probe.height; y++) {
      for (let x = 0; x < probe.width; x++) {
        if (data[(y * probe.width + x) * 4 + 3] > 16) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return full;
    return { sx: minX, sy: minY, sw: maxX - minX + 1, sh: maxY - minY + 1 };
  } catch {
    return full;
  }
}

function drawCover(ctx: CanvasRenderingContext2D, img: ImageBitmap, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: CanvasTextAlign = "left") {
  ctx.letterSpacing = `${spacing}px`;
  const width = ctx.measureText(text).width - spacing;
  const left = align === "right" ? x - width : x;
  ctx.textAlign = "left";
  ctx.fillText(text, left, y);
  ctx.letterSpacing = "0px";
}

async function drawCard(canvas: HTMLCanvasElement, data: ShareProfileData) {
  const [logo, avatar, games] = await Promise.all([
    loadImage("/logo.png", 480),
    loadImage(data.picture, 400),
    Promise.all(data.topGames.map((game) => loadImage(game.image, 240))),
  ]);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const W = SIZE;
  const PAD = 72;
  const INNER = 44;
  const RIGHT = W - PAD;
  canvas.width = W;
  canvas.height = W;

  // White body
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, W);

  // Header: logo left, tag right
  const logoH = 72;
  if (logo) {
    const src = logoSource(logo);
    const logoW = (src.sw / src.sh) * logoH;
    ctx.drawImage(logo, src.sx, src.sy, src.sw, src.sh, PAD, PAD, logoW, logoH);
  } else {
    ctx.fillStyle = DARK;
    ctx.font = `900 40px ${family}`;
    spaced(ctx, "GONTOP", PAD, PAD + 46, 4);
  }
  ctx.fillStyle = BRAND;
  ctx.font = `800 22px ${family}`;
  spaced(ctx, "GAMER PROFILE", RIGHT, PAD + 42, 4, "right");

  // Identity panel
  const idY = 184;
  const idH = 240;
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(PAD, idY, RIGHT - PAD, idH, 36);
  ctx.fill();

  // Avatar
  const ax = PAD + INNER;
  const ay = idY + (idH - 180) / 2;
  const as = 180;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(ax, ay, as, as, 34);
  ctx.clip();
  if (avatar) {
    drawCover(ctx, avatar, ax, ay, as, as);
  } else {
    const fill = ctx.createLinearGradient(ax, ay, ax + as, ay + as);
    fill.addColorStop(0, BRAND);
    fill.addColorStop(1, "#c2410c");
    ctx.fillStyle = fill;
    ctx.fillRect(ax, ay, as, as);
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 104px ${family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(data.name.charAt(0).toUpperCase(), ax + as / 2, ay + as / 2 + 6);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  ctx.strokeStyle = BRAND;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(ax, ay, as, as, 34);
  ctx.stroke();

  // Name with verified tick, level and membership
  const nx = ax + as + 40;
  const nameBaseline = idY + 116;
  const maxName = RIGHT - INNER - nx - (data.verified ? 60 : 0);
  ctx.fillStyle = DARK;
  const nameSize = fitSize(ctx, data.name, 900, 76, 44, maxName, family);
  ctx.font = `900 ${nameSize}px ${family}`;
  const shownName = fitText(ctx, data.name, maxName);
  ctx.fillText(shownName, nx, nameBaseline);
  if (data.verified) {
    const cx = nx + ctx.measureText(shownName).width + 38;
    const cy = nameBaseline - nameSize * 0.36;
    ctx.fillStyle = VERIFIED;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 0.5);
    ctx.lineTo(cx - 2.5, cy + 6);
    ctx.lineTo(cx + 8, cy - 6);
    ctx.stroke();
  }

  const levelText = `${data.level.name} Member`;
  const pillY = nameBaseline + 36;
  ctx.font = `800 28px ${family}`;
  const pillWidth = 48 + ctx.measureText(levelText).width + 28;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = data.level.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(nx, pillY, pillWidth, 52, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = data.level.color;
  ctx.beginPath();
  ctx.arc(nx + 26, pillY + 26, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = DARK;
  ctx.fillText(levelText, nx + 48, pillY + 36);
  ctx.fillStyle = MUTED;
  ctx.font = `600 28px ${family}`;
  ctx.fillText(`Since ${data.memberSince}`, nx + pillWidth + 24, pillY + 36);

  // Stat tiles
  const statsY = idY + idH + 32;
  const statsH = 150;
  const gap = 24;
  const tileW = (RIGHT - PAD - gap * 2) / 3;
  const stats = [
    { label: "TOTAL SPENT", value: formatBDT(data.totalSpent) },
    { label: "THIS MONTH", value: formatBDT(data.monthSpent) },
    { label: "ORDERS", value: data.orderCount.toLocaleString("en-US") },
  ];
  stats.forEach((stat, i) => {
    const x = PAD + i * (tileW + gap);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, statsY, tileW, statsH, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = BRAND;
    ctx.beginPath();
    ctx.roundRect(x + 30, statsY + 28, 40, 6, 3);
    ctx.fill();
    ctx.fillStyle = MUTED;
    ctx.font = `800 22px ${family}`;
    spaced(ctx, stat.label, x + 30, statsY + 72, 2);
    ctx.fillStyle = DARK;
    const valueSize = fitSize(ctx, stat.value, 900, 52, 32, tileW - 60, family);
    ctx.font = `900 ${valueSize}px ${family}`;
    ctx.fillText(stat.value, x + 30, statsY + 128);
  });

  // Top games
  const labelY = statsY + statsH + 52;
  ctx.fillStyle = MUTED;
  ctx.font = `800 22px ${family}`;
  spaced(ctx, "TOP GAMES", PAD, labelY, 3);
  ctx.fillStyle = EDGE;
  ctx.fillRect(PAD + 190, labelY - 10, RIGHT - PAD - 190, 2);

  const rowsTop = labelY + 32;
  const rowH = 76;
  const rowGap = 12;

  if (data.topGames.length === 0) {
    ctx.fillStyle = MUTED;
    ctx.font = `700 34px ${family}`;
    ctx.textAlign = "center";
    ctx.fillText("No paid orders yet", W / 2, rowsTop + 80);
    ctx.textAlign = "left";
  }

  const maxSpent = Math.max(1, ...data.topGames.map((game) => game.spent));
  data.topGames.forEach((game, i) => {
    const y = rowsTop + i * (rowH + rowGap);
    const top = i === 0;
    ctx.fillStyle = top ? "#fff7ed" : "#ffffff";
    ctx.strokeStyle = top ? BRAND : EDGE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(PAD, y, RIGHT - PAD, rowH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = top ? BRAND : "#a1a1aa";
    ctx.font = `900 32px ${family}`;
    ctx.fillText(`#${i + 1}`, PAD + 28, y + 52);

    const ix = PAD + 110;
    const iy = y + 8;
    const isz = rowH - 16;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ix, iy, isz, isz, 16);
    ctx.clip();
    const img = games[i];
    if (img) {
      drawCover(ctx, img, ix, iy, isz, isz);
    } else {
      ctx.fillStyle = TRACK;
      ctx.fillRect(ix, iy, isz, isz);
    }
    ctx.restore();

    const textX = ix + isz + 28;
    const amount = formatBDT(game.spent);
    ctx.font = `900 34px ${family}`;
    const amountWidth = ctx.measureText(amount).width;
    ctx.fillStyle = DARK;
    ctx.textAlign = "right";
    ctx.fillText(amount, RIGHT - 28, y + 52);
    ctx.textAlign = "left";

    ctx.fillStyle = DARK;
    ctx.font = `900 32px ${family}`;
    ctx.fillText(fitText(ctx, game.name, RIGHT - 28 - amountWidth - 40 - textX), textX, y + 38);

    const trackWidth = RIGHT - 28 - amountWidth - 40 - textX;
    ctx.fillStyle = TRACK;
    ctx.beginPath();
    ctx.roundRect(textX, y + 58, trackWidth, 8, 4);
    ctx.fill();
    const fillGrad = ctx.createLinearGradient(textX, 0, textX + trackWidth, 0);
    fillGrad.addColorStop(0, BRAND);
    fillGrad.addColorStop(1, "#fdba74");
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.roundRect(textX, y + 58, Math.max(8, trackWidth * (game.spent / maxSpent)), 8, 4);
    ctx.fill();
  });

  // Dark footer
  const footY = W - 96;
  ctx.fillStyle = DARK;
  ctx.fillRect(0, footY, W, 96);
  ctx.fillStyle = BRAND;
  ctx.fillRect(0, footY, W, 4);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 30px ${family}`;
  ctx.fillText("gontop.app", PAD, footY + 58);
  ctx.fillStyle = BRAND;
  ctx.font = `900 30px ${family}`;
  ctx.textAlign = "right";
  ctx.fillText("Great deals Guaranteed", RIGHT, footY + 58);
  ctx.textAlign = "left";
}

export function ShareProfileButton({ data }: { data: ShareProfileData }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    drawCard(canvasRef.current, data).catch(() => {
      if (!cancelled) setError("Couldn't draw the preview. Try again.");
    });
    return () => {
      cancelled = true;
    };
  }, [open, data]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          setError("Couldn't create the image. Try again.");
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "rmt-gamer-profile.png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, "image/png");
    } catch {
      setError("Couldn't create the image. Try again.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-3.5 py-1.5 text-xs font-bold text-accent-orange shadow-sm transition hover:bg-orange-50 dark:border-orange-500/30 dark:bg-white/5 dark:text-orange-300 dark:hover:bg-white/10"
      >
        <Share2 className="h-3.5 w-3.5" />
        Share profile
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <div role="dialog" aria-modal="true" aria-labelledby="share-profile-title" className="w-full max-w-md rounded-[26px] border border-white/10 bg-[#121212] p-5 text-white shadow-2xl sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 id="share-profile-title" className="text-lg font-black">
                  Share your gamer profile
                </h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
                <canvas ref={canvasRef} className="block h-auto w-full" />
              </div>

              <button
                type="button"
                onClick={download}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent-orange px-4 py-3.5 text-sm font-black text-white shadow-lg shadow-accent-orange/25 transition hover:brightness-110"
              >
                <Download className="h-4 w-4" />
                Download
              </button>
              {error && <p className="mt-2 text-center text-xs font-semibold text-red-300">{error}</p>}
              <p className="mt-3 text-center text-xs leading-relaxed text-white/50">
                Square picture (1080×1080), ready for a Facebook or Instagram post. Your email and phone are not on it.
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
