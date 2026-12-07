import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "رجيم وأكثر | نظام إدارة الاشتراكات والوجبات",
  description:
    "النظام المتكامل لإدارة اشتراكات مطعم رجيم وأكثر، حصص الوجبات، وبوابة العملاء.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
