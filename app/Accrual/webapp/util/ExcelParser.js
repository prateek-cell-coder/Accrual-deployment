sap.ui.define([], () => {
    "use strict";

    // Map of "Header text in Excel" → field name in our model
    const HEADER_MAP = {
        "Posting Company Code": "companyCode",
        "PostingCompanyCode":   "companyCode",
        "Company Code":         "companyCode",
        "Operational Division": "operationalDivision",
        "OperationalDivision":  "operationalDivision",
        "Business Process":     "businessProcess",
        "BusinessProcess":      "businessProcess",
        "Account":              "account",
        "Account Description":  "accountDescription",
        "AccountDescription":   "accountDescription",
        "Amount Evaluation":    "amountEvaluation",
        "AmountEvaluation":     "amountEvaluation",
        "Amount":               "amountEvaluation",
        "Currency":             "currency"
    };

    function toNumber(v) {
        if (v === null || v === undefined || v === "") return 0;
        if (typeof v === "number") return v;
        const n = parseFloat(String(v).replace(/,/g, ""));
        return isNaN(n) ? 0 : n;
    }

    // Find which row index in the sheet has the real headers
    // Strategy: scan the first 10 rows; pick the row that contains the most known header strings
    function findHeaderRow(aoa) {
        let bestRow = 0, bestScore = 0;
        const limit = Math.min(aoa.length, 10);
        for (let i = 0; i < limit; i++) {
            const row = aoa[i] || [];
            let score = 0;
            for (const cell of row) {
                if (cell && HEADER_MAP[String(cell).trim()] !== undefined) score++;
            }
            if (score > bestScore) {
                bestScore = score;
                bestRow = i;
            }
        }
        return bestScore >= 3 ? bestRow : -1;   // need at least 3 matching headers to be sure
    }

    return {

        parse(arrayBuffer) {
            const XLSX = window.XLSX;
            if (!XLSX) throw new Error("SheetJS library not loaded. Check index.html.");

            const workbook = XLSX.read(arrayBuffer, { type: "array" });
            const sheet    = workbook.Sheets[workbook.SheetNames[0]];

            // Read as 2D array so we can find the real header row
            const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
            if (!aoa.length) return [];

            const headerIdx = findHeaderRow(aoa);
            if (headerIdx < 0) {
                throw new Error("Could not find headers. Expected columns like 'Posting Company Code', 'Operational Division', etc.");
            }

            const headers = aoa[headerIdx];
            // Build column-index → field-name map
            const colToField = {};
            headers.forEach((h, i) => {
                const key = String(h).trim();
                if (HEADER_MAP[key]) colToField[i] = HEADER_MAP[key];
            });

            const rows = [];
            for (let r = headerIdx + 1; r < aoa.length; r++) {
                const row = aoa[r] || [];
                // Skip fully empty rows
                if (row.every(c => c === "" || c === null || c === undefined)) continue;

                const obj = {
                    companyCode: "",
                    operationalDivision: "",
                    businessProcess: "",
                    account: "",
                    accountDescription: "",
                    amountEvaluation: 0,
                    adjustment: 0,
                    lumpSumAccrual: 0,
                    currency: "",
                    explanation: ""
                };

                for (const [col, field] of Object.entries(colToField)) {
                    const val = row[col];
                    if (field === "amountEvaluation") {
                        obj[field] = toNumber(val);
                    } else {
                        obj[field] = val === null || val === undefined ? "" : String(val);
                    }
                }

                // Skip row if no company code AND no account AND no amount
                if (!obj.companyCode && !obj.account && !obj.amountEvaluation) continue;

                rows.push(obj);
            }

            return rows;
        },

        exportToExcel(rows, filename) {
            const XLSX = window.XLSX;
            if (!XLSX) throw new Error("SheetJS library not loaded.");
            const exportRows = rows.map(r => ({
                "Posting Company Code":      r.companyCode,
                "Operational Division":      r.operationalDivision,
                "Business Process":          r.businessProcess,
                "Account":                   r.account,
                "Account Description":       r.accountDescription,
                "Amount Evaluation":         Number(r.amountEvaluation) || 0,
                "Adjustment":                Number(r.adjustment) || 0,
                "Lump Sum Accrual Amount":   Number(r.lumpSumAccrual) || 0,
                "Currency":                  r.currency,
                "Explanation of Adjustment": r.explanation
            }));
            const ws = XLSX.utils.json_to_sheet(exportRows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Accrual");
            XLSX.writeFile(wb, filename);
        },

        // Export the 19-column Operational Division Wise table
        exportOpDivToExcel(rows, filename) {
            const XLSX = window.XLSX;
            if (!XLSX) throw new Error("SheetJS library not loaded.");
            const exportRows = rows.map(r => ({
                "Posting Company Code":                          r.companyCode,
                "Operational Division":                          r.operationalDivision,
                "Lump Sum Total Amount":                         Number(r.lumpSumTotalAmount) || 0,
                "Functional Area":                               r.functionalArea,
                "Allocation by Functional Area (%)":             Number(r.allocationByFA) || 0,
                "Adjustment Allocation by FA (%)":               r.adjustmentAllocationByFA === null || r.adjustmentAllocationByFA === undefined ? "" : Number(r.adjustmentAllocationByFA),
                "Accrual Amount by Functional Area":             Number(r.accrualAmountByFA) || 0,
                "Expense Account":                               r.expenseAccount,
                "Profit Center (PnL)":                           r.profitCenterPnL,
                "Adjustment of Profit Center":                   r.adjustmentProfitCenter,
                "% Distribution Accrual Domestic":               Number(r.pctDistributionDomestic) || 0,
                "Adjustment Distribution Domestic":              r.adjustmentDistributionDom === null || r.adjustmentDistributionDom === undefined ? "" : Number(r.adjustmentDistributionDom),
                "% Distribution Accrual Foreign":                Number(r.pctDistributionForeign) || 0,
                "Adjustment Distribution Foreign":               r.adjustmentDistributionForn === null || r.adjustmentDistributionForn === undefined ? "" : Number(r.adjustmentDistributionForn),
                "Accrual Amount Liabilities Domestic":           Number(r.accrualLiabilitiesDomestic) || 0,
                "Balance Account Liabilities Domestic":          r.balanceAccountDomestic,
                "Accrual Amount Liabilities Foreign":            Number(r.accrualLiabilitiesForeign) || 0,
                "Balance Account Liabilities Foreign":           r.balanceAccountForeign,
                "Profit Center (Balance)":                       r.profitCenterBalance
            }));
            const ws = XLSX.utils.json_to_sheet(exportRows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Operational Division Wise");
            XLSX.writeFile(wb, filename);
        }
    };
});
