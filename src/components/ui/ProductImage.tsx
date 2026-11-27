"use client";

import { useState } from "react";
import { Armchair } from "lucide-react";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = "" }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-linen text-stone/60 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Armchair className="w-10 h-10 mb-2 stroke-[1.25]" />
        <span className="text-[11px] uppercase tracking-wider px-3 text-center line-clamp-2">
          British Furniture
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
