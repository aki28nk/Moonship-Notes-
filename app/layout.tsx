import type { Metadata, Viewport } from "next";
import { UpdatePopup } from "@/components/update-popup";
import { AuthGate } from "@/components/auth/auth-gate";
import { AndroidBack } from "@/components/native/android-back";
import { ThemeSync } from "@/components/native/theme-sync";
import { OAuthListener } from "@/components/auth/oauth-listener";
import { SnapLayer } from "@/components/dashboard/snap-delete";
import { UndoSnackbar } from "@/components/dashboard/undo-snackbar";
import { ServiceWorkerRegistrar } from "@/components/service-worker-registrar";
import { NotesProvider } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Moonship Notes",
  description: "Moonship Notes - AI notes, collections and collaborative editing.",
  applicationName: "Moonship Notes",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Moonship" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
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
        <NotesProvider>
          <AuthGate>{children}</AuthGate>
          <UndoSnackbar />
        </NotesProvider>
        <SnapLayer />
        <ServiceWorkerRegistrar />
        <UpdatePopup />
        <AndroidBack />
        <ThemeSync />
        <OAuthListener />
        <div id="status-gradient" aria-hidden />
      </body>
    </html>
  );
}
