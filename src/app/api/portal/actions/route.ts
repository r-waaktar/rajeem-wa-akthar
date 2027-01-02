import { NextResponse } from "next/server";
import { getCustomerSessionFromRequest } from "@/lib/server-auth";
import {
  buildCustomerScopedDb,
  getAuthoritativeDb,
  saveAuthoritativeDb,
} from "@/lib/server-db";
import { normalizeSaudiPhone, resolveCouponDiscount, sanitizeText } from "@/lib/validation";
import type {
  ComplaintType,
  CustomerComplaint,
  MealRequest,
  MealSelection,
  RenewalRequest,
} from "@/types/database";

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function POST(request: Request) {
  const session = getCustomerSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "انتهت جلستك أو لم تسجل الدخول. يرجى تسجيل الدخول أولاً." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action ?? "");
    const db = await getAuthoritativeDb();
    const customerId = session.customerId;
    const customer = db.customers.find((c) => c.id === customerId);
    if (!customer) {
      return NextResponse.json({ ok: false, error: "حساب العميل غير موجود." }, { status: 404 });
    }

    if (action === "request_meal") {
      const subscriptionId = String(body.subscriptionId ?? "");
      const mealId = String(body.mealId ?? "");
      const quantity = Math.max(1, Math.min(5, Number(body.quantity ?? 1)));

      const sub = db.subscriptions.find(
        (s) => s.id === subscriptionId && s.customerId === customerId
      );
      if (!sub || sub.status !== "active") {
        return NextResponse.json({ ok: false, error: "الاشتراك غير نشط حالياً." }, { status: 400 });
      }

      const quota = db.quotas.find(
        (q) => q.subscriptionId === subscriptionId && q.mealId === mealId
      );
      const meal = db.meals.find((m) => m.id === mealId);
      const mealName = meal?.name ?? "هذه الوجبة";
      if (!quota) {
        return NextResponse.json(
          { ok: false, error: `وجبة "${mealName}" غير مشمولة في هذا الاشتراك.` },
          { status: 400 }
        );
      }

      const pendingCount = db.mealRequests
        .filter(
          (r) =>
            r.subscriptionId === subscriptionId &&
            r.mealId === mealId &&
            r.status === "pending"
        )
        .reduce((acc, r) => acc + r.quantity, 0);

      if (quota.usedCount + pendingCount + quantity > quota.allowedCount) {
        return NextResponse.json(
          {
            ok: false,
            error: `تم الوصول للحد المسموح لوجبة "${mealName}" (المستهلك: ${quota.usedCount}، قيد الانتظار: ${pendingCount}، المسموح: ${quota.allowedCount}).`,
          },
          { status: 400 }
        );
      }

      const selectedOption = sanitizeText(body.selectedOption, 60) || undefined;
      const req: MealRequest = {
        id: makeId("req"),
        subscriptionId,
        customerId,
        mealId,
        quantity,
        selectedOption,
        status: "pending",
        requestedAt: new Date().toISOString(),
      };

      const saved = await saveAuthoritativeDb({
        ...db,
        mealRequests: [req, ...db.mealRequests],
      });

      return NextResponse.json({
        ok: true,
        data: req,
        db: buildCustomerScopedDb(saved, customerId),
      });
    }

    if (action === "request_renewal") {
      const packageId = String(body.packageId ?? "");
      const existingPending = db.renewalRequests.find(
        (r) => r.customerId === customerId && r.status === "pending"
      );
      if (existingPending) {
        return NextResponse.json(
          {
            ok: false,
            error: `لديك طلب تجديد قيد المراجعة بالفعل (${existingPending.packageName}). يرجى انتظار تأكيد السداد من الموظف.`,
          },
          { status: 409 }
        );
      }

      const pkg = db.packages.find((p) => p.id === packageId && p.isActive);
      if (!pkg) {
        return NextResponse.json(
          { ok: false, error: "الباقة المختارة غير متاحة حالياً." },
          { status: 400 }
        );
      }

      const couponRes = resolveCouponDiscount(db.promotions, body.couponCode, pkg.price);
      if (!couponRes.ok) {
        return NextResponse.json({ ok: false, error: couponRes.error }, { status: 400 });
      }

      const onlinePayment = (body.onlinePayment ?? {}) as {
        ref?: string;
        method?: string;
        paidAmount?: number;
      };

      const req: RenewalRequest = {
        id: makeId("ren"),
        customerId,
        packageId: pkg.id,
        packageName: pkg.name,
        price: pkg.price,
        discountedPrice: couponRes.couponCode ? couponRes.discountedPrice : undefined,
        discountAmount: couponRes.discountAmount > 0 ? couponRes.discountAmount : undefined,
        discountLabel: couponRes.discountLabel,
        couponCode: couponRes.couponCode,
        durationDays: pkg.durationDays,
        onlinePaymentRef: sanitizeText(onlinePayment.ref, 60) || undefined,
        onlinePaymentMethod: sanitizeText(onlinePayment.method, 60) || undefined,
        onlinePaidAmount:
          typeof onlinePayment.paidAmount === "number" ? onlinePayment.paidAmount : undefined,
        status: "pending",
        requestedAt: new Date().toISOString(),
      };

      const saved = await saveAuthoritativeDb({
        ...db,
        renewalRequests: [req, ...db.renewalRequests],
      });

      return NextResponse.json({
        ok: true,
        data: req,
        db: buildCustomerScopedDb(saved, customerId),
      });
    }

    if (action === "gift_meal") {
      const senderSubscriptionId = String(body.senderSubscriptionId ?? "");
      const mealId = String(body.mealId ?? "");
      const friendRaw = sanitizeText(body.friendIdentifier, 40);
      if (!friendRaw) {
        return NextResponse.json(
          { ok: false, error: "يرجى إدخال رقم جوال أو هوية الصديق المشترك." },
          { status: 400 }
        );
      }

      const friendPhoneNorm = normalizeSaudiPhone(friendRaw);
      const friend = db.customers.find(
        (c) =>
          c.id !== customerId &&
          (c.phone === friendRaw ||
            c.phone === friendPhoneNorm ||
            c.nationalId === friendRaw)
      );
      if (!friend) {
        return NextResponse.json(
          { ok: false, error: "لم يتم العثور على صديق مشترك بهذا الرقم في النظام." },
          { status: 404 }
        );
      }

      const friendActiveSub = db.subscriptions.find(
        (s) => s.customerId === friend.id && s.status === "active"
      );
      if (!friendActiveSub) {
        return NextResponse.json(
          { ok: false, error: `الصديق (${friend.fullName}) ليس لديه اشتراك نشط حالياً.` },
          { status: 400 }
        );
      }

      const senderSub = db.subscriptions.find(
        (s) => s.id === senderSubscriptionId && s.customerId === customerId && s.status === "active"
      );
      if (!senderSub) {
        return NextResponse.json({ ok: false, error: "لا يوجد اشتراك نشط للإهداء." }, { status: 400 });
      }

      const senderQuota = db.quotas.find(
        (q) => q.subscriptionId === senderSubscriptionId && q.mealId === mealId
      );
      const meal = db.meals.find((m) => m.id === mealId);
      const pendingCount = db.mealRequests
        .filter(
          (r) =>
            r.subscriptionId === senderSubscriptionId &&
            r.mealId === mealId &&
            r.status === "pending"
        )
        .reduce((acc, r) => acc + r.quantity, 0);

      if (!senderQuota || senderQuota.usedCount + pendingCount + 1 > senderQuota.allowedCount) {
        return NextResponse.json(
          { ok: false, error: "رصيدك المتاح من هذه الوجبة غير كافٍ للإهداء." },
          { status: 400 }
        );
      }

      const existingFriendQuota = db.quotas.find(
        (q) => q.subscriptionId === friendActiveSub.id && q.mealId === mealId
      );

      const deliveryRaw = body.delivery as
        | { deliveryType?: string; deliveryAddress?: string; deliveryNotes?: string }
        | undefined;
      const hasDelivery =
        deliveryRaw &&
        (deliveryRaw.deliveryType === "internal" || deliveryRaw.deliveryType === "external");

      if (hasDelivery && !sanitizeText(deliveryRaw.deliveryAddress, 200)) {
        return NextResponse.json(
          { ok: false, error: "يرجى إدخال عنوان التوصيل للهدية." },
          { status: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      const senderLog: MealSelection = {
        id: makeId("sel"),
        subscriptionId: senderSubscriptionId,
        mealId,
        quantity: 1,
        actionType: "gift_out",
        selectedAt: nowIso,
        recordedBy: `إهداء لصديق (${friend.fullName})`,
        notes: `تم إهداء وجبة ${meal?.name ?? ""} إلى ${friend.fullName}${
          hasDelivery
            ? ` — توصيل (${deliveryRaw.deliveryType === "internal" ? "سيارة المحل" : "توصيل خارجي"})`
            : ""
        }`,
      };
      const recipientLog: MealSelection = {
        id: makeId("sel"),
        subscriptionId: friendActiveSub.id,
        mealId,
        quantity: 1,
        actionType: "gift_in",
        selectedAt: nowIso,
        recordedBy: `هدية من (${customer.fullName})`,
        notes: `هدية وجبة ${meal?.name ?? ""} من ${customer.fullName}`,
      };

      let giftDeliveryOrder: import("@/types/database").DeliveryOrder | undefined;
      if (hasDelivery) {
        const dType = deliveryRaw.deliveryType as "internal" | "external";
        const internalDrv =
          dType === "internal"
            ? db.staff.find((s) => s.isActive && s.role === "driver")
            : undefined;
        const externalDrv =
          dType === "external"
            ? (db.externalDrivers ?? []).find((d) => d.isActive)
            : undefined;
        const existingNums = (db.deliveryOrders ?? []).map((o) => o.orderNumber);
        let maxN = 1000;
        for (const num of existingNums) {
          const m = num.match(/(\d+)$/);
          if (m && Number(m[1]) > maxN) maxN = Number(m[1]);
        }
        giftDeliveryOrder = {
          id: makeId("dlv"),
          orderNumber: `DLV-${maxN + 1}`,
          sourceType: "subscription_meal",
          sourceId: recipientLog.id,
          customerId: friend.id,
          customerName: friend.fullName,
          customerPhone: friend.phone,
          deliveryAddress: sanitizeText(deliveryRaw.deliveryAddress, 200),
          itemsSummary: `هدية: ${meal?.name ?? "وجبة"} (من ${customer.fullName})`,
          deliveryType: dType,
          internalDriverId: internalDrv?.id,
          internalDriverName: internalDrv?.fullName,
          vehiclePlate: dType === "internal" ? "سيارة المطعم" : undefined,
          externalDriverId: externalDrv?.id,
          externalDriverName: externalDrv?.name,
          externalDriverFee:
            dType === "external" ? externalDrv?.defaultFeePerOrder ?? 15 : 0,
          status: "pending",
          deliveryNotes: sanitizeText(deliveryRaw.deliveryNotes, 200) || undefined,
          createdBy: customer.fullName,
          createdAt: nowIso,
        };
      }

      const saved = await saveAuthoritativeDb({
        ...db,
        quotas: existingFriendQuota
          ? db.quotas.map((q) => {
              if (q.id === senderQuota.id) return { ...q, usedCount: q.usedCount + 1 };
              if (q.id === existingFriendQuota.id)
                return { ...q, allowedCount: q.allowedCount + 1 };
              return q;
            })
          : [
              ...db.quotas.map((q) =>
                q.id === senderQuota.id ? { ...q, usedCount: q.usedCount + 1 } : q
              ),
              {
                id: makeId("q"),
                subscriptionId: friendActiveSub.id,
                mealId,
                allowedCount: 1,
                usedCount: 0,
                weightGrams: senderQuota.weightGrams,
              },
            ],
        subscriptions: db.subscriptions.map((s) =>
          s.id === friendActiveSub.id ? { ...s, totalMeals: s.totalMeals + 1 } : s
        ),
        selections: [senderLog, recipientLog, ...db.selections],
        deliveryOrders: giftDeliveryOrder
          ? [giftDeliveryOrder, ...(db.deliveryOrders ?? [])]
          : db.deliveryOrders ?? [],
      });

      return NextResponse.json({
        ok: true,
        db: buildCustomerScopedDb(saved, customerId),
      });
    }

    if (action === "submit_complaint") {
      const subject = sanitizeText(body.subject, 120);
      const message = sanitizeText(body.message, 1000);
      const typeRaw = String(body.type ?? "complaint");
      const type: ComplaintType =
        typeRaw === "suggestion" || typeRaw === "inquiry" ? typeRaw : "complaint";

      if (!subject || !message) {
        return NextResponse.json(
          { ok: false, error: "يرجى إدخال عنوان الموضوع وتفاصيل الرسالة." },
          { status: 400 }
        );
      }

      const newComplaint: CustomerComplaint = {
        id: makeId("cmp"),
        customerId,
        customerName: customer.fullName,
        customerPhone: customer.phone,
        type,
        subject,
        message,
        status: "new",
        createdAt: new Date().toISOString(),
      };

      const saved = await saveAuthoritativeDb({
        ...db,
        complaints: [newComplaint, ...db.complaints],
      });

      return NextResponse.json({
        ok: true,
        data: newComplaint,
        db: buildCustomerScopedDb(saved, customerId),
      });
    }

    if (action === "rate_complaint") {
      const complaintId = String(body.complaintId ?? "");
      const rating = Number(body.rating ?? 0);
      const comment = sanitizeText(body.comment, 300);

      if (rating < 1 || rating > 5) {
        return NextResponse.json(
          { ok: false, error: "يرجى اختيار تقييم من 1 إلى 5 نجوم." },
          { status: 400 }
        );
      }

      const existing = db.complaints.find(
        (c) => c.id === complaintId && c.customerId === customerId
      );
      if (!existing) {
        return NextResponse.json({ ok: false, error: "الشكوى غير موجودة." }, { status: 404 });
      }

      const saved = await saveAuthoritativeDb({
        ...db,
        complaints: db.complaints.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                satisfactionRating: rating,
                satisfactionComment: comment || undefined,
                ratedAt: new Date().toISOString(),
              }
            : c
        ),
      });

      return NextResponse.json({
        ok: true,
        db: buildCustomerScopedDb(saved, customerId),
      });
    }

    return NextResponse.json({ ok: false, error: "إجراء غير مدعوم." }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/portal/actions] Error:", err);
    return NextResponse.json(
      { ok: false, error: "تعذر تنفيذ العملية." },
      { status: 500 }
    );
  }
}
