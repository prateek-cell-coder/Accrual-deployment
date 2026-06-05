sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/UIComponent",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], (Controller, UIComponent, JSONModel, Filter, FilterOperator, MessageToast, MessageBox) => {
    "use strict";

    return Controller.extend("com.bosch.accrual.mappingtables.controller.BaseTableController", {

        // ─── CONFIG (subclasses override these via _sConfigKey or method overrides) ───
        /** @abstract */ _entitySet:        null,   // e.g. "BaseCompanyCode"
        /** @abstract */ _historyEntitySet: null,   // e.g. "BaseCompanyCode_History"
        /** @abstract */ _keyFields:        null,   // e.g. ["companyCode","SAPSystem"]
        /** @abstract */ _searchableFields: null,   // string fields for global search
        /** @abstract */ _columns:          null,   // [{name,label,type,width,editable}]

        // ─── LIFECYCLE ───
        onInit() {
            this._uiModel = new JSONModel({
                showHistory: false,
                searchText: "",
                rowCount: 0,
                editMode: false,
                editingKeys: null  // when set, dialog is editing an existing row
            });
            this.getView().setModel(this._uiModel, "ui");

            this._dialogModel = new JSONModel({});  // holds the row being added/edited
            this.getView().setModel(this._dialogModel, "form");

            // Bind table when view is rendered (subclass tells us which table id)
            this.getView().attachAfterRendering(() => {
                this._rebindTable();
            });
        },

        // ─── TABLE BINDING ───
        _rebindTable() {
            const oTable = this.byId("dataTable");
            if (!oTable) return;
            const showHistory = this._uiModel.getProperty("/showHistory");
            const path = "/" + (showHistory ? this._historyEntitySet : this._entitySet);
            oTable.bindRows({
                path: path,
                events: {
                    dataReceived: () => {
                        const length = oTable.getBinding("rows").getLength();
                        this._uiModel.setProperty("/rowCount", length);
                    }
                }
            });
            this._applySearch();
        },

        // ─── SEARCH ───
        onSearch(oEvent) {
            this._uiModel.setProperty("/searchText", oEvent.getParameter("newValue") || "");
            this._applySearch();
        },
        _applySearch() {
            const oTable = this.byId("dataTable");
            if (!oTable) return;
            const oBinding = oTable.getBinding("rows");
            if (!oBinding) return;
            const text = (this._uiModel.getProperty("/searchText") || "").trim();
            if (!text) {
                oBinding.filter([]);
                return;
            }
            const filters = (this._searchableFields || []).map(f =>
                new Filter(f, FilterOperator.Contains, text)
            );
            oBinding.filter(new Filter({ filters: filters, and: false }));
        },

        // ─── ACTIVE / HISTORY TOGGLE ───
        onViewActive() {
            this._uiModel.setProperty("/showHistory", false);
            this._rebindTable();
        },
        onViewHistory() {
            this._uiModel.setProperty("/showHistory", true);
            this._rebindTable();
        },

        // ─── ADD / EDIT DIALOG ───
        onAdd() {
            const emptyRow = {};
            (this._columns || []).forEach(col => {
                emptyRow[col.name] = col.type === "Decimal" || col.type === "Number" ? 0 : "";
            });
            this._dialogModel.setData(emptyRow);
            this._uiModel.setProperty("/editMode", false);
            this._uiModel.setProperty("/editingKeys", null);
            this._openDialog();
        },

        onEdit(oEvent) {
            const oCtx = oEvent.getSource().getBindingContext();
            if (!oCtx) { MessageToast.show("Select a row first."); return; }
            const oRow = oCtx.getObject();
            this._dialogModel.setData(Object.assign({}, oRow));
            // Save the key values so we can build the right URL on update
            const keys = {};
            (this._keyFields || []).forEach(k => keys[k] = oRow[k]);
            this._uiModel.setProperty("/editMode", true);
            this._uiModel.setProperty("/editingKeys", keys);
            this._openDialog();
        },

        _openDialog() {
            const oView = this.getView();
            if (!this._oDialog) {
                this._oDialog = sap.ui.xmlfragment(
                    oView.getId(),
                    this._getDialogFragmentName(),
                    this
                );
                oView.addDependent(this._oDialog);
            }
            this._oDialog.open();
        },

        /** @abstract */
        _getDialogFragmentName() { throw new Error("Subclass must implement _getDialogFragmentName"); },

        onDialogCancel() {
            this._oDialog.close();
        },

        async onDialogSave() {
            const oModel = this.getView().getModel();   // OData v4 model
            const data   = this._dialogModel.getData();
            const editMode = this._uiModel.getProperty("/editMode");

            // Validate required key fields when adding
            if (!editMode) {
                for (const k of (this._keyFields || [])) {
                    if (!data[k] || String(data[k]).trim() === "") {
                        MessageBox.error("Key field '" + k + "' is required.");
                        return;
                    }
                }
            }

            try {
                if (editMode) {
                    // OData v4 PATCH: get context by key, set properties
                    const keys = this._uiModel.getProperty("/editingKeys");
                    const keyStr = (this._keyFields || []).map(k => k + "=" + this._encodeKey(keys[k])).join(",");
                    const sPath = "/" + this._entitySet + "(" + keyStr + ")";
                    const oCtx  = oModel.bindContext(sPath).getBoundContext();
                    // Apply changes
                    for (const col of (this._columns || [])) {
                        if (this._keyFields.includes(col.name)) continue;  // can't change keys
                        await oCtx.setProperty(col.name, this._coerce(data[col.name], col.type));
                    }
                    await oModel.submitBatch(oModel.getUpdateGroupId());
                    MessageToast.show("Updated.");
                } else {
                    // OData v4 CREATE
                    const oList = oModel.bindList("/" + this._entitySet);
                    const payload = {};
                    for (const col of (this._columns || [])) {
                        payload[col.name] = this._coerce(data[col.name], col.type);
                    }
                    const oCtx = oList.create(payload);
                    await oCtx.created();
                    MessageToast.show("Created.");
                }
                this._oDialog.close();
                this._rebindTable();
            } catch (err) {
                MessageBox.error("Save failed: " + (err.message || err));
            }
        },

        _encodeKey(v) {
            // Quote strings, leave numbers bare
            if (typeof v === "number") return String(v);
            return "'" + String(v).replace(/'/g, "''") + "'";
        },

        _coerce(v, type) {
            if (v === null || v === undefined) return null;
            if (type === "Decimal" || type === "Number") {
                if (v === "") return null;
                const n = parseFloat(v);
                return isNaN(n) ? null : n;
            }
            return String(v);
        },

        // ─── DELETE ───
        onDelete(oEvent) {
            const oCtx = oEvent.getSource().getBindingContext();
            if (!oCtx) { MessageToast.show("Select a row first."); return; }
            const oRow = oCtx.getObject();
            const keyDesc = (this._keyFields || []).map(k => k + "=" + oRow[k]).join(", ");

            MessageBox.confirm("Delete this row? (" + keyDesc + ")", {
                onClose: async (action) => {
                    if (action !== MessageBox.Action.OK) return;
                    try {
                        await oCtx.delete();
                        MessageToast.show("Deleted.");
                        this._rebindTable();
                    } catch (err) {
                        MessageBox.error("Delete failed: " + (err.message || err));
                    }
                }
            });
        },

        // ─── NAVIGATION ───
        onNavBack() {
            UIComponent.getRouterFor(this).navTo("RouteMain");
        }
    });
});
