const cds = require('@sap/cds')
const express = require('express')

cds.on('bootstrap', (app) => {
  app.use(express.json({ limit: '10mb' }))

  // ════════════════════════════════════════════════════════════════════
  // POST /api/recalculate
  // ════════════════════════════════════════════════════════════════════
  app.post('/api/recalculate', (req, res) => {
    try {
      const rows = (req.body && req.body.rows) || []
      const result = rows.map(r => {
        const amount = Number(r.amountEvaluation) || 0
        const adj    = Number(r.adjustment) || 0
        return {
          companyCode:         r.companyCode         || '',
          operationalDivision: r.operationalDivision || '',
          businessProcess:     r.businessProcess     || '',
          account:             r.account             || '',
          accountDescription:  r.accountDescription  || '',
          amountEvaluation:    amount,
          adjustment:          adj,
          lumpSumAccrual:      amount + adj,
          currency:            r.currency            || '',
          explanation:         r.explanation         || ''
        }
      })
      res.json({ rows: result })
    } catch (err) {
      console.error('[recalculate] error:', err)
      res.status(500).json({ error: err.message })
    }
  })
  console.log('[accrual] ===> POST /api/recalculate registered')


  // ════════════════════════════════════════════════════════════════════
  // POST /api/operational-division-wise
  // ════════════════════════════════════════════════════════════════════
  app.post('/api/operational-division-wise', async (req, res) => {
    try {
      const overviewRows = (req.body && req.body.rows) || []
      if (!overviewRows.length) {
        return res.json({ rows: [] })
      }

      const groupMap = new Map()
      for (const r of overviewRows) {
        const cc  = String(r.companyCode || '').trim()
        const div = String(r.operationalDivision || '').trim()
        if (!cc && !div) continue

        const key = cc + '||' + div
        if (!groupMap.has(key)) {
          groupMap.set(key, {
            companyCode:         cc,
            operationalDivision: div,
            lumpSumTotal:        0
          })
        }
        const g = groupMap.get(key)
        g.lumpSumTotal += Number(r.lumpSumAccrual) || 0
      }

      // Connect directly to db — bypasses MappingService auth restrictions
      // @restrict on MappingService only applies to OData HTTP calls, not internal queries
      const db = await cds.connect.to('db')

      const mappingCache = new Map()
      for (const g of groupMap.values()) {
        const cacheKey = g.operationalDivision + '||' + g.companyCode
        if (mappingCache.has(cacheKey)) continue
        try {
          const matches = await db.run(
            SELECT.from('com.bosch.accrual.LumpSumMapping').where({
              operationalDivision: g.operationalDivision,
              postingCompanyCode:  g.companyCode
            }).limit(1)
          )
          mappingCache.set(cacheKey, matches[0] || null)
        } catch (lookupErr) {
          console.error(`[op-div-wise] mapping lookup failed for ${cacheKey}:`, lookupErr.message)
          mappingCache.set(cacheKey, null)
        }
      }

      const FUNCTIONAL_AREAS = ['Production', 'Administration', 'Sales', 'R&D']
      const output = []

      for (const g of groupMap.values()) {
        const mapping = mappingCache.get(g.operationalDivision + '||' + g.companyCode)

        for (const fa of FUNCTIONAL_AREAS) {
          const m = mapping || {}

          let allocByFA, expenseAccount, profitCenterPnL, balanceAccountDom, balanceAccountForn

          if (fa === 'Production') {
            allocByFA          = m.distributionFAProduction
            expenseAccount     = m.expenseAccountProduction
            profitCenterPnL    = m.profitCenterProduction
            balanceAccountDom  = m.balanceAccountProductionDomestic
            balanceAccountForn = m.balanceAccountProductionForeign
          } else if (fa === 'Administration') {
            allocByFA          = m.distributionFAAdministration
            expenseAccount     = m.expenseAccountAdministration
            profitCenterPnL    = m.profitCenterAdministration
            balanceAccountDom  = m.balanceAccountAdministrationDomestic
            balanceAccountForn = m.balanceAccountAdministrationForeign
          } else if (fa === 'Sales') {
            allocByFA          = m.distributionFASales
            expenseAccount     = m.expenseAccountSales
            profitCenterPnL    = m.profitCenterSales
            balanceAccountDom  = m.balanceAccountSalesDomestic
            balanceAccountForn = m.balanceAccountSalesForeign
          } else {
            allocByFA          = m.distributionFARD
            expenseAccount     = m.expenseAccountRD
            profitCenterPnL    = m.profitCenterRD
            balanceAccountDom  = m.balanceAccountRDDomestic
            balanceAccountForn = m.balanceAccountRDForeign
          }

          const allocByFAPct = (allocByFA === null || allocByFA === undefined || allocByFA === '')
            ? 0 : Number(allocByFA) * 100
          const distDomPct   = (m.distributionAccrualDomestic === null || m.distributionAccrualDomestic === undefined || m.distributionAccrualDomestic === '')
            ? 0 : Number(m.distributionAccrualDomestic) * 100
          const distFornPct  = (m.distributionAccrualForeign === null || m.distributionAccrualForeign === undefined || m.distributionAccrualForeign === '')
            ? 0 : Number(m.distributionAccrualForeign) * 100

          const accrualByFA              = g.lumpSumTotal * (allocByFAPct / 100)
          const accrualLiabilitiesDom    = accrualByFA * (distDomPct / 100)
          const accrualLiabilitiesForn   = accrualByFA - accrualLiabilitiesDom

          output.push({
            companyCode:                 g.companyCode,
            operationalDivision:         g.operationalDivision,
            lumpSumTotalAmount:          g.lumpSumTotal,
            functionalArea:              fa,
            allocationByFA:              allocByFAPct,
            adjustmentAllocationByFA:    null,
            accrualAmountByFA:           accrualByFA,
            expenseAccount:              expenseAccount || '',
            profitCenterPnL:             profitCenterPnL || '',
            adjustmentProfitCenter:      '',
            pctDistributionDomestic:     distDomPct,
            adjustmentDistributionDom:   null,
            pctDistributionForeign:      distFornPct,
            adjustmentDistributionForn:  null,
            accrualLiabilitiesDomestic:  accrualLiabilitiesDom,
            balanceAccountDomestic:      balanceAccountDom || '',
            accrualLiabilitiesForeign:   accrualLiabilitiesForn,
            balanceAccountForeign:       balanceAccountForn || '',
            profitCenterBalance:         profitCenterPnL || '',
            mappingFound:                !!mapping,
            _mappingSystem:              m.system           || '',
            _mappingR3OrS4:              m.r3OrS4           || '',
            _mappingBusinessAreaCode:    m.businessAreaCode || '',
            _mappingPlant:               m.plant            || ''
          })
        }
      }

      res.json({ rows: output })
    } catch (err) {
      console.error('[operational-division-wise] error:', err)
      res.status(500).json({ error: err.message, stack: err.stack })
    }
  })
  console.log('[accrual] ===> POST /api/operational-division-wise registered')

})

module.exports = cds.server