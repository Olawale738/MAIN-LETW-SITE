import type { Metadata, Viewport } from "next";
import { Poppins, Playfair_Display } from "next/font/google";
import "./globals.css";
import ConditionalLayout from "@/components/layout/ConditionalLayout";
import BrandingApplier from "@/components/BrandingApplier";
import CookieConsent from "@/components/CookieConsent";
import PWARegister from "@/components/PWARegister";
import FloatingLiveBanner from "@/components/FloatingLiveBanner";
import InstallPrompt from "@/components/InstallPrompt";
import { I18nProvider } from "@/lib/i18n";
import SiteWords from "@/components/words/SiteWords";
import { savedWords } from "@/lib/savedWords";
import { earlyScript } from "@/lib/siteWords";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-poppins',
  display: 'swap',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-playfair',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "LETW - Light Encounter Tabernacle Worldwide",
  description: "Dedicated to spreading the Word of GOD, empowering individuals, and engaging in charitable activities",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "LETW" },
};

export const viewport: Viewport = {
  themeColor: "#140152",
};

import { Toaster } from 'sonner';

export default async function RootLayout({
  children,
  modal
}: Readonly<{
  children: React.ReactNode;
  modal: React.ReactNode;
}>) {
  const words = await savedWords();

  return (
    <html lang="en" suppressHydrationWarning className={`${poppins.variable} ${playfair.variable} scroll-smooth`}>
      <body className="font-sans antialiased animate-page-load" suppressHydrationWarning>
        {words && Object.keys(words).length > 0 && <script dangerouslySetInnerHTML={{ __html: earlyScript(words) }} />}
        <BrandingApplier />
        <I18nProvider>
          <ConditionalLayout>
            {children}
          </ConditionalLayout>
        </I18nProvider>
        {modal}
        <CookieConsent />
        <PWARegister />
        <InstallPrompt />
        <FloatingLiveBanner />
        <SiteWords saved={words} />
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}