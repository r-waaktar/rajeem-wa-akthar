import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { LangProvider } from "@/lib/i18n";
import { PwaRegister } from "@/components/PwaRegister";
import { ConnectionStatusBanner } from "@/components/ConnectionStatusBanner";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#059669",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://rajeem-wa-akthar.vercel.app"),
  title: "رجيم وأكثر | وجبات صحية محسوبة السعرات واشتراكات شهرية",
  description:
    "مطعم رجيم وأكثر للوجبات الصحية المتوازنة في الرياض — باقات اشتراك مرنة محسوبة الأوزان والسعرات الحرارية وبوابة متكاملة للمشتركين.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "ar_SA",
    url: "https://rajeem-wa-akthar.vercel.app/",
    siteName: "رجيم وأكثر",
    title: "رجيم وأكثر | أكل يهتم فيك",
    description:
      "باقات اشتراك شهرية ووجبات صحية طازجة محسوبة السعرات والبروتين والأوزان.",
    images: [{ url: "/logo.jpg", width: 640, height: 640, alt: "شعار مطعم رجيم وأكثر" }],
  },
  manifest: "/manifest.webmanifest",
  applicationName: "رجيم وأكثر",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "رجيم وأكثر",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/icon-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans">
        <PwaRegister />
        <LangProvider>
          <StoreProvider>
            <ConnectionStatusBanner />
            {children}
          </StoreProvider>
        </LangProvider>
      </body>
    </html>
  );
}
