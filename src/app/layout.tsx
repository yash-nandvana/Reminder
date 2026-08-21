import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reminder App",
  description: "Full-stack reminder app with Web Push notifications and automatic scheduling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 min-h-screen">
        {children}
      </body>
    </html>
  );
}
