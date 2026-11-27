export function BrandLogo({
  variant = "light",
  className = "h-10 w-auto",
}: {
  variant?: "light" | "plaque";
  className?: string;
}) {
  const imgEl = (
    <img
      src="/brand/british-furniture-logo.png"
      alt="British Furniture"
      width={249}
      height={87}
      decoding="async"
      className={`object-contain select-none ${className}`}
    />
  );

  if (variant === "plaque") {
    return (
      <span className="inline-flex items-center rounded-xl bg-white px-3 py-1.5 border border-border/60 shadow-2xs">
        {imgEl}
      </span>
    );
  }

  return imgEl;
}

export function BrandCrest({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="6"
        className="stroke-burgundy fill-ivory"
        strokeWidth="1.5"
      />
      <rect
        x="5.5"
        y="5.5"
        width="29"
        height="29"
        rx="3"
        className="stroke-oak/50"
        strokeWidth="1"
      />
      <path
        d="M13 12.5H20.5C23 12.5 24.5 13.8 24.5 15.8C24.5 17.3 23.6 18.4 22 18.9C24 19.4 25.2 20.8 25.2 22.8C25.2 25.3 23.3 27 20.2 27H13V12.5ZM16 18H19.8C21.1 18 21.8 17.3 21.8 16.2C21.8 15.1 21.1 14.5 19.8 14.5H16V18ZM16 24.9H20.1C21.6 24.9 22.4 24.1 22.4 22.7C22.4 21.3 21.5 20.5 20.1 20.5H16V24.9Z"
        className="fill-burgundy"
      />
      <path
        d="M27.5 12.5H30.5V15H27.5V18.5H30V20.8H27.5V27H25.2V12.5H27.5Z"
        className="fill-charcoal"
      />
    </svg>
  );
}

export function SkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-paper border border-border rounded-2xl overflow-hidden animate-pulse"
        >
          <div className="aspect-4/3 bg-linen" />
          <div className="p-5 space-y-3">
            <div className="h-3 w-20 bg-linen rounded" />
            <div className="h-4 w-4/5 bg-linen rounded" />
            <div className="h-4 w-2/3 bg-linen rounded" />
            <div className="pt-3 border-t border-border/60 flex gap-2">
              <div className="h-9 flex-1 bg-linen rounded-lg" />
              <div className="h-9 w-20 bg-linen rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
