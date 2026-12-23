"use client";

import { createContext, useContext, useEffect, useState } from "react";
import mrTranslations from "@/translations/mr.json";
import enTranslations from "@/translations/en.json";

const TRANSLATIONS = {
  mr: mrTranslations,
  en: enTranslations,
};

const LanguageContext = createContext({
  lang: "mr",
  setLang: () => {},
  toggleLanguage: () => {},
  t: () => "",
});

function getNestedValue(obj, path) {
  return path.split(".").reduce((acc, part) => {
    if (acc && Object.prototype.hasOwnProperty.call(acc, part)) {
      return acc[part];
    }
    return undefined;
  }, obj);
}

// Replaces {name} placeholders cleanly
function interpolate(template, params) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_match, key) =>
    params[key] !== undefined && params[key] !== null ? String(params[key]) : ""
  );
}

export function LanguageProvider({ children }) {
  // Marathi is the default language
  const [lang, setLang] = useState("mr");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("lokseva_lang");
      if (saved === "mr" || saved === "en") {
        setLang(saved);
      }
    } catch (_error) {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem("lokseva_lang", lang);
    } catch (_error) {
      // Ignore storage errors
    }
  }, [lang]);

  function toggleLanguage() {
    setLang((prev) => (prev === "mr" ? "en" : "mr"));
  }

  function t(key, params) {
    const value = getNestedValue(TRANSLATIONS[lang], key);
    if (typeof value === "string") return interpolate(value, params);
    const fallback = getNestedValue(TRANSLATIONS.mr, key);
    return typeof fallback === "string" ? interpolate(fallback, params) : key;
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
