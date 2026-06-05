using { com.bosch.accrual as db } from '../db/schema';

@path: '/accrual'
service AccrualService {
  // No actions needed - we use a custom Express endpoint for recalculate
  // (defined in service.js via cds.on('bootstrap'))
}
