import { ImageResponse } from "next/og";
export const alt = "Pinnaa — Care. Cultivate. Connect.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px",
        color: "white",
        background: "linear-gradient(120deg, #064650, #047b90)",
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 700 }}>pinnaa</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2 }}>
          The right care. Closer to you.
        </div>
        <div style={{ fontSize: 28 }}>
          Healthcare · Animal health · Agriculture · Essential services
        </div>
      </div>
      <div style={{ fontSize: 25 }}>pinnaa.com · By Bismart Inc</div>
    </div>,
    size,
  );
}
