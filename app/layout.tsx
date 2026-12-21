import type { Metadata, Viewport } from "next";
import { NotesProvider } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Moonship Notes",
  description: "Moonship Notes - AI notes, collections and collaborative editing.",
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-canvas text-chalk antialiased">
        <NotesProvider>{children}</NotesProvider>
      </body>
    </html>
  );
}
