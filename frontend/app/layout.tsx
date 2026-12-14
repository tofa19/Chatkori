import type { Metadata } from "next";
import "./globals.css";
import "./redesign.css";
import "./fresh-layout.css";
import { AuthProvider } from "./context/AuthContext";
import RouteGuard from "./components/RouteGuard";

export const metadata: Metadata = {
  title: "ChatKori - Real-time Chat App",
  description: "Real-time chat application connecting you instantly.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full">
        <AuthProvider>
          <RouteGuard>
            {children}
          </RouteGuard>
        </AuthProvider>
      </body>
    </html>
  );
}


