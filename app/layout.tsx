import type { Metadata, Viewport } from "next";
import { AppUpdateBanner } from "@/components/app-update-banner";
import { AuthGate } from "@/components/auth/auth-gate";
import { AndroidBack } from "@/components/native/android-back";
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
        <AppUpdateBanner />
        <AndroidBack />
      </body>
    </html>
  );
}
