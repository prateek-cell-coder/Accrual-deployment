const cds = require('@sap/cds')

module.exports = cds.service.impl(async function () {

  // ── Custom REST endpoint for recalculate ──
  // Mounted as an Express route on the cds-server bootstrap
  // POST /accrual/recalculate  Body: { rows: [...] }
  // Returns:                   { rows: [...] }  with lumpSumAccrual filled in
  cds.on('bootstrap', (app) => {

    // express.json() middleware is already attached by cds, but ensure it for this route
    app.post('/accrual/recalculate', (req, res) => {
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

    console.log('[accrual] Custom endpoint registered: POST /accrual/recalculate')
  })

})
