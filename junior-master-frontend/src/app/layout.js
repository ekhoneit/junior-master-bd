import "./globals.css";
import { Toaster } from "react-hot-toast";

import Script from "next/script";
import { Plus_Jakarta_Sans, Hind_Siliguri } from "next/font/google";
import PageTracker from "@/components/Analytics/PageTracker";
import { CartDrawerProvider } from "@/context/CartDrawerContext";
import FloatingCart from "@/components/Cart/FloatingCart";
// import AiAssistantWidget from "@/components/AiAssistant/AiAssistantWidget";
// import WelcomeAudioPlayer from "@/components/AiAssistant/WelcomeAudioPlayer";
import PromotionalPopup from "@/components/Shared/PromotionalPopup";
import ThemeColorInjector from "@/components/Shared/ThemeColorInjector";
import ScrollToTop from "@/components/Shared/ScrollToTop";

// Self-hosted by next/font: no render-blocking Google Fonts request, no layout shift on swap.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--nf-jakarta", display: "swap" });
const hind = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--nf-hind",
  display: "swap",
  preload: false,
});

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://juniormasterbd.com";

export async function generateMetadata() {
  let faviconUrl = "/icon.png";
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
    const res = await fetch(`${apiUrl}/api/store-settings`, {
      next: { revalidate: 30 },
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.data?.favicon) {
        faviconUrl = data.data.favicon;
      }
    }
  } catch (e) {
    // fallback to /logo
  }

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: "Junior Master BD | Smart Toys for Little Superheroes",
      template: "%s | Junior Master BD",
    },
    description:
      "Junior Master BD is Bangladesh's trusted kids toy store: educational & STEM toys, puzzles, board games, arts & crafts and baby toys with Cash on Delivery and nationwide shipping.",
    keywords: [
      "junior master bd",
      "junior master",
      "juniormasterbd.com",
      "kids toys bangladesh",
      "educational toys bd",
      "stem toys bangladesh",
      "puzzles and board games bd",
      "baby toys dhaka",
      "rc cars bangladesh",
      "cash on delivery toys",
    ],
    authors: [{ name: "Junior Master BD", url: SITE_URL }],
    creator: "Ahmed Siyan",
    publisher: "Junior Master BD",
    alternates: {
      canonical: SITE_URL,
    },
    robots: {
      index: true,
      follow: true,
      nocache: false,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      type: "website",
      locale: "en_BD",
      url: SITE_URL,
      siteName: "Junior Master BD",
      title: "Junior Master BD | Smart Toys for Little Superheroes",
      description:
        "Discover educational toys, STEM kits, puzzles, board games and baby toys with fast nationwide delivery across Bangladesh.",
      images: [
        {
          url: "/logo",
          width: 1200,
          height: 630,
          alt: "Junior Master BD - Smart Toys for Little Superheroes",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Junior Master BD | Smart Toys for Little Superheroes",
      description:
        "Discover educational toys, STEM kits, puzzles, board games and baby toys with fast nationwide delivery across Bangladesh.",
      images: ["/logo"],
    },
    icons: {
      icon: faviconUrl,
      shortcut: faviconUrl,
      apple: faviconUrl,
    },
  };
}

export default async function RootLayout({ children }) {
  let dynamicGtmId = GTM_ID;
  let dynamicPixelId = process.env.NEXT_PUBLIC_FACEBOOK_PIXEL_ID || "";
  let dynamicTestEventCode = "";
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
    const res = await fetch(`${apiUrl}/api/store-settings`, {
      next: { revalidate: 30 },
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.data?.gtmId?.trim()) {
        dynamicGtmId = data.data.gtmId.trim();
      }
      if (data?.data?.pixelId?.trim()) {
        dynamicPixelId = data.data.pixelId.trim();
      }
      if (data?.data?.pixelTestEventCode?.trim()) {
        dynamicTestEventCode = data.data.pixelTestEventCode.trim();
      }
    }
  } catch (_) {}
  const organizationSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "Junior Master BD | Smart Toys for Little Superheroes",
        description:
          "Junior Master BD is Bangladesh's trusted kids toy store for educational & STEM toys, puzzles, board games and baby toys.",
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/search?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Junior Master BD",
        url: SITE_URL,
        logo: `${SITE_URL}/logo`,
        sameAs: ["https://www.facebook.com/juniormasterbd"],
      },
    ],
  };

  return (
    <html lang="en" className={`${jakarta.variable} ${hind.variable}`}>
      <head>
        {/* Product/banner photos come from Cloudinary: open the connection early */}
        <link rel="preconnect" href="https://res.cloudinary.com" />
      </head>
      <body
        className="antialiased min-h-screen flex flex-col bg-white text-slate-800"
      >
        <Script
          id="google-tag-manager"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${dynamicGtmId}');`,
          }}
        />
        <script
          id="ld-json"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationSchema),
          }}
        />
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${dynamicGtmId}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {/* Dynamic Meta Pixel - Configured via Admin Branding Settings */}
        {dynamicPixelId ? (
          <>
            <Script
              id="meta-pixel-dynamic"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${dynamicPixelId}');
window.__JUNIOR_MASTER_PIXEL_TEST_CODE__ = ${JSON.stringify(dynamicTestEventCode)};
// PageView and other events come from PageTracker/dataLayer; send any that fired before this script ran
(window.__JM_PENDING_FBQ__ || []).forEach(function(e){ e[2] ? fbq('track', e[0], e[1], e[2]) : fbq('track', e[0], e[1]); });
window.__JM_PENDING_FBQ__ = [];`,
              }}
            />
            <noscript>
              <img
                height="1"
                width="1"
                style={{ display: "none" }}
                src={`https://www.facebook.com/tr?id=${dynamicPixelId}&ev=PageView&noscript=1`}
                alt=""
              />
            </noscript>
          </>
        ) : null}
        <PageTracker />
        <ThemeColorInjector />
        <CartDrawerProvider>
          {children}
          <FloatingCart />
          {/* <WelcomeAudioPlayer /> */}
          {/* <AiAssistantWidget /> */}
          <PromotionalPopup />
          <ScrollToTop />
        </CartDrawerProvider>
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
