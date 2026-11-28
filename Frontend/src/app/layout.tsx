import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { MotionPreferences } from "@/components/MotionPreferences";
import { QuipVisibilityProvider } from "@/components/quip/QuipVisibility";
import "./globals.css";

const NAME = process.env.NEXT_PUBLIC_NAME ?? "Naman Gupta";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: `${NAME} — Ask about the work`,
  description:
    "Explore selected projects and experience through an interactive portfolio.",
  icons: {
    icon: { url: "/quip.svg", type: "image/svg+xml" },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <MotionPreferences><QuipVisibilityProvider>{children}</QuipVisibilityProvider></MotionPreferences>
        </ThemeProvider>
      </body>
    </html>
  );
}
