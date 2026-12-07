/**
 * ZATCA Phase 1 TLV Base64 QR Generator (Saudi Zakat, Tax and Customs Authority)
 * Tags:
 * 1: Seller Name (UTF-8)
 * 2: VAT Registration Number (15 digits)
 * 3: Timestamp (ISO 8601)
 * 4: Invoice Total (with VAT)
 * 5: VAT Amount (15%)
 */

export interface ZatcaQrParams {
  sellerName: string;
  vatNumber: string;
  timestampIso: string;
  totalWithVat: number;
  vatAmount: number;
}

function encodeTlvField(tag: number, value: string): Uint8Array {
  const encoder = new TextEncoder();
  const valueBytes = encoder.encode(value);
  const result = new Uint8Array(2 + valueBytes.length);
  result[0] = tag;
  result[1] = valueBytes.length;
  result.set(valueBytes, 2);
  return result;
}

export function buildZatcaQrTlvBase64(params: ZatcaQrParams): string {
  const fields = [
    encodeTlvField(1, params.sellerName),
    encodeTlvField(2, params.vatNumber),
    encodeTlvField(3, params.timestampIso),
    encodeTlvField(4, params.totalWithVat.toFixed(2)),
    encodeTlvField(5, params.vatAmount.toFixed(2)),
  ];

  const totalLength = fields.reduce((acc, f) => acc + f.length, 0);
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const f of fields) {
    combined.set(f, offset);
    offset += f.length;
  }

  let binary = "";
  for (let i = 0; i < combined.length; i++) {
    binary += String.fromCharCode(combined[i]);
  }

  if (typeof btoa === "function") {
    return btoa(binary);
  }
  return Buffer.from(combined).toString("base64");
}

export function calculateVatBreakdown(totalInclusive: number, vatRate = 0.15) {
  const safeTotal = Math.max(0, Number(totalInclusive) || 0);
  const subtotal = Number((safeTotal / (1 + vatRate)).toFixed(2));
  const vatAmount = Number((safeTotal - subtotal).toFixed(2));
  return {
    subtotal,
    vatAmount,
    totalWithVat: Number(safeTotal.toFixed(2)),
  };
}
