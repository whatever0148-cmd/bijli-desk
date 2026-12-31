// The FCA and QTA NEPRA notified for each bill month, back to the first full month of the
// base tariff in tariff.js. Pure data and look-ups, no page access.
//
// Until November 2026 a bill carried the monthly FCA of two months before, on the units billed
// in that earlier month. From December 2026 the forward-looking FFCA is charged on the bill
// month's own units. The QTA is always on the bill month's own units.
//
// Never add a month without NEPRA's notification or two reports that agree. A month that is
// not here is refused, never counted as zero.

const KE = "https://ke.com.pk/wp-content/uploads/2026";
const NEPRA = "https://nepra.org.pk/tariff/Tariff";

const QTA_MAR = { perUnit: 0.3504, source: "NEPRA S.R.O. 459(I)/2026, 6 March 2026", url: `${KE}/03/SRO-459-XWDISCOs-2nd-QTR-FY-2025-26-06-03-2026.pdf` };
const QTA_JUN = { perUnit: -1.9857, source: "NEPRA S.R.O. 953(I)/2026, 8 June 2026", url: `${KE}/06/SRO-953I2026-Notification-regarding-1st-Quarter-CY-2026-XW-DISCOs-08.06.2026.pdf` };
const QTA_SEP = { perUnit: 0.5194, source: "NEPRA S.R.O. 1501(I)/2026, 7 September 2026, as reported by The Express Tribune, Dawn and Business Recorder", url: "https://tribune.com.pk/story/2627984/nepra-increases-power-cost-by-52-paisas-per-unit" };
const QTA_DEC = { perUnit: 1.1948, source: "NEPRA S.R.O. 2356(I)/2026, 9 December 2026", url: `${NEPRA}/Notifications/2026/12%20Dec/SRO%202356(I)-2026%20Dated%2009-12-2026.pdf` };
const FFCA_DEC = { perUnit: 2.86, unitsOf: null, source: "NEPRA S.R.O. 2353(I)/2026, 8 December 2026, order 33(i)", url: `${NEPRA}/Notifications/2026/12%20Dec/SRO2353(I)2026%20FFCA%20XWDISCOs%20Oct-2026%20to%20Dec-2026%20Dated%2008-12-2026.PDF` };

/**
 * One entry a bill month. fca.unitsOf is the month whose units the FCA is charged on, or null
 * for the bill month's own. fca.exempt lists the groups the order leaves out; no QTA order
 * charges lifeline.
 */
const MONTHS = {
  "2026-03": { fca: { perUnit: 1.6274, unitsOf: "2026-01", exempt: ["lifeline"], source: "NEPRA S.R.O. 444(I)/2026, 4 March 2026", url: `${KE}/03/FCA-Decision-XWDISCOs-Jan-26.pdf` }, qta: QTA_MAR },
  "2026-04": { fca: { perUnit: 1.4235, unitsOf: "2026-02", exempt: ["lifeline"], source: "NEPRA decision of 8 April 2026 on the February 2026 FCA", url: `${KE}/04/FCA-Decision-XWDISCOs-Feb-2026.pdf` }, qta: QTA_MAR },
  "2026-05": { fca: { perUnit: -0.0102, unitsOf: "2026-03", exempt: ["lifeline", "protected"], source: "NEPRA S.R.O. 801(I)/2026, 5 May 2026, and its review of 7 May 2026, which left out protected consumers", url: `${KE}/05/Review-Decision-of-FCA-for-XWDISCOs-March-2026.pdf` }, qta: QTA_MAR },
  "2026-06": { fca: { perUnit: 1.1907, unitsOf: "2026-04", exempt: ["lifeline"], source: "NEPRA S.R.O. 919(I)/2026, 4 June 2026", url: `${KE}/06/XWDISCOs-FCA-Decision-Apr-2026.pdf` }, qta: QTA_JUN },
  "2026-07": { fca: { perUnit: 0.3364, unitsOf: "2026-05", exempt: ["lifeline"], source: "NEPRA's notification of 8 July 2026, as reported by Dawn and Profit", url: "https://www.dawn.com/news/2013988" }, qta: QTA_JUN },
  "2026-08": { fca: { perUnit: 0.7503, unitsOf: "2026-06", exempt: ["lifeline"], source: "NEPRA S.R.O. 1336(I)/2026, 7 August 2026", url: `${NEPRA}/Ex-WAPDA%20DISCOS/2026/TRF-100%20XWDISCOS%20FCA%20JUN%202026%2007-08-2026%2017536-54.pdf` }, qta: QTA_JUN },
  "2026-09": { fca: { perUnit: 2.0581, unitsOf: "2026-07", exempt: ["lifeline"], source: "NEPRA S.R.O. 1499(I)/2026, 4 September 2026", url: `${KE}/09/XWDISCOs-FCA-Decision-Jul-2026.pdf` }, qta: QTA_SEP },
  "2026-10": { fca: { perUnit: 1.1086, unitsOf: "2026-08", exempt: ["lifeline"], source: "NEPRA S.R.O. 1754(I)/2026, 7 October 2026", url: `${NEPRA}/Ex-WAPDA%20DISCOS/2026/D-20276-94%20Decision%20FCA%20for%20XW-DISCOs%20August%202026%2007.10.2026.PDF` }, qta: QTA_SEP },
  "2026-11": { fca: { perUnit: 2.3673, unitsOf: "2026-09", exempt: ["lifeline"], source: "NEPRA S.R.O. 2094(I)/2026, 7 November 2026, as reported by PkRevenue and The Express Tribune", url: "https://pkrevenue.com/nepra-electricity-tariff-increase-november-2026/" }, qta: QTA_SEP },
  "2026-12": { fca: { ...FFCA_DEC, exempt: [] }, qta: QTA_DEC },
  "2027-01": { fca: { ...FFCA_DEC, exempt: [] }, qta: QTA_DEC },
  "2027-02": { fca: { ...FFCA_DEC, exempt: [] }, qta: QTA_DEC },
};

export const ADJUSTMENTS_CHECKED_ON = "2026-12-30";
export const FIRST_BILL_MONTH = "2026-03";
const NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const RESET_NOTE = `NEPRA resets the base tariff once a year, and the 2027 reset was due in January 2027 but not notified when Bijli Desk last checked (${ADJUSTMENTS_CHECKED_ON}). Compare the rate per unit with the bill.`;

/**
 * Write a month in words.
 *
 * :param month: "YYYY-MM".
 * :return: Text such as "October 2026".
 */
export function monthName(month) {
  return `${NAMES[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
}

/**
 * Check a bill month, and what it needs, before a bill is worked out for it.
 *
 * :param input: The details, as computeBill takes them, with billMonth.
 * :return: {ok: true} or {ok: false, reason, field}.
 */
export function checkBillMonth(input) {
  const month = input.billMonth;
  if (typeof month !== "string" || !/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) {
    return { ok: false, reason: "Give the bill month as YYYY-MM, such as 2026-12.", field: "billMonth" };
  }
  if (month < FIRST_BILL_MONTH) {
    return { ok: false, reason: `Bijli Desk has only the base tariff in force from 12 February 2026, so it cannot work out a ${monthName(month)} bill. The first bill month it covers is ${monthName(FIRST_BILL_MONTH)}.`, field: "billMonth" };
  }
  const known = MONTHS[month];
  if (!known && (input.fcaPerUnit === undefined || input.qtaPerUnit === undefined)) {
    return { ok: false, reason: `No FCA and QTA are on file for ${monthName(month)} bills, and they are not zero. Copy both per-unit amounts from the bill, as fcaPerUnit and qtaPerUnit, or leave billMonth out for the bill without them.`, field: "billMonth" };
  }
  if (known?.fca.unitsOf && input.fcaMonthUnits === undefined) {
    return { ok: false, reason: `A ${monthName(month)} bill charges the FCA on the units billed in ${monthName(known.fca.unitsOf)}. Give those units as fcaMonthUnits, from the bill's history table.`, field: "fcaMonthUnits" };
  }
  return { ok: true };
}

/**
 * The FCA and QTA for one bill month and group. An amount the visitor copied from the bill
 * always wins over the one on file.
 *
 * :param input: Checked details with billMonth.
 * :param group: "lifeline", "protected" or "unprotected".
 * :return: {fcaPerUnit, qtaPerUnit, used}, where used says where each amount comes from.
 */
export function adjustmentsForBill(input, group) {
  const known = MONTHS[input.billMonth];
  const notes = [];
  const pick = (typed, entry, exempt) => {
    if (typed !== undefined) {
      return { perUnit: typed, source: "the bill" };
    }
    if (exempt) {
      return { perUnit: 0, source: entry.source, url: entry.url, exempt: `${group} consumers do not pay it` };
    }
    return { perUnit: entry.perUnit, source: entry.source, url: entry.url };
  };
  const fca = pick(input.fcaPerUnit, known?.fca, known?.fca.exempt.includes(group));
  const qta = pick(input.qtaPerUnit, known?.qta, group === "lifeline");
  if (known?.fca.unitsOf) {
    fca.chargedOnUnitsOf = known.fca.unitsOf;
  }
  if (known && !known.fca.unitsOf && group === "lifeline" && input.fcaPerUnit === undefined) {
    notes.push("NEPRA's FFCA order names no exempt group, but the monthly FCA before it left out lifeline consumers. Check whether the lifeline bill shows an FCA.");
  }
  if (input.billMonth >= "2027-01") {
    notes.push(RESET_NOTE);
  }
  return { fcaPerUnit: fca.perUnit, qtaPerUnit: qta.perUnit, used: { billMonth: input.billMonth, fca, qta, notes } };
}

/**
 * What the agents read beside the schedule: today's date, since a model has no clock, and
 * every bill month on file with its amounts and sources.
 *
 * :param now: The time now.
 * :return: Plain data.
 */
export function adjustmentHistory(now = new Date()) {
  const today = now.toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
  return {
    today,
    adjustmentHistory: {
      checkedOn: ADJUSTMENTS_CHECKED_ON,
      months: Object.entries(MONTHS).map(([billMonth, { fca, qta }]) => ({
        billMonth,
        fcaPerUnit: fca.perUnit,
        fcaChargedOnUnitsOf: fca.unitsOf ?? billMonth,
        fcaExempt: fca.exempt,
        fcaSource: fca.source,
        fcaUrl: fca.url,
        qtaPerUnit: qta.perUnit,
        qtaExempt: ["lifeline"],
        qtaSource: qta.source,
        qtaUrl: qta.url,
      })),
      otherMonths: "Not on file, which does not mean zero: copy the FCA and QTA per unit from the bill. Bills before March 2026 used an older base tariff that Bijli Desk does not have.",
    },
    baseTariffNote: RESET_NOTE,
    alsoOnBills: "A debt surcharge, reported at Rs 3.23 per unit (Dawn, 15 January 2026), is on many bills and is not in Bijli Desk's totals. Bijli Desk has not confirmed which groups pay it.",
  };
}
