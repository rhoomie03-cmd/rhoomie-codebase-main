import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/Alert";
import { SessionGuard } from "@/components/SessionGuard";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Rhoomie · Find your people",
  description:
    "Rhoomie helps you find a flatmate you'll actually get along with. Join your city's chatroom.",
};

export const viewport: Viewport = {
  themeColor: "#0b6e69",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <ToastProvider>
          <SessionGuard />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
