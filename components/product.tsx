"use client";
import type { SVGProps } from "react";
import type { CategoryKind } from "@/lib/types";
import { cx } from "./ui";

// Line glyphs drawn in the Untitled UI icon style (24px grid, 2px stroke), since the
// icon set has no food or drink symbols.
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const CoffeeIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" /><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M8 2.5c-.6.7-.6 1.8 0 2.5M12 2.5c-.6.7-.6 1.8 0 2.5" /><path d="M3 22h15" /></svg>
);
export const GlassIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M5 4h14l-1.6 15.2A2 2 0 0 1 15.4 21H8.6a2 2 0 0 1-2-1.8L5 4Z" /><path d="M5.6 10h12.8" /><path d="m14 4 2-2.5" /></svg>
);
export const BowlIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M3 11h18a9 9 0 0 1-18 0Z" /><path d="M8 20h8" /><path d="m14 11 6-8M17.5 11 22 5" /></svg>
);
export const PackIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M5 8h14" /><path d="M9 3v5M12 3v5M15 3v5" /></svg>
);

export const categoryIcon: Record<CategoryKind, (p: SVGProps<SVGSVGElement>) => React.JSX.Element> = {
  coffee: CoffeeIcon,
  "non-coffee": GlassIcon,
  food: BowlIcon,
  others: PackIcon,
};

const tint: Record<CategoryKind, string> = {
  coffee: "bg-utility-yellow-50 text-utility-yellow-500",
  "non-coffee": "bg-utility-green-50 text-utility-green-500",
  food: "bg-utility-red-50 text-utility-red-500",
  others: "bg-utility-neutral-50 text-utility-neutral-500",
};

export function ProductImage({ src, name, kind, className, iconClassName }: { src: string | null; name: string; kind: CategoryKind; className?: string; iconClassName?: string }) {
  const I = categoryIcon[kind];
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- data URLs from local uploads
    return <img src={src} alt={name} className={cx("object-cover", className)} />;
  }
  return (
    <div className={cx("flex items-center justify-center", tint[kind], className)} role="img" aria-label={name}>
      <I className={cx("size-1/3 max-h-16 max-w-16", iconClassName)} aria-hidden />
    </div>
  );
}

/** Resize and compress an uploaded picture in the browser so it fits in local storage (and saves bandwidth later). */
export async function compressImage(file: File, maxSide = 640, quality = 0.8): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file (JPG, PNG or WebP).");
  if (file.size > 10 * 1024 * 1024) throw new Error("Image is too large. Please choose one under 10 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("This image could not be read."));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/webp", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
