sap.ui.define([], () => {
    "use strict";

    function groupKey(row) {
        return (row.companyCode || "") + "||" + (row.operationalDivision || "");
    }

    function recalcAccrualByFA(row) {
        const adj  = toNumOrNull(row.adjustmentAllocationByFA);
        const base = adj !== null ? adj : (Number(row.allocationByFA) || 0);
        row.accrualAmountByFA = (Number(row.lumpSumTotalAmount) || 0) * (base / 100);
    }

    function recalcLiabilitiesDomestic(row) {
        const adj  = toNumOrNull(row.adjustmentDistributionDom);
        const base = adj !== null ? adj : (Number(row.pctDistributionDomestic) || 0);
        row.accrualLiabilitiesDomestic = (Number(row.accrualAmountByFA) || 0) * (base / 100);
    }

    function recalcLiabilitiesForeign(row) {
        row.accrualLiabilitiesForeign =
            (Number(row.accrualAmountByFA) || 0) - (Number(row.accrualLiabilitiesDomestic) || 0);
    }

    function recalcProfitCenterBalance(row) {
        const adj = (row.adjustmentProfitCenter || "").trim();
        row.profitCenterBalance = adj !== "" ? adj : (row.profitCenterPnL || "");
    }

    function recalcRow(row) {
        recalcAccrualByFA(row);
        recalcLiabilitiesDomestic(row);
        recalcLiabilitiesForeign(row);
        recalcProfitCenterBalance(row);
    }

    /**
     * Validation rules (revised):
     *
     * Allocation by Functional Area (Col 5 / Col 6):
     *   - If user has filled ANY Col 6 cell in the group:
     *       - all 4 must be filled (strict)
     *       - their sum must = 100
     *   - If user has filled NO Col 6 cell:
     *       - Col 5 sum across the group must = 100 (the mapping defaults must be valid)
     *
     * Distribution Domestic/Foreign (Col 11 / Col 13 vs Col 12 / Col 14):
     *   Per row:
     *   - If user has filled EITHER Col 12 or Col 14:
     *       - effective Domestic% + effective Foreign% must = 100
     *       (effective = Col 12 if filled, else Col 11; same for Forn)
     *   - If user has filled NEITHER:
     *       - Col 11 + Col 13 (mapping defaults) must = 100
     */
    function validate(rows) {
        const errors = [];

        for (const r of rows) {
            r._err_adjAllocFA = false;
            r._err_distSum    = false;
        }

        const groups = new Map();
        for (const r of rows) {
            const k = groupKey(r);
            if (!groups.has(k)) groups.set(k, []);
            groups.get(k).push(r);
        }

        for (const [key, grp] of groups.entries()) {
            const groupLabel = key.replace("||", "/");

            // ─── Rule A: Allocation by Functional Area ───
            const filledCount = grp.filter(r => toNumOrNull(r.adjustmentAllocationByFA) !== null).length;

            if (filledCount === 0) {
                // No overrides → Col 5 itself must sum to 100
                const sumCol5 = grp.reduce((s, r) => s + (Number(r.allocationByFA) || 0), 0);
                if (Math.abs(sumCol5 - 100) > 0.01) {
                    for (const r of grp) r._err_adjAllocFA = true;
                    errors.push({
                        group: key,
                        type: "allocByFA-mapping-bad",
                        message: `Group ${groupLabel}: Allocation by Functional Area (Col 5) sums to ${sumCol5.toFixed(2)}, not 100. Please fill Adjustment Allocation (Col 6) for all 4 rows so they sum to 100.`
                    });
                }
            } else if (filledCount < 4) {
                // Partial → strict mode requires all 4 filled
                for (const r of grp) r._err_adjAllocFA = true;
                errors.push({
                    group: key,
                    type: "adjustmentAllocByFA-incomplete",
                    message: `Group ${groupLabel}: once you edit Adjustment Allocation by Functional Area, all 4 cells must be filled. (${filledCount}/4 filled.)`
                });
            } else {
                // All 4 filled → must sum to 100
                const sumCol6 = grp.reduce((s, r) => s + (toNumOrNull(r.adjustmentAllocationByFA) || 0), 0);
                if (Math.abs(sumCol6 - 100) > 0.01) {
                    for (const r of grp) r._err_adjAllocFA = true;
                    errors.push({
                        group: key,
                        type: "adjustmentAllocByFA-sum",
                        message: `Group ${groupLabel}: Adjustment Allocation by Functional Area must sum to 100. Currently ${sumCol6.toFixed(2)}.`
                    });
                }
            }

            // ─── Rule B: Distribution Domestic/Foreign per row ───
            for (const r of grp) {
                const adjDom  = toNumOrNull(r.adjustmentDistributionDom);
                const adjForn = toNumOrNull(r.adjustmentDistributionForn);

                // Effective values: adjustment overrides mapping
                const effDom  = adjDom  !== null ? adjDom  : (Number(r.pctDistributionDomestic) || 0);
                const effForn = adjForn !== null ? adjForn : (Number(r.pctDistributionForeign)  || 0);

                if (Math.abs(effDom + effForn - 100) > 0.01) {
                    r._err_distSum = true;
                    errors.push({
                        group: key,
                        type: "distSum",
                        message: `${groupLabel} / ${r.functionalArea}: Effective % Distribution Domestic + Foreign must = 100. Currently ${(effDom + effForn).toFixed(2)} (Domestic ${effDom.toFixed(2)}, Foreign ${effForn.toFixed(2)}).`
                    });
                }
            }
        }

        return errors;
    }

    function toNumOrNull(v) {
        if (v === null || v === undefined) return null;
        if (typeof v === "string" && v.trim() === "") return null;
        const n = parseFloat(v);
        return isNaN(n) ? null : n;
    }

    return {
        groupKey,
        recalcRow,
        recalcAccrualByFA,
        recalcLiabilitiesDomestic,
        recalcLiabilitiesForeign,
        recalcProfitCenterBalance,
        validate,
        toNumOrNull
    };
});