const cds = require('@sap/cds')
const { v4: uuidv4 } = require('uuid')

module.exports = cds.service.impl(async function () {

  const { BaseCompanyCode, BaseCompanyCode_History,
          LumpSumMapping,  LumpSumMapping_History } = this.entities

  // Helper: capture row before delete and archive into history
  function makeArchiveHook(activeEntity, historyEntity, keyFields) {
    return async (req, next) => {
      const keys = req.data || {}
      const where = {}
      for (const k of keyFields) {
        if (keys[k] !== undefined) where[k] = keys[k]
      }
      // Read the row(s) about to be deleted
      const rows = await SELECT.from(activeEntity).where(where)
      // Let CAP perform the actual delete
      const result = await next()
      // Archive
      const user = (req.user && req.user.id) || 'anonymous'
      const now  = new Date().toISOString()
      for (const r of rows) {
        const archived = { ...r, historyId: uuidv4(), deletedAt: now, deletedBy: user }
        // Drop CAP-managed fields that don't exist on history entity
        delete archived.createdAt
        delete archived.createdBy
        delete archived.modifiedAt
        delete archived.modifiedBy
        await INSERT.into(historyEntity).entries(archived)
      }
      return result
    }
  }

  this.on('DELETE', 'BaseCompanyCode',
    makeArchiveHook('BaseCompanyCode', 'BaseCompanyCode_History', ['companyCode', 'SAPSystem']))

  this.on('DELETE', 'LumpSumMapping',
    makeArchiveHook('LumpSumMapping', 'LumpSumMapping_History', ['operationalDivision', 'postingCompanyCode', 'system']))

})
