import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Poppins } from "next/font/google";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ConfirmDialogProvider } from "@/components/ui/ModalConfirmacion";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
  variable: "--font-poppins",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

const URL_POR_DEFECTO = "https://puertosurf.vercel.app";

function obtenerUrlBase(): URL {
  const candidata = process.env.NEXT_PUBLIC_APP_URL?.trim() || URL_POR_DEFECTO;
  try {
    return new URL(candidata);
  } catch {
    return new URL(URL_POR_DEFECTO);
  }
}

const urlBase = obtenerUrlBase();
const urlBaseTexto = urlBase.origin;

export const metadata: Metadata = {
  metadataBase: urlBase,
  title: {
    default: "SISTEMAS JH — Puerto Surf | Campeonatos de surf en vivo",
    template: "%s · SISTEMAS JH — Puerto Surf",
  },
  description:
    "Plataforma SaaS para gestionar campeonatos de surf en vivo: podio en tiempo real, cronograma por playa, sorteo de series, cuadro de progresión, puntajes por heat y PDFs oficiales.",
  applicationName: "SISTEMAS JH — Puerto Surf",
  keywords: [
    "campeonatos de surf",
    "podio de surf en vivo",
    "puntajes por heat",
    "cuadro de progresión",
    "sorteo de series surf",
    "Puerto Surf",
    "SISTEMAS JH",
  ],
  authors: [{ name: "SISTEMAS JH de Emprendimiento José Herrera" }],
  creator: "SISTEMAS JH de Emprendimiento José Herrera",
  publisher: "SISTEMAS JH",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_VE",
    url: urlBaseTexto,
    siteName: "SISTEMAS JH — Puerto Surf",
    title: "SISTEMAS JH — Puerto Surf | Campeonatos de surf en vivo",
    description:
      "Gestión integral de campeonatos de surf en vivo: podio en tiempo real, cronograma, series, progresión y PDFs oficiales.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "SISTEMAS JH — Puerto Surf: Gestión integral de campeonatos de surf en vivo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SISTEMAS JH — Puerto Surf | Campeonatos de surf en vivo",
    description:
      "Gestión integral de campeonatos de surf en vivo: podio en tiempo real, series, progresión, puntajes por heat y PDFs.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/img/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/img/favicon.ico"],
  },
  manifest: "/site.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#0a1f3c",
  width: "device-width",
  initialScale: 1,
};

/**
 * Datos estructurados JSON-LD de Organización y Aplicación Web para buscadores.
 */
const datosEstructurados = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${urlBaseTexto}/#organizacion`,
      name: "SISTEMAS JH de Emprendimiento José Herrera",
      alternateName: "SISTEMAS JH",
      url: urlBaseTexto,
      logo: {
        "@type": "ImageObject",
        url: `${urlBaseTexto}/img/logo.png`,
        width: 512,
        height: 512,
      },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${urlBaseTexto}/#aplicacion`,
      name: "SISTEMAS JH — Puerto Surf",
      applicationCategory: "SportsApplication",
      operatingSystem: "Web",
      inLanguage: "es",
      url: urlBaseTexto,
      image: `${urlBaseTexto}/og-image.png`,
      description:
        "Gestión integral de campeonatos de surf en vivo: podio en tiempo real, cronograma, sorteo de series, cuadro de progresión, puntajes por heat y PDFs oficiales.",
      publisher: {
        "@id": `${urlBaseTexto}/#organizacion`,
      },
    },
  ],
};

/**
 * Layout raíz de la aplicación Next.js App Router.
 * Configura tipografías Google, enlace accesible de salto, metadatos SEO/OG,
 * datos estructurados JSON-LD y proveedores globales de Toasts y Confirmación.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${poppins.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-foam text-ocean antialiased">
        <a href="#contenido-principal" className="saltar-contenido">
          Saltar al contenido principal
        </a>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(datosEstructurados),
          }}
        />

        <ToastProvider>
          <ConfirmDialogProvider>{children}</ConfirmDialogProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
