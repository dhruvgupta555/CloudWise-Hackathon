import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { PROJECT_META } from "@/config/system";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${PROJECT_META.name} — ${PROJECT_META.subtitle}`,
  description:
    "Service-model, deployment-model, ABES Cloud cost comparison, and 24-hour elastic scaling advisor.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">
        <Navbar />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              <span className="font-semibold text-slate-700">CloudWise</span> ·{" "}
              {PROJECT_META.course} · Problem {PROJECT_META.problemNumber} ·{" "}
              {PROJECT_META.studentName} ({PROJECT_META.defaultRollNo},{" "}
              {PROJECT_META.section})
            </p>
            <p className="text-center sm:text-right">
              All pricing uses the fictional <span className="font-medium">ABES Cloud</span> rate card. Simulated only — zero real billing.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
