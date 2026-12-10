"use client";
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui",
          background: "#f1f2f4",
          color: "#253023",
          padding: "8vw",
        }}
      >
        <main>
          <p>ResumeIQ</p>
          <h1>The workspace could not load</h1>
          <p>Try opening it again.</p>
          <button onClick={reset}>Try again</button>
        </main>
      </body>
    </html>
  );
}
