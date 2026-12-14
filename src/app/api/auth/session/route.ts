import { NextResponse } from "next/server";
import {
  getCustomerSessionFromRequest,
  getStaffSessionFromRequest,
} from "@/lib/server-auth";

export async function GET(request: Request) {
  const staff = getStaffSessionFromRequest(request);
  const customer = getCustomerSessionFromRequest(request);

  return NextResponse.json(
    {
      staff: staff
        ? { id: staff.staffId, role: staff.role, fullName: staff.fullName }
        : null,
      customer: customer ? { id: customer.customerId } : null,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
