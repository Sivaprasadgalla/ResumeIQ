import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { AppearanceProvider } from "@/components/layout/appearance";
import { paletteScript } from "@/lib/palette";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "ResumeIQ", template: "%s · ResumeIQ" },
  description:
    "A private guest workspace for comparing résumés with job requirements.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={GeistSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: paletteScript }} />
      </head>
      <body>
        <AppearanceProvider>{children}</AppearanceProvider>
      </body>
    </html>
  );
}
