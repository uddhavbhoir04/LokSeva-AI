"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import AiAssistPanel from "@/components/ai/AiAssistPanel";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { fetchApplications } from "@/lib/api";

export default function AiAssistantPage() {
  const { token } = useAuth();
  const { lang } = useLanguage();

  const [apps, setApps] = useState([]);
  const [selectedAppId, setSelectedAppId] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetchApplications(token, { page: 1, limit: 50 })
      .then((res) => {
        const list = res.data || [];
        setApps(list);
        if (list.length > 0) setSelectedAppId(String(list[0].id));
      })
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "mr" ? "AI सहाय्यक" : "AI Assistant"}
        subtitle={
          lang === "mr"
            ? "अर्जाची निवड करा आणि Gemini AI (किंवा नियम-आधारित फॉलबॅक) विश्लेषण पहा."
            : "Select an application to run stage-aware Gemini AI analysis (with rule-based fallback)."
        }
        action={
          <div className="min-w-[260px]">
            <select
              value={selectedAppId}
              onChange={(e) => setSelectedAppId(e.target.value)}
              disabled={loading}
              className="min-h-[44px] w-full rounded-xl border border-teal-200 bg-white px-3.5 text-sm font-semibold text-slate-800"
            >
              {apps.length === 0 && (
                <option value="">
                  {lang === "mr" ? "अर्ज उपलब्ध नाहीत" : "No applications"}
                </option>
              )}
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.applicationNumber} —{" "}
                  {lang === "mr" ? a.applicantNameMr : a.applicantNameEn}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {loading ? (
        <Card>
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
          </div>
        </Card>
      ) : selectedAppId ? (
        <AiAssistPanel applicationId={Number(selectedAppId)} />
      ) : (
        <Card>
          <p className="text-center text-sm text-slate-600">
            {lang === "mr"
              ? "विश्लेषणासाठी कोणताही अर्ज उपलब्ध नाही."
              : "No applications available in your office yet."}
          </p>
        </Card>
      )}
    </div>
  );
}
