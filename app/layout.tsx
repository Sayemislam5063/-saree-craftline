import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteChrome from "../components/layout/site-chrome";
import { CartProvider } from "../components/cart/cart-provider";

// ✅ FIX #12: env-based site URL (missing হলে fallback)
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://sareecraftline.com";
const SITE_NAME = "Saree Craftline";
const SITE_DESCRIPTION =
  "Saree Craftline - সুন্দর ও মানসম্মত শাড়ির অনলাইন শপ";

export const metadata: Metadata = {
  // ✅ FIX #12: absolute URL resolution for all relative paths
  metadataBase: new URL(SITE_URL),

  // ✅ FIX #1: proper site name (was incorrectly "Admin")
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  generator: "Next.js",
  keywords: [
    "Saree Craftline",
    "শাড়ি",
    "bangladeshi saree",
    "online saree shop",
    "designer saree",
    "jamdani saree",
    "kataan saree",
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,

  // PWA
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    // ✅ FIX #2: proper name (was "Craftline Admin")
    title: SITE_NAME,
  },

  // ✅ FIX #6: prevent iOS auto-linking phone/email/address
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },

  icons: {
    icon: [
      { url: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/pwa/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/pwa/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/pwa/icon-192.png",
  },

  // ✅ FIX #10: social share metadata
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    locale: "bn_BD",
    url: SITE_URL,
    images: [
      {
        url: "/pwa/icon-512.png",
        width: 512,
        height: 512,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: ["/pwa/icon-512.png"],
  },

  // SEO
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // ✅ FIX #4: allow zoom up to 5x (accessibility — WCAG 1.4.4)
  maximumScale: 5,
  userScalable: true,
  // ✅ FIX #3: iPhone notch / Dynamic Island safe area
  viewportFit: "cover",
  // ✅ FIX #5: theme color for both color schemes
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#64172f" },
    { media: "(prefers-color-scheme: dark)", color: "#3f0d20" },
  ],
  colorScheme: "light",
};

// ✅ FIX #11: structured data for Google rich results
const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/pwa/icon-512.png`,
  description: SITE_DESCRIPTION,
  inLanguage: "bn-BD",
  image: `${SITE_URL}/pwa/icon-512.png`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // ✅ FIX #8: suppress hydration warning from browser extensions
    <html lang="bn" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* ✅ FIX #7: preconnect for Cloudinary images (biggest LCP win) */}
        <link rel="preconnect" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />

        {/* ✅ FIX #11: JSON-LD structured data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
      </head>
      {/* ✅ FIX #9: mobile polish via inline styles (no globals.css needed) */}
      <body
        style={{
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
          textRendering: "optimizeLegibility",
          WebkitTapHighlightColor: "transparent",
          overscrollBehaviorY: "contain",
        }}
      >
        <CartProvider>
          <SiteChrome>{children}</SiteChrome>
        </CartProvider>
      </body>
    </html>
  );
}