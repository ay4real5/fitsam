import { brand } from "./brand";

/** The app icon (two peaks on lime), drawn for next/og at any size. */
export function IconArt({ size, pad = 0 }: { size: number; pad?: number }) {
  const inner = size - pad * 2;
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: brand.colors.bg }}>
      <div
        style={{
          width: inner,
          height: inner,
          borderRadius: pad ? inner * 0.22 : 0,
          background: brand.colors.accent,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width={inner * 0.7} height={inner * 0.7} viewBox="0 0 32 32">
          <path d="M3 26 L13 9 L19 19 L22 15 L29 26 Z" fill={brand.colors.accentText} />
        </svg>
      </div>
    </div>
  );
}
