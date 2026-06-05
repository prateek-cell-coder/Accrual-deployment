sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "com/bosch/accrual/accrual/util/ExcelParser",
    "com/bosch/accrual/accrual/util/Calculations",
    "com/bosch/accrual/accrual/util/PostingTemplate"
], (Controller, JSONModel, MessageToast, MessageBox, ExcelParser, Calculations, PostingTemplate) => {
    "use strict";

    return Controller.extend("com.bosch.accrual.accrual.controller.Main", {

        onInit() {
            this.getView().setModel(new JSONModel({ rows: [] }), "tableModel");

            this.getView().setModel(new JSONModel({
                rows: [],
                hasErrors: false,
                errorSummary: "",
                rowCountText: "",
                errorList: []
            }), "opDivModel");

            this.getView().setModel(new JSONModel({
                rows: [],
                rowCountText: ""
            }), "postingModel");

            const oInput  = document.createElement("input");
            oInput.type   = "file";
            oInput.accept = ".xlsx,.xls";
            oInput.style.display = "none";
            oInput.id     = "__accrualFileInput";
            oInput.addEventListener("change", this._onNativeFileChange.bind(this));
            document.body.appendChild(oInput);
        },

        // ════════════════════════════════════════════════════════════
        // UPLOAD FLOW
        // ════════════════════════════════════════════════════════════
        onUploadPress() {
            this.getView().getModel("opDivModel").setProperty("/rows", []);
            this.getView().getModel("opDivModel").setProperty("/hasErrors", false);
            this.getView().getModel("opDivModel").setProperty("/errorSummary", "");
            this.getView().getModel("postingModel").setProperty("/rows", []);
            document.getElementById("__accrualFileInput").click();
        },

        _onNativeFileChange(oEvent) {
            const oFile = oEvent.target.files[0];
            if (!oFile) return;
            oEvent.target.value = "";

            if (!oFile.name.endsWith(".xlsx") && !oFile.name.endsWith(".xls")) {
                MessageBox.error("Please upload a valid Excel file (.xlsx or .xls)");
                return;
            }

            const oReader = new FileReader();
            oReader.onload = async (e) => {
                try {
                    const aRows = ExcelParser.parse(e.target.result);
                    if (!aRows.length) {
                        MessageBox.error("No data found in the Excel file.");
                        return;
                    }
                    const aCalculated = await this._callRecalculate(aRows);
                    this.getView().getModel("tableModel").setProperty("/rows", aCalculated);
                    this.byId("uploadStatus").setVisible(true);
                    this.byId("uploadStatusText").setText(
                        `✔ "${oFile.name}" — ${aCalculated.length} rows loaded.`
                    );
                    MessageToast.show(`${aCalculated.length} rows loaded!`);
                } catch (err) {
                    MessageBox.error("Failed to process Excel: " + err.message);
                }
            };
            oReader.readAsArrayBuffer(oFile);
        },

        async _callRecalculate(aRows) {
            const res = await fetch("/api/recalculate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rows: aRows })
            });
            if (!res.ok) {
                const text = await res.text();
                throw new Error("Backend returned " + res.status + ": " + text);
            }
            const data = await res.json();
            return data.rows || [];
        },

        async onAdjustmentChange(oEvent) {
            const oCtx  = oEvent.getSource().getBindingContext("tableModel");
            const sPath = oCtx.getPath();
            const oRow  = Object.assign({}, oCtx.getObject());
            oRow.adjustment = parseFloat(oEvent.getParameter("value")) || 0;

            try {
                const aResult = await this._callRecalculate([oRow]);
                if (aResult && aResult[0]) {
                    this.getView().getModel("tableModel").setProperty(sPath, aResult[0]);
                }
            } catch (err) {
                MessageToast.show("Recalculation failed: " + err.message);
            }
        },

        onExplanationChange(oEvent) {
            const oCtx  = oEvent.getSource().getBindingContext("tableModel");
            const sPath = oCtx.getPath() + "/explanation";
            this.getView().getModel("tableModel").setProperty(sPath, oEvent.getParameter("value"));
        },

        onDownload() {
            const aRows = this.getView().getModel("tableModel").getProperty("/rows");
            if (!aRows || aRows.length === 0) {
                MessageToast.show("No data to download. Please upload a file first.");
                return;
            }
            const ts = new Date();
            const pad = n => String(n).padStart(2, "0");
            const stamp = `${ts.getFullYear()}${pad(ts.getMonth()+1)}${pad(ts.getDate())}_${pad(ts.getHours())}${pad(ts.getMinutes())}`;
            ExcelParser.exportToExcel(aRows, `Lump_Sum_Accrual_${stamp}.xlsx`);
            MessageToast.show("Download started!");
        },

        // ════════════════════════════════════════════════════════════
        // OPERATIONAL DIVISION WISE
        // ════════════════════════════════════════════════════════════
        async onCreateOperationalDivisionWise() {
            const overviewRows = this.getView().getModel("tableModel").getProperty("/rows") || [];
            if (overviewRows.length === 0) {
                MessageBox.error("Please upload a file first.");
                return;
            }

            try {
                const res = await fetch("/api/operational-division-wise", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ rows: overviewRows })
                });
                if (!res.ok) {
                    const text = await res.text();
                    throw new Error("Backend returned " + res.status + ": " + text);
                }
                const data = await res.json();
                const aRows = data.rows || [];

                if (!aRows.length) {
                    MessageBox.warning("No rows generated. Check that your overview table has data.");
                    return;
                }

                const missingMappings = aRows.filter(r => !r.mappingFound).length;
                this.getView().getModel("opDivModel").setProperty("/rows", aRows);
                this.getView().getModel("postingModel").setProperty("/rows", []);  // reset posting template
                this._refreshOpDivStats();

                if (missingMappings > 0) {
                    const distinctMissing = new Set(
                        aRows.filter(r => !r.mappingFound).map(r => r.companyCode + "/" + r.operationalDivision)
                    );
                    MessageBox.warning(
                        `Operational Division Wise table created with ${aRows.length / 4} groups.\n\n` +
                        `Warning: No mapping found for ${distinctMissing.size} group(s): ${[...distinctMissing].join(", ")}. ` +
                        `These rows show 0% allocations — please add them in the Mapping Tables app or edit manually.`
                    );
                } else {
                    MessageToast.show(`Created ${aRows.length} rows (${aRows.length / 4} groups × 4 functional areas).`);
                }
            } catch (err) {
                MessageBox.error("Failed to create Operational Division wise table: " + err.message);
            }
        },

        _refreshOpDivStats() {
            const oModel = this.getView().getModel("opDivModel");
            const rows = oModel.getProperty("/rows") || [];
            const errors = Calculations.validate(rows);
            oModel.setProperty("/hasErrors", errors.length > 0);
            oModel.setProperty("/errorSummary",
                errors.length > 0 ? `${errors.length} validation error(s) — Download disabled` : "");
            oModel.setProperty("/errorList", errors);
            oModel.setProperty("/rowCountText",
                `${rows.length} rows (${rows.length / 4} group${rows.length === 4 ? "" : "s"})`);
            oModel.refresh(true);
        },

        // Yellow-cell edit handlers
        onOpDivEditAdjAllocFA(oEvent) {
            this._handleOpDivEdit(oEvent, (row, val) => {
                row.adjustmentAllocationByFA = val === "" ? null : parseFloat(val);
                Calculations.recalcRow(row);
            });
        },

        onOpDivEditAdjPC(oEvent) {
            this._handleOpDivEdit(oEvent, (row, val) => {
                row.adjustmentProfitCenter = val || "";
                Calculations.recalcProfitCenterBalance(row);
            });
        },

        onOpDivEditAdjDistDom(oEvent) {
            this._handleOpDivEdit(oEvent, (row, val) => {
                if (val === "" || val === null) {
                    row.adjustmentDistributionDom  = null;
                    row.adjustmentDistributionForn = null;
                } else {
                    const dom = parseFloat(val);
                    if (!isNaN(dom)) {
                        row.adjustmentDistributionDom  = dom;
                        row.adjustmentDistributionForn = Math.round((100 - dom) * 100) / 100;
                    }
                }
                Calculations.recalcLiabilitiesDomestic(row);
                Calculations.recalcLiabilitiesForeign(row);
            });
        },

        onOpDivEditAdjDistForn(oEvent) {
            this._handleOpDivEdit(oEvent, (row, val) => {
                if (val === "" || val === null) {
                    row.adjustmentDistributionDom  = null;
                    row.adjustmentDistributionForn = null;
                } else {
                    const forn = parseFloat(val);
                    if (!isNaN(forn)) {
                        row.adjustmentDistributionForn = forn;
                        row.adjustmentDistributionDom  = Math.round((100 - forn) * 100) / 100;
                    }
                }
                Calculations.recalcLiabilitiesDomestic(row);
                Calculations.recalcLiabilitiesForeign(row);
            });
        },

        _handleOpDivEdit(oEvent, mutator) {
            const oCtx  = oEvent.getSource().getBindingContext("opDivModel");
            if (!oCtx) return;
            const sPath = oCtx.getPath();
            const oRow  = Object.assign({}, oCtx.getObject());
            const val   = oEvent.getParameter("value");
            mutator(oRow, val);
            this.getView().getModel("opDivModel").setProperty(sPath, oRow);
            this._refreshOpDivStats();
            // If posting template was already generated, clear it - it's stale now
            this.getView().getModel("postingModel").setProperty("/rows", []);
        },

        onDownloadOpDiv() {
            const rows = this.getView().getModel("opDivModel").getProperty("/rows") || [];
            const errors = Calculations.validate(rows);
            if (errors.length > 0) {
                MessageBox.error(
                    "Validation failed. Please fix these errors before downloading:\n\n" +
                    errors.slice(0, 5).map(e => "• " + e.message).join("\n") +
                    (errors.length > 5 ? `\n... and ${errors.length - 5} more` : "")
                );
                return;
            }
            const ts = new Date();
            const pad = n => String(n).padStart(2, "0");
            const stamp = `${ts.getFullYear()}${pad(ts.getMonth()+1)}${pad(ts.getDate())}_${pad(ts.getHours())}${pad(ts.getMinutes())}`;
            ExcelParser.exportOpDivToExcel(rows, `Operational_Division_Wise_${stamp}.xlsx`);
            MessageToast.show("Download started!");
        },

        // ════════════════════════════════════════════════════════════
        // POSTING TEMPLATE
        // ════════════════════════════════════════════════════════════
        onCreatePostingTemplate() {
            const opDivRows = this.getView().getModel("opDivModel").getProperty("/rows") || [];
            if (opDivRows.length === 0) {
                MessageBox.error("Please create the Operational Division Wise table first.");
                return;
            }
            // Block if validation errors exist
            const errors = Calculations.validate(opDivRows);
            if (errors.length > 0) {
                MessageBox.error(
                    "Please fix validation errors in the Operational Division Wise table first.\n\n" +
                    errors.slice(0, 5).map(e => "• " + e.message).join("\n") +
                    (errors.length > 5 ? `\n... and ${errors.length - 5} more` : "")
                );
                return;
            }

            const postingRows = PostingTemplate.generate(opDivRows);
            const oModel = this.getView().getModel("postingModel");
            oModel.setProperty("/rows", postingRows);
            oModel.setProperty("/rowCountText", `${postingRows.length} posting lines`);

            MessageToast.show(`Posting Template created — ${postingRows.length} lines.`);
        },

        onDownloadPostingTemplate() {
            const rows = this.getView().getModel("postingModel").getProperty("/rows") || [];
            if (rows.length === 0) {
                MessageToast.show("No posting template yet. Click 'Create Posting Template' first.");
                return;
            }
            const ts = new Date();
            const pad = n => String(n).padStart(2, "0");
            const stamp = `${ts.getFullYear()}${pad(ts.getMonth()+1)}${pad(ts.getDate())}_${pad(ts.getHours())}${pad(ts.getMinutes())}`;
            PostingTemplate.exportToExcel(rows, `Posting_Template_${stamp}.xlsx`);
            MessageToast.show("Download started!");
        },

        // Formatters
        formatNumber(v) {
            if (v === null || v === undefined || v === "") return "";
            const n = Number(v);
            if (isNaN(n)) return "";
            return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        },

        formatPct(v) {
            if (v === null || v === undefined || v === "") return "";
            const n = Number(v);
            if (isNaN(n)) return "";
            return n.toFixed(2) + " %";
        },

        onExit() {
            const el = document.getElementById("__accrualFileInput");
            if (el) el.remove();
        }
    });
});