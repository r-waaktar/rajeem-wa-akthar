import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "بوابة العملاء والمشتركين | رجيم وأكثر",
  description: "متابعة الاشتراك الشهري، رصيد الوجبات الصحية، طلبات الصرف، والتجديد.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
