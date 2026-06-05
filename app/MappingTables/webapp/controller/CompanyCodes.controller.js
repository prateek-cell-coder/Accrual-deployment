sap.ui.define([
    "com/bosch/accrual/mappingtables/controller/BaseTableController"
], (BaseTableController) => {
    "use strict";

    return BaseTableController.extend("com.bosch.accrual.mappingtables.controller.CompanyCodes", {

        _entitySet:        "BaseCompanyCode",
        _historyEntitySet: "BaseCompanyCode_History",
        _keyFields:        ["companyCode", "SAPSystem"],
        _searchableFields: ["companyCode", "SAPSystem", "name", "country", "legalEntity", "SAPSystemType"],
        _columns: [
            { name: "companyCode",   label: "Company Code",    type: "String" },
            { name: "SAPSystem",     label: "SAP System",      type: "String" },
            { name: "name",          label: "Name",            type: "String" },
            { name: "country",       label: "Country",         type: "String" },
            { name: "legalEntity",   label: "Legal Entity",    type: "String" },
            { name: "SAPSystemType", label: "SAP System Type", type: "String" }
        ],

        _getDialogFragmentName() {
            return "com.bosch.accrual.mappingtables.view.fragments.CompanyCodeDialog";
        }
    });
});
