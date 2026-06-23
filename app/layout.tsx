import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { DiscoveryProvider } from "@/components/discovery-store";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "EEC Lead Engine | Elan Exports Consultancy",
  description:
    "AI-powered supplier and buyer discovery for Elan Exports Consultancy",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans min-h-screen`}>
        <DiscoveryProvider>
        <header className="border-b border-eec-border bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-eec-navy text-sm font-bold text-white">
                EEC
              </div>
              <div>
                <p className="text-sm font-bold text-eec-navy">Lead Engine</p>
                <p className="text-xs text-slate-500">
                  Elan Exports Consultancy
                </p>
              </div>
            </div>
            <nav className="flex items-center gap-1">
              <Link
                href="/"
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-eec-navy"
              >
                Discovery
              </Link>
              <Link
                href="/pipeline"
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-eec-navy"
              >
                Pipeline
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
        <footer className="border-t border-eec-border bg-white py-6 text-center text-xs text-slate-400">
          EEC Lead Engine · Singapore · elanexports.com
        </footer>
        </DiscoveryProvider>
      </body>
    </html>
  );
}
