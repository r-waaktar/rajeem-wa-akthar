"use client";

import React, { useMemo, useState } from "react";
import {
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Star,
  Send,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/lib/store";
import { ComplaintStatus, ComplaintType } from "@/types/database";

const TYPE_LABELS: Record<ComplaintType, string> = {
  complaint: "شكوى",
  suggestion: "اقتراح",
  inquiry: "استفسار",
};

const STATUS_LABELS: Record<ComplaintStatus, string> = {
  new: "جديدة",
  in_progress: "قيد المعالجة",
  resolved: "تم الحل",
};

export default function AdminComplaintsPage() {
  const { db, permissions, replyToComplaint } = useStore();
  const [filterStatus, setFilterStatus] = useState<"all" | ComplaintStatus>("all");
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { status: ComplaintStatus; text: string }>
  >({});
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const filtered = useMemo(() => {
    if (filterStatus === "all") return db.complaints;
    return db.complaints.filter((c) => c.status === filterStatus);
  }, [db.complaints, filterStatus]);

  if (!permissions.manageComplaints) {
    return (
      <AdminShell title="الشكاوى والاقتراحات">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">
              إدارة شكاوى واقتراحات العملاء متاحة للمدير وموظف خدمة العملاء فقط.
            </p>
          </div>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="إدارة الشكاوى والاقتراحات والمراسلات"
      subtitle="استقبل رسائل وشكاوى العملاء، عالج المشكلة وأرسل الرد، وتابع تقييم مدى رضا العميل عن الحل"
    >
      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl border text-sm font-bold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 mb-6 flex flex-wrap gap-2">
        {[
          { id: "all", label: `الكل (${db.complaints.length})` },
          {
            id: "new",
            label: `جديدة (${db.complaints.filter((c) => c.status === "new").length})`,
          },
          {
            id: "in_progress",
            label: `قيد المعالجة (${
              db.complaints.filter((c) => c.status === "in_progress").length
            })`,
          },
          {
            id: "resolved",
            label: `تم الحل (${
              db.complaints.filter((c) => c.status === "resolved").length
            })`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterStatus(tab.id as "all" | ComplaintStatus)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              filterStatus === tab.id
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <div className="font-bold text-slate-700">لا توجد رسائل أو شكاوى في هذا القسم</div>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((cmp) => {
            const draft = replyDrafts[cmp.id] ?? {
              status: cmp.status === "new" ? "resolved" : cmp.status,
              text: cmp.staffReply ?? "",
            };

            return (
              <div
                key={cmp.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          cmp.type === "complaint"
                            ? "bg-rose-100 text-rose-800"
                            : cmp.type === "suggestion"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {TYPE_LABELS[cmp.type]}
                      </span>
                      <h2 className="font-extrabold text-slate-900">{cmp.subject}</h2>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          cmp.status === "new"
                            ? "bg-amber-100 text-amber-800"
                            : cmp.status === "in_progress"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {STATUS_LABELS[cmp.status]}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      العميل: <strong className="text-slate-800">{cmp.customerName}</strong> •
                      الجوال: <strong className="text-slate-800">{cmp.customerPhone}</strong> •{" "}
                      {new Date(cmp.createdAt).toLocaleString("ar-SA")}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 text-sm text-slate-800 leading-relaxed">
                  {cmp.message}
                </div>

                {/* Customer Satisfaction Rating if submitted */}
                {cmp.satisfactionRating && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-emerald-900">
                      <span>تقييم رضا العميل عن الحل:</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-500">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < (cmp.satisfactionRating ?? 0)
                                ? "fill-amber-400 text-amber-500"
                                : "text-slate-300"
                            }`}
                          />
                        ))}
                      </span>
                      <span>({cmp.satisfactionRating} / 5)</span>
                    </div>
                    {cmp.satisfactionComment && (
                      <div className="text-emerald-800">«{cmp.satisfactionComment}»</div>
                    )}
                  </div>
                )}

                {/* Staff Reply Box */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs font-bold text-slate-600">حالة المعالجة:</label>
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [cmp.id]: {
                            ...draft,
                            status: e.target.value as ComplaintStatus,
                          },
                        }))
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white"
                    >
                      <option value="in_progress">قيد المعالجة</option>
                      <option value="resolved">تم الحل (وإرسال تقييم الرضا للعميل)</option>
                    </select>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={draft.text}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [cmp.id]: { ...draft, text: e.target.value },
                        }))
                      }
                      placeholder="اكتب الرد وتفاصيل معالجة المشكلة للعميل..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const res = replyToComplaint(cmp.id, {
                          status: draft.status,
                          staffReply: draft.text,
                        });
                        if (!res.ok) {
                          setFeedback({ type: "err", text: res.error ?? "تعذر إرسال الرد" });
                        } else {
                          setFeedback({
                            type: "ok",
                            text: "تم إرسال الرد وتحديث حالة الشكوى بنجاح.",
                          });
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      إرسال الرد
                    </button>
                  </div>

                  {cmp.repliedBy && cmp.repliedAt && (
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      آخر رد بواسطة {cmp.repliedBy} في{" "}
                      {new Date(cmp.repliedAt).toLocaleString("ar-SA")}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}
