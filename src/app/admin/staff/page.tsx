"use client";

import React, { useState } from "react";
import { Shield, UserPlus, AlertTriangle, CheckCircle2 } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/lib/store";
import { ROLE_LABELS, StaffRole } from "@/types/database";

export default function StaffPermissionsPage() {
  const {
    db,
    activeStaff,
    permissions,
    addStaffUser,
    updateStaffRole,
    updateStaffPin,
    toggleStaffActive,
    updateRestaurantWhatsapp,
  } = useStore();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [role, setRole] = useState<StaffRole>("cashier");
  const [whatsappInput, setWhatsappInput] = useState(db.restaurantWhatsapp);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  if (!permissions.manageStaff) {
    return (
      <AdminShell title="الموظفين والصلاحيات">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">
              إدارة الموظفين والصلاحيات متاحة لحساب <strong>مدير النظام</strong> فقط.
            </p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addStaffUser({ fullName, email, role, pinCode });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error ?? "تعذر إضافة الموظف" });
      return;
    }
    setFullName("");
    setEmail("");
    setPinCode("");
    setRole("cashier");
    setFeedback({ type: "ok", text: "تمت إضافة الموظف وتحديد صلاحياته ورمز دخوله بنجاح." });
  };

  return (
    <AdminShell
      title="إدارة الموظفين والصلاحيات"
      subtitle="أضف موظفي المطعم وحدد صلاحيات كل موظف حسب طبيعة عمله"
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

      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleAddStaff}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-emerald-600" />
            إضافة موظف جديد
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              اسم الموظف
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثال: سارة العبدالله"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@rajeem.sa"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              رمز الدخول السري (4 أرقام أو أكثر)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value)}
              placeholder="مثال: 4455"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              الدور الوظيفي
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="admin">{ROLE_LABELS.admin}</option>
              <option value="cashier">{ROLE_LABELS.cashier}</option>
              <option value="kitchen">{ROLE_LABELS.kitchen}</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
          >
            إضافة الموظف
          </button>
        </form>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
              <Shield className="w-5 h-5 text-emerald-600" />
              قائمة الموظفين
            </h2>

            <div className="divide-y divide-slate-100">
              {db.staff.map((staff) => (
                <div
                  key={staff.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      {staff.fullName}
                      {staff.id === activeStaff.id && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          الحساب النشط
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{staff.email}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      defaultValue={staff.pinCode}
                      onBlur={(e) => {
                        if (e.target.value !== staff.pinCode) {
                          const res = updateStaffPin(staff.id, e.target.value);
                          if (!res.ok && res.error) setFeedback({ type: "err", text: res.error });
                          else setFeedback({ type: "ok", text: `تم تحديث رمز دخول ${staff.fullName}.` });
                        }
                      }}
                      title="رمز الدخول"
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-center bg-slate-50"
                    />
                    <select
                      value={staff.role}
                      onChange={(e) =>
                        updateStaffRole(staff.id, e.target.value as StaffRole)
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                    >
                      <option value="admin">{ROLE_LABELS.admin}</option>
                      <option value="cashier">{ROLE_LABELS.cashier}</option>
                      <option value="kitchen">{ROLE_LABELS.kitchen}</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        const res = toggleStaffActive(staff.id);
                        if (!res.ok && res.error) {
                          setFeedback({ type: "err", text: res.error });
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        staff.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {staff.isActive ? "نشط" : "معطل"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Restaurant WhatsApp Setting */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="font-bold text-slate-900 mb-2">رقم واتساب المطعم (لطلبات التجديد)</h2>
            <p className="text-xs text-slate-500 mb-3">
              يُستخدم هذا الرقم عندما يضغط العميل على زر «طلب تجديد عبر واتساب» في بوابة العملاء.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={whatsappInput}
                onChange={(e) => setWhatsappInput(e.target.value)}
                placeholder="966550000000"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => {
                  const res = updateRestaurantWhatsapp(whatsappInput);
                  if (!res.ok) setFeedback({ type: "err", text: res.error ?? "رقم غير صحيح" });
                  else setFeedback({ type: "ok", text: "تم حفظ رقم واتساب المطعم بنجاح." });
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                حفظ الرقم
              </button>
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
