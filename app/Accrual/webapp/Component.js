sap.ui.define([
    "sap/ui/core/UIComponent",
    "com/bosch/accrual/accrual/model/models"
], (UIComponent, models) => {
    "use strict";
    return UIComponent.extend("com.bosch.accrual.accrual.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },
        init() {
            UIComponent.prototype.init.apply(this, arguments);
            this.setModel(models.createDeviceModel(), "device");
            this.getRouter().initialize();
        }
    });
});