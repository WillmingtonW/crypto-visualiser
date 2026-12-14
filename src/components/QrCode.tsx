import qrcode from "qrcode-generator";
import { useMemo } from "react";

interface QrCodeProps {
  value: string;
  size?: number;
  label: string;
}

/** Locally generated QR code (no network calls, no keys), drawn as a single SVG path. */
export function QrCode({ value, size = 148, label }: QrCodeProps) {
  const { path, count } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const moduleCount = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < moduleCount; r++) {
      for (let c = 0; c < moduleCount; c++) {
        if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      }
    }
    return { path: d, count: moduleCount };
  }, [value]);

  const quiet = 3;
  const viewSize = count + quiet * 2;

  return (
    <svg
      className="bsc-qr"
      width={size}
      height={size}
      viewBox={`${-quiet} ${-quiet} ${viewSize} ${viewSize}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect x={-quiet} y={-quiet} width={viewSize} height={viewSize} fill="#ffffff" />
      <path d={path} fill="#0d0d0d" />
    </svg>
  );
}
