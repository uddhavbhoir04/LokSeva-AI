"use client";

import { Languages } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

// Simple Marathi / English switcher backed by LanguageContext
export default function LanguageToggle({ className = "" }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-teal-200/80 bg-white p-1 shadow-sm ${className}`}
      role="group"
      aria-label="Language switcher"
    >
      <Languages className="ml-2 mr-1 hidden h-4 w-4 text-brand-teal sm:block" />
      <button
        type="button"
        onClick={() => setLang("mr")}
        className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
          lang === "mr"
            ? "bg-brand-teal text-white shadow-sm"
            : "text-slate-600 hover:bg-teal-50 hover:text-brand-teal"
        }`}
      >
        मराठी
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
          lang === "en"
            ? "bg-brand-teal text-white shadow-sm"
            : "text-slate-600 hover:bg-teal-50 hover:text-brand-teal"
        }`}
      >
        EN
      </button>
    </div>
  );
}
