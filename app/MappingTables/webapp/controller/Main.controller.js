sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/UIComponent"
], (Controller, UIComponent) => {
    "use strict";

    return Controller.extend("com.bosch.accrual.mappingtables.controller.Main", {
        onNavToCompanyCodes() {
            UIComponent.getRouterFor(this).navTo("RouteCompanyCodes");
        },
        onNavToLumpSumMapping() {
            UIComponent.getRouterFor(this).navTo("RouteLumpSumMapping");
        }
    });
});
