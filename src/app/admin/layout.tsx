import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "لوحة تحكم المطعم | رجيم وأكثر",
  description: "لوحة إدارة المشتركين والوجبات والباقات والمالية لمطعم رجيم وأكثر.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
