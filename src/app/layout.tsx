import { headers } from "next/headers";
import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { AppearanceProvider } from "@/components/layout/appearance";
import { paletteScript } from "@/lib/palette";
import { motionStyles } from "@/lib/motion";
import "./globals.css";
export const metadata: Metadata = {
  ...(process.env.SITE_URL
    ? { metadataBase: new URL(process.env.SITE_URL) }
    : {}),
  twitter: { card: "summary_large_image" },
  title: { default: "ResumeIQ", template: "%s · ResumeIQ" },
  description:
    "A private guest workspace for comparing resumes with job requirements.",
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-csp-nonce") ?? undefined;
  return (
    <html
      style={motionStyles}
      lang="en"
      className={GeistSans.variable}
      suppressHydrationWarning
    >
      <head>
        <noscript>
          <style>{`[data-reveal],[data-progress]{opacity:1!important;transform:none!important}.donut-sweep{mask-image:none!important}`}</style>
        </noscript>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: paletteScript }}
        />
      </head>
      <body>
        <AppearanceProvider nonce={nonce}>{children}</AppearanceProvider>
      </body>
    </html>
  );
}
