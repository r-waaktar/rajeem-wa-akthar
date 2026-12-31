"use client";

import React, { useState } from "react";
import { Shield, UserPlus, AlertTriangle, CheckCircle2, KeyRound, History, Edit3, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { useStore } from "@/lib/store";
import { ROLE_LABELS, StaffRole } from "@/types/database";

export default function StaffPermissionsPage() {
  const {
    db,
    activeStaff,
    permissions,
    addStaffUser,
    updateStaffUser,
    deleteStaffUser,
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
  const [pinModalStaff, setPinModalStaff] = useState<{ id: string; fullName: string } | null>(null);
  const [newPinInput, setNewPinInput] = useState("");
  const [showPinText, setShowPinText] = useState(true);
  const [pinSaving, setPinSaving] = useState(false);
  const [editStaffTarget, setEditStaffTarget] = useState<{
    id: string;
    fullName: string;
    email: string;
    role: StaffRole;
  } | null>(null);
  const [deleteStaffTarget, setDeleteStaffTarget] = useState<{
    id: string;
    fullName: string;
  } | null>(null);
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
              <option value="driver">{ROLE_LABELS.driver}</option>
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
                    <button
                      type="button"
                      onClick={() => {
                        setNewPinInput("");
                        setPinModalStaff({ id: staff.id, fullName: staff.fullName });
                      }}
                      className="min-h-10 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                      تعيين رمز جديد
                    </button>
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
                      <option value="driver">{ROLE_LABELS.driver}</option>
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

                    <button
                      type="button"
                      onClick={() =>
                        setEditStaffTarget({
                          id: staff.id,
                          fullName: staff.fullName,
                          email: staff.email,
                          role: staff.role,
                        })
                      }
                      title="تعديل بيانات المستخدم"
                      aria-label={`تعديل ${staff.fullName}`}
                      className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 hover:text-emerald-700 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setDeleteStaffTarget({
                          id: staff.id,
                          fullName: staff.fullName,
                        })
                      }
                      title="حذف المستخدم"
                      aria-label={`حذف ${staff.fullName}`}
                      className="p-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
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

          {/* Audit Log */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
              <History className="w-5 h-5 text-emerald-600" />
              سجل التدقيق الأمني والعمليات الحساسة
            </h2>
            {(!db.auditLogs || db.auditLogs.length === 0) ? (
              <p className="text-xs text-slate-500">لا توجد سجلات تدقيق مسجلة بعد.</p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {db.auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-800">{log.summary}</div>
                      <div className="text-slate-500">
                        بواسطة: {log.actorName} ({log.action})
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(log.createdAt).toLocaleString("ar-SA")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <AccessibleModal
        open={Boolean(pinModalStaff)}
        onClose={() => setPinModalStaff(null)}
        title={`إعادة تعيين الرمز السري — ${pinModalStaff?.fullName ?? ""}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!pinModalStaff) return;
            setPinSaving(true);
            try {
              const res = await updateStaffPin(pinModalStaff.id, newPinInput);
              if (!res.ok) {
                setFeedback({ type: "err", text: res.error ?? "تعذر تحديث الرمز." });
              } else {
                setFeedback({
                  type: "ok",
                  text: `تم تحديث الرمز السري للموظف ${pinModalStaff.fullName} وتجزئته بأمان.`,
                });
                setPinModalStaff(null);
                setNewPinInput("");
              }
            } finally {
              setPinSaving(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="reset-staff-pin" className="block text-xs font-semibold text-slate-700">
                الرمز السري الجديد (4 إلى 12 رقماً)
              </label>
              <button
                type="button"
                onClick={() => setShowPinText((v) => !v)}
                className="text-[11px] font-bold text-emerald-700 hover:underline"
              >
                {showPinText ? "إخفاء الرمز" : "إظهار الرمز"}
              </button>
            </div>
            <input
              id="reset-staff-pin"
              name="staff_pin_manual_entry"
              type={showPinText ? "text" : "password"}
              inputMode="numeric"
              required
              autoFocus
              minLength={4}
              maxLength={12}
              autoComplete="off"
              data-lpignore="true"
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value.replace(/[^\d]/g, ""))}
              placeholder="اكتب الرمز الجديد يدوياً"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-center tracking-widest font-bold text-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setPinModalStaff(null)}
              className="min-h-11 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={pinSaving}
              className="min-h-11 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
            >
              {pinSaving ? "جاري الحفظ..." : "حفظ الرمز الجديد"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      <AccessibleModal
        open={Boolean(editStaffTarget)}
        onClose={() => setEditStaffTarget(null)}
        title="تعديل بيانات المستخدم"
      >
        {editStaffTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = updateStaffUser(editStaffTarget.id, {
                fullName: editStaffTarget.fullName,
                email: editStaffTarget.email,
                role: editStaffTarget.role,
              });
              if (!res.ok) {
                setFeedback({ type: "err", text: res.error ?? "تعذر التحديث." });
                return;
              }
              setEditStaffTarget(null);
              setFeedback({ type: "ok", text: "تم تحديث بيانات المستخدم بنجاح." });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-semibold text-slate-600 mb-1">اسم الموظف *</label>
              <input
                type="text"
                required
                value={editStaffTarget.fullName}
                onChange={(e) =>
                  setEditStaffTarget((f) => (f ? { ...f, fullName: e.target.value } : null))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">البريد الإلكتروني</label>
              <input
                type="email"
                value={editStaffTarget.email}
                onChange={(e) =>
                  setEditStaffTarget((f) => (f ? { ...f, email: e.target.value } : null))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">الدور الوظيفي</label>
              <select
                value={editStaffTarget.role}
                onChange={(e) =>
                  setEditStaffTarget((f) =>
                    f ? { ...f, role: e.target.value as StaffRole } : null
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
              >
                <option value="admin">{ROLE_LABELS.admin}</option>
                <option value="cashier">{ROLE_LABELS.cashier}</option>
                <option value="kitchen">{ROLE_LABELS.kitchen}</option>
                <option value="driver">{ROLE_LABELS.driver}</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditStaffTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        )}
      </AccessibleModal>

      <AccessibleModal
        open={Boolean(deleteStaffTarget)}
        onClose={() => setDeleteStaffTarget(null)}
        title="تأكيد حذف المستخدم"
      >
        {deleteStaffTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-slate-700">
              هل أنت متأكد من حذف حساب الموظف <strong>«{deleteStaffTarget.fullName}»</strong>؟
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteStaffTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = deleteStaffUser(deleteStaffTarget.id);
                  setDeleteStaffTarget(null);
                  if (!res.ok) setFeedback({ type: "err", text: res.error ?? "تعذر الحذف." });
                  else setFeedback({ type: "ok", text: `تم حذف المستخدم "${deleteStaffTarget.fullName}".` });
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        )}
      </AccessibleModal>
    </AdminShell>
  );
}
