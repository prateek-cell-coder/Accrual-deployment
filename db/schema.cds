namespace com.bosch.accrual;

using { cuid, managed } from '@sap/cds/common';

// ── Each row of the uploaded Excel file ──
entity AccrualRow : cuid {
  companyCode         : String(4);    // Posting Company Code
  operationalDivision : String(50);   // Operational Division
  businessProcess     : String(50);   // Business Process
  account             : String(10);   // Account
  accountDescription  : String(200);  // Account Description
  amountEvaluation    : Decimal(15,2);// Amount Evaluation
  adjustment          : Decimal(15,2);// Adjustment of Evaluation Amount by €X
  lumpSumAccrual      : Decimal(15,2);// Lump Sum Accrual Amount = amountEvaluation + adjustment
  currency            : String(3);    // Currency
  explanation         : String(500);  // Explanation of the Adjustment
}


// ════════════════════════════════════════════════════════════════════════
// Base Table - Company Code
// Key: (companyCode + SAPSystem)
// ════════════════════════════════════════════════════════════════════════
entity BaseCompanyCode : managed {
  key companyCode    : String(4);
  key SAPSystem      : String(20);
      name           : String(100);
      country        : String(2);
      legalEntity    : String(50);
      SAPSystemType  : String(20);
}

entity BaseCompanyCode_History : managed {
  key historyId      : UUID;
      companyCode    : String(4);
      SAPSystem      : String(20);
      name           : String(100);
      country        : String(2);
      legalEntity    : String(50);
      SAPSystemType  : String(20);
      deletedAt      : Timestamp;
      deletedBy      : String(255);
}


// ════════════════════════════════════════════════════════════════════════
// Mapping Table - Lump Sum Mapping (32 columns)
// Key: (operationalDivision + postingCompanyCode + system)
// ════════════════════════════════════════════════════════════════════════
entity LumpSumMapping : managed {
  key operationalDivision               : String(10);
  key postingCompanyCode                : String(4);
  key system                            : String(20);

      r3OrS4                            : String(10);
      businessAreaCode                  : String(10);
      plant                             : String(20);
      taxCode                           : String(10);
      country                           : String(2);

      // Distribution FA percentages
      distributionFAProduction          : Decimal(5,4);
      distributionFAAdministration      : Decimal(5,4);
      distributionFASales               : Decimal(5,4);
      distributionFARD                  : Decimal(5,4);

      // Distribution Accrual Amount
      distributionAccrualDomestic       : Decimal(5,4);
      distributionAccrualForeign        : Decimal(5,4);

      // Profit Centers
      profitCenterProduction            : String(20);
      profitCenterAdministration        : String(20);
      profitCenterSales                 : String(20);
      profitCenterRD                    : String(20);

      // Expense Accounts
      expenseAccountProduction          : String(20);
      expenseAccountAdministration      : String(20);
      expenseAccountSales               : String(20);
      expenseAccountRD                  : String(20);

      // Balance Accounts - Domestic
      balanceAccountProductionDomestic     : String(20);
      balanceAccountAdministrationDomestic : String(20);
      balanceAccountSalesDomestic          : String(20);
      balanceAccountRDDomestic             : String(20);

      // Balance Accounts - Foreign
      balanceAccountProductionForeign      : String(20);
      balanceAccountAdministrationForeign  : String(20);
      balanceAccountSalesForeign           : String(20);
      balanceAccountRDForeign              : String(20);

      // Responsible Users
      responsibleNonOBRUser             : String(255);
      responsibleOBRUser                : String(255);
}

entity LumpSumMapping_History : managed {
  key historyId                         : UUID;
      operationalDivision               : String(10);
      postingCompanyCode                : String(4);
      system                            : String(20);
      r3OrS4                            : String(10);
      businessAreaCode                  : String(10);
      plant                             : String(20);
      taxCode                           : String(10);
      country                           : String(2);
      distributionFAProduction          : Decimal(5,4);
      distributionFAAdministration      : Decimal(5,4);
      distributionFASales               : Decimal(5,4);
      distributionFARD                  : Decimal(5,4);
      distributionAccrualDomestic       : Decimal(5,4);
      distributionAccrualForeign        : Decimal(5,4);
      profitCenterProduction            : String(20);
      profitCenterAdministration        : String(20);
      profitCenterSales                 : String(20);
      profitCenterRD                    : String(20);
      expenseAccountProduction          : String(20);
      expenseAccountAdministration      : String(20);
      expenseAccountSales               : String(20);
      expenseAccountRD                  : String(20);
      balanceAccountProductionDomestic     : String(20);
      balanceAccountAdministrationDomestic : String(20);
      balanceAccountSalesDomestic          : String(20);
      balanceAccountRDDomestic             : String(20);
      balanceAccountProductionForeign      : String(20);
      balanceAccountAdministrationForeign  : String(20);
      balanceAccountSalesForeign           : String(20);
      balanceAccountRDForeign              : String(20);
      responsibleNonOBRUser             : String(255);
      responsibleOBRUser                : String(255);
      deletedAt                         : Timestamp;
      deletedBy                         : String(255);
}
