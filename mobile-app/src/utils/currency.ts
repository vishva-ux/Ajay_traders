import Decimal from "decimal.js";
import type { CartItem, TaxType } from "@/src/types";

export function formatINR(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "₹0.00";
  const dec = new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const isNeg = dec.isNegative();
  const absStr = dec.abs().toFixed(2);
  const [intPart, fracPart] = absStr.split(".");
  let formattedInt = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    formattedInt = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree;
  }
  return `${isNeg ? "-" : ""}₹${formattedInt}.${fracPart}`;
}

export interface BillCalculation {
  subtotal: number;
  totalQuantity: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOffAmount: number;
  grandTotal: number;
  amountInWords: string;
}

export function calculateBillTotals(
  items: CartItem[],
  gstRate: number,
  taxType: TaxType,
  roundOffEnabled: boolean
): BillCalculation {
  let subtotalDec = new Decimal(0);
  let totalQuantity = 0;

  for (const item of items) {
    const lineAmount = new Decimal(item.rate || 0)
      .times(item.quantity || 0)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    subtotalDec = subtotalDec.plus(lineAmount);
    totalQuantity += item.quantity || 0;
  }

  const gstDec = new Decimal(gstRate || 0);
  let cgstDec = new Decimal(0);
  let sgstDec = new Decimal(0);
  let igstDec = new Decimal(0);

  if (taxType === "IGST") {
    igstDec = subtotalDec.times(gstDec).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  } else {
    const halfRate = gstDec.div(2);
    cgstDec = subtotalDec.times(halfRate).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    sgstDec = subtotalDec.times(halfRate).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  const rawTotal = subtotalDec.plus(cgstDec).plus(sgstDec).plus(igstDec);
  let grandTotalDec = rawTotal;
  let roundOffDec = new Decimal(0);

  if (roundOffEnabled) {
    grandTotalDec = rawTotal.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    roundOffDec = grandTotalDec.minus(rawTotal).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }

  const grandTotal = grandTotalDec.toNumber();
  return {
    subtotal: subtotalDec.toNumber(),
    totalQuantity,
    cgstAmount: cgstDec.toNumber(),
    sgstAmount: sgstDec.toNumber(),
    igstAmount: igstDec.toNumber(),
    roundOffAmount: roundOffDec.toNumber(),
    grandTotal,
    amountInWords: numberToIndianWords(grandTotal),
  };
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? " " + ONES[o] : ""}`.trim();
}

function intToIndianWords(num: number): string {
  if (num === 0) return "Zero";
  let n = Math.floor(num);
  const parts: string[] = [];

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  if (crore > 0) parts.push(`${intToIndianWords(crore)} Crore`);

  const lakh = Math.floor(n / 100000);
  n %= 100000;
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);

  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);

  const hundred = Math.floor(n / 100);
  n %= 100;
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);

  if (n > 0) parts.push(twoDigitsToWords(n));

  return parts.join(" ").trim();
}

export function numberToIndianWords(amount: number): string {
  const dec = new Decimal(amount || 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const rupees = Math.floor(dec.toNumber());
  const paise = Math.round((dec.toNumber() - rupees) * 100);
  const rupeeWords = intToIndianWords(rupees);
  if (paise > 0) {
    return `INR ${rupeeWords} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `INR ${rupeeWords} Only`;
}
