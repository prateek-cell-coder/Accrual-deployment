sap.ui.define([
    "com/bosch/accrual/mappingtables/controller/BaseTableController"
], (BaseTableController) => {
    "use strict";

    return BaseTableController.extend("com.bosch.accrual.mappingtables.controller.LumpSumMapping", {

        _entitySet:        "LumpSumMapping",
        _historyEntitySet: "LumpSumMapping_History",
        _keyFields:        ["operationalDivision", "postingCompanyCode", "system"],
        _searchableFields: ["operationalDivision", "postingCompanyCode", "system", "country", "plant",
                            "responsibleOBRUser", "responsibleNonOBRUser"],
        _columns: [
            { name: "operationalDivision",                  label: "Operational Division",     type: "String" },
            { name: "postingCompanyCode",                   label: "Posting Company Code",     type: "String" },
            { name: "system",                               label: "System",                   type: "String" },
            { name: "r3OrS4",                               label: "R3 / S4",                  type: "String" },
            { name: "businessAreaCode",                     label: "Business Area Code",       type: "String" },
            { name: "plant",                                label: "Plant",                    type: "String" },
            { name: "taxCode",                              label: "Tax Code",                 type: "String" },
            { name: "country",                              label: "Country",                  type: "String" },
            { name: "distributionFAProduction",             label: "Distribution FA Production",     type: "Decimal" },
            { name: "distributionFAAdministration",         label: "Distribution FA Administration", type: "Decimal" },
            { name: "distributionFASales",                  label: "Distribution FA Sales",          type: "Decimal" },
            { name: "distributionFARD",                     label: "Distribution FA R&D",            type: "Decimal" },
            { name: "distributionAccrualDomestic",          label: "Distribution Accrual Domestic",  type: "Decimal" },
            { name: "distributionAccrualForeign",           label: "Distribution Accrual Foreign",   type: "Decimal" },
            { name: "profitCenterProduction",               label: "Profit Center Production",       type: "String" },
            { name: "profitCenterAdministration",           label: "Profit Center Administration",   type: "String" },
            { name: "profitCenterSales",                    label: "Profit Center Sales",            type: "String" },
            { name: "profitCenterRD",                       label: "Profit Center R&D",              type: "String" },
            { name: "expenseAccountProduction",             label: "Expense Account Production",     type: "String" },
            { name: "expenseAccountAdministration",         label: "Expense Account Administration", type: "String" },
            { name: "expenseAccountSales",                  label: "Expense Account Sales",          type: "String" },
            { name: "expenseAccountRD",                     label: "Expense Account R&D",            type: "String" },
            { name: "balanceAccountProductionDomestic",     label: "Balance Account Production Domestic",     type: "String" },
            { name: "balanceAccountAdministrationDomestic", label: "Balance Account Administration Domestic", type: "String" },
            { name: "balanceAccountSalesDomestic",          label: "Balance Account Sales Domestic",          type: "String" },
            { name: "balanceAccountRDDomestic",             label: "Balance Account R&D Domestic",            type: "String" },
            { name: "balanceAccountProductionForeign",      label: "Balance Account Production Foreign",      type: "String" },
            { name: "balanceAccountAdministrationForeign",  label: "Balance Account Administration Foreign",  type: "String" },
            { name: "balanceAccountSalesForeign",           label: "Balance Account Sales Foreign",           type: "String" },
            { name: "balanceAccountRDForeign",              label: "Balance Account R&D Foreign",             type: "String" },
            { name: "responsibleNonOBRUser",                label: "Responsible NON-OBR-User",                type: "String" },
            { name: "responsibleOBRUser",                   label: "Responsible OBR-User",                    type: "String" }
        ],

        _getDialogFragmentName() {
            return "com.bosch.accrual.mappingtables.view.fragments.LumpSumMappingDialog";
        }
    });
});
