// One short Urdu summary of a bill and of a month plan, for readers who don't read English.
// The numbers are the ones tariff.js and plan.js worked out; nothing is calculated here.

const GROUPS = { lifeline: "لائف لائن", protected: "پروٹیکٹڈ", unprotected: "نان پروٹیکٹڈ" };

/**
 * Keep a number or rupee amount left to right inside Urdu text.
 *
 * :param value: The number or text.
 * :return: The value wrapped in left-to-right marks.
 */
function ltr(value) {
  return `\u2066${value}\u2069`;
}

/**
 * The bill check in Urdu.
 *
 * :param bill: A computeBill result.
 * :param limit: A checkSlabLimit result.
 * :return: Two to four short sentences.
 */
export function billInUrdu(bill, limit) {
  const lines = [`ٹیکس سے پہلے بنیادی بل ${ltr(bill.totalText)} ہے۔ کیٹیگری: ${GROUPS[bill.group]}۔`];
  if (bill.losesProtection) {
    lines.push(`یہ مہینہ ${ltr(200)} یونٹ سے اوپر ہے، اس لیے پروٹیکٹڈ درجہ ختم ہو جاتا ہے۔`);
  }
  if (limit.unitsLeft === null) {
    lines.push("یہ مہینہ سب سے اوپر والی سلیب میں ہے۔");
  } else {
    lines.push(`اس سلیب میں ${ltr(limit.unitsLeft)} یونٹ باقی ہیں۔ اس کے بعد ایک یونٹ بھی زیادہ ہوا تو بل ${ltr(limit.jumpText)} بڑھ جائے گا۔`);
  }
  if (limit.protectedCliff) {
    lines.push(`${ltr(200)} یونٹ سے اوپر جانے پر اگلے ${ltr(6)} مہینوں کے بل بھی تقریباً ${ltr(limit.protectedCliff.extraText)} زیادہ ہوں گے۔`);
  }
  return lines.join(" ");
}

/**
 * The month plan in Urdu.
 *
 * :param plan: A planMonth result with ok true.
 * :return: One to three short sentences.
 */
export function planInUrdu(plan) {
  const lines = [`اس رفتار سے مہینہ ${ltr(plan.projectedUnits)} یونٹ پر ختم ہوگا۔`];
  if (plan.target === null || plan.unitsPerDayToStayUnder === null) {
    return lines.join(" ");
  }
  if (plan.staysUnderAtThisPace) {
    lines.push(`آپ ${ltr(plan.target)} یونٹ سے نیچے رہیں گے۔`);
  } else {
    lines.push(`${ltr(plan.target)} یونٹ کے اندر رہنے کے لیے روزانہ ${ltr(plan.unitsPerDayToStayUnder)} یونٹ سے زیادہ استعمال نہ کریں۔ اس سے اس بل میں تقریباً ${ltr(plan.savingText)} بچیں گے۔`);
  }
  return lines.join(" ");
}
