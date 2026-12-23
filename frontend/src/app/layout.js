import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import { LanguageProvider } from "@/context/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

// Load Noto Sans Devanagari for crisp Marathi typography
const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

// Load Inter for clean English typography and numerals
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata = {
  title: "लोकसेवा AI — LokSeva AI (Demo)",
  description:
    "Independent demonstration application for Marathi-first income certificate workflows in Maharashtra. Not an official government portal.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="mr"
      className={`${notoDevanagari.variable} ${inter.variable}`}
    >
      <body className="font-sans antialiased text-slate-900">
        <LanguageProvider>
          <AuthProvider>{children}</AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
