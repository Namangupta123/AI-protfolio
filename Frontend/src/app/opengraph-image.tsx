import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Naman Gupta — software engineer. I turn ideas into useful software.";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: "#0F1D22",
        color: "#EEF4F1",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <div style={{ display: "flex", fontSize: 56, fontWeight: 700, letterSpacing: -5 }}>
          N<span style={{ color: "#A9D0C2" }}>.</span>
        </div>
        <div style={{ width: 2, height: 48, background: "#467572" }} />
        <div style={{ display: "flex", color: "#A9D0C2", fontSize: 23, letterSpacing: 3 }}>NAMAN GUPTA</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.06, letterSpacing: -4 }}>
          I turn ideas into useful software.
        </div>
        <div style={{ display: "flex", color: "#B1C4C1", fontSize: 28 }}>
          Software engineering · AI projects · Case studies
        </div>
      </div>
      <div style={{ display: "flex", color: "#A9D0C2", fontSize: 22 }}>namangupta.app</div>
    </div>,
    size,
  );
}
