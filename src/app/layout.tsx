import type { Metadata } from "next";
import { ReactNode } from "react";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
// from the plain module: @/config/brand is a client module, and a server layout would read undefined from it (empty <title>)
import { DEFAULT_BRAND } from "@/config/brandDefaults";
import { BOOTSTRAP_SCRIPT } from "@/ui/v2/bootstrap";
import ThemeSync from "@/ui/v2/ThemeSync";
import LegacyChrome from "@/ui/v2/LegacyChrome";
import AnalyticsConsent from "@/ui/v2/AnalyticsConsent";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${DEFAULT_BRAND.domain}`),
  title: DEFAULT_BRAND.name,
  description: DEFAULT_BRAND.tagline,
};

/** Every page is made per request: each gets its own script nonce (see middleware). */
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* UI v2: sets data-ui/data-theme before first paint when the ui=v2 flag is on; does nothing otherwise. */}
        <script dangerouslySetInnerHTML={{ __html: BOOTSTRAP_SCRIPT }} />
      </head>
      <body className="antialiased bg-gray-50 text-gray-900 min-h-screen flex flex-col">
        <AuthProvider>
          <CartProvider>
            <ThemeSync />
            <AnalyticsConsent />
            <LegacyChrome><Header /></LegacyChrome>
            <main className="flex-grow">
              {children}
            </main>
            <LegacyChrome><Footer /></LegacyChrome>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
