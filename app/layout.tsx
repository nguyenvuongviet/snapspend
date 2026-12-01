import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Thu chi",
  description: "Quản lý thu chi & nhật ký ảnh",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Thu chi",
    startupImage: ["/splash"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("snapspend-theme");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute("content",t?(d?"dark":"light"):"light dark");}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 flex justify-center transition-colors"
      >
        <div className="w-full max-w-120 min-h-dvh flex flex-col">
          {children}
        </div>
        <Toaster
          closeButton={false}
          duration={2000}
          position="top-center"
          richColors
          offset="calc(12px + env(safe-area-inset-top))"
          toastOptions={{
            className:
              "!rounded-full !backdrop-blur-xl !shadow-lg !border !px-4 !py-2.5 !text-xs !font-semibold",
          }}
        />
      </body>
    </html>
  );
}
