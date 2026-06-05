sap.ui.define([], () => {
    "use strict";

    /**
     * Generate posting template rows from Operational Division Wise rows.
     * For each opdiv row, emit 3 posting rows:
     *   - PostingKey 40 (debit, Expense)
     *   - PostingKey 50 (credit, Balance Domestic)
     *   - PostingKey 50 (credit, Balance Foreign)
     *
     * Final ordering: PostingGroup ascending, then all PostingKey=40 rows
     * first within each group, then all PostingKey=50 rows.
     */
    function generate(opDivRows) {
        if (!opDivRows || !opDivRows.length) return [];

        const groupIds = new Map();
        let nextId = 1;
        for (const r of opDivRows) {
            if (!groupIds.has(r.companyCode)) {
                groupIds.set(r.companyCode, nextId++);
            }
        }

        const TEXT_FIXED = "Pauschale Rechnungsabgrenzung";
        const out = [];

        for (const r of opDivRows) {
            const groupId = groupIds.get(r.companyCode);

            const effectivePC = (r.adjustmentProfitCenter && String(r.adjustmentProfitCenter).trim() !== "")
                ? r.adjustmentProfitCenter
                : (r.profitCenterPnL || "");

            const isS4 = (r._mappingR3OrS4 || "").toUpperCase() === "S4";
            let psgPC = "";
            if (isS4) {
                psgPC = (r.adjustmentProfitCenter && String(r.adjustmentProfitCenter).trim() !== "")
                    ? r.adjustmentProfitCenter
                    : (r.profitCenterPnL || "");
            }

            // Row 1: PostingKey = 40 (Expense, Debit)
            out.push({
                postingGroup:    groupId,
                companyCode:     r.companyCode,
                logicalSystem:   r._mappingSystem || "",
                postingKey:      "40",
                glAccount:       r.expenseAccount || "",
                amount:          Number(r.accrualAmountByFA) || 0,
                profitCenter:    effectivePC,
                text:            TEXT_FIXED,
                taxCode:         "",
                assignment:      r.operationalDivision || "",
                businessArea:    r._mappingBusinessAreaCode || "",
                plant:           r._mappingPlant || "",
                psgProfitCenter: psgPC
            });

            // Row 2: PostingKey = 50 (Balance, Credit, Domestic)
            out.push({
                postingGroup:    groupId,
                companyCode:     r.companyCode,
                logicalSystem:   r._mappingSystem || "",
                postingKey:      "50",
                glAccount:       r.balanceAccountDomestic || "",
                amount:          Number(r.accrualLiabilitiesDomestic) || 0,
                profitCenter:    "",
                text:            TEXT_FIXED,
                taxCode:         "10",
                assignment:      r.operationalDivision || "",
                businessArea:    "",
                plant:           "",
                psgProfitCenter: ""
            });

            // Row 3: PostingKey = 50 (Balance, Credit, Foreign)
            out.push({
                postingGroup:    groupId,
                companyCode:     r.companyCode,
                logicalSystem:   r._mappingSystem || "",
                postingKey:      "50",
                glAccount:       r.balanceAccountForeign || "",
                amount:          Number(r.accrualLiabilitiesForeign) || 0,
                profitCenter:    "",
                text:            TEXT_FIXED,
                taxCode:         "10",
                assignment:      r.operationalDivision || "",
                businessArea:    "",
                plant:           "",
                psgProfitCenter: ""
            });
        }

        // Sort: by PostingGroup ascending, then PostingKey ascending (40 before 50),
        // preserving original order within each (group, key) bucket
        out.sort((a, b) => {
            if (a.postingGroup !== b.postingGroup) {
                return a.postingGroup - b.postingGroup;
            }
            // 40 before 50  ->  numeric compare on postingKey
            return Number(a.postingKey) - Number(b.postingKey);
        });

        return out;
    }

    function exportToExcel(rows, filename) {
        const XLSX = window.XLSX;
        if (!XLSX) throw new Error("SheetJS library not loaded.");
        const exportRows = rows.map(r => ({
            "PostingGroup":     r.postingGroup,
            "CompanyCode":      r.companyCode,
            "LogicalSystem":    r.logicalSystem,
            "PostingKey":       r.postingKey,
            "GLAccount":        r.glAccount,
            "Amount":           Number(r.amount) || 0,
            "ProfitCenter":     r.profitCenter,
            "Text":             r.text,
            "TaxCode":          r.taxCode,
            "Assignment":       r.assignment,
            "BusinessArea":     r.businessArea,
            "Plant":            r.plant,
            "PSG_ProfitCenter": r.psgProfitCenter
        }));
        const ws = XLSX.utils.json_to_sheet(exportRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Posting Template");
        XLSX.writeFile(wb, filename);
    }

    return {
        generate,
        exportToExcel
    };
});