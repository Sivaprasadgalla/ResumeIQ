import { ImageResponse } from "next/og";
export const alt = "ResumeIQ — Evidence-based resume compatibility";
export const size = { width: 1200, height: 630 };
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        height: "100%",
        width: "100%",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#27332e",
        color: "#f8fbf6",
        padding: 72,
      }}
    >
      <div style={{ fontSize: 36, color: "#c5f387" }}>ResumeIQ</div>
      <div style={{ fontSize: 78, lineHeight: 1.12, maxWidth: 930 }}>
        How does your resume fit the role?
      </div>
      <div style={{ fontSize: 26, color: "#d0d9d2" }}>
        Skills · Experience · Keywords · Qualifications
      </div>
    </div>,
    size,
  );
}
