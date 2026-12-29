import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#F7F6F2",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          border: "16px solid #111111",
          color: "#111111",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 22,
            letterSpacing: "0.18em",
            color: "#666666",
            borderBottom: "3px solid #111111",
            paddingBottom: 22,
          }}
        >
          <span>SUPREME COURT OF SPENDING</span>
          <span>CASE NO. 2026-KR</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 78,
              fontWeight: 900,
              lineHeight: 1.05,
            }}
          >
            <span>SUPREME COURT</span>
            <span>OF SPENDING</span>
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "#444444" }}>
            Upload your receipt. Face your sentence.
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            right: 88,
            top: 205,
            border: "10px solid #D92D20",
            color: "#D92D20",
            borderRadius: 16,
            padding: "16px 34px",
            fontSize: 64,
            fontWeight: 900,
            transform: "rotate(-12deg)",
            display: "flex",
          }}
        >
          GUILTY
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 20,
            color: "#777777",
            borderTop: "2px dashed #AAAAAA",
            paddingTop: 20,
          }}
        >
          <span>AI RECEIPT VERDICT &amp; GUKBAP INDEX</span>
          <span>SPENDING-COURT.APP</span>
        </div>
      </div>
    ),
    { ...size }
  );
}