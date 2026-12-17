import type { Metadata } from "next";
import "./globals.css";
import "./redesign.css";
import "./fresh-layout.css";
import { AuthProvider } from "./context/AuthContext";
import RouteGuard from "./components/RouteGuard";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://frontend-lake-three-25.vercel.app"),
  title: "Chatকরি | Make room for connection",
  description: "Connect with your people through one-to-one and group conversations on Chatকরি.",
  openGraph: {
    type: "website",
    siteName: "Chatকরি",
    title: "Chatকরি | Make room for connection",
    description: "A welcoming space for conversations with your favorite people.",
    images: [{ url: "/chatkori-social.jpg", width: 1200, height: 630, alt: "Chatকরি — two conversation bubbles and the Chatকরি wordmark" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chatকরি | Make room for connection",
    description: "A welcoming space for conversations with your favorite people.",
    images: ["/chatkori-social.jpg"],
  },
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


