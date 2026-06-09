using { com.bosch.accrual as db } from '../db/schema';

@path: '/odata/v4/mapping'
service MappingService {

  entity BaseCompanyCode  as projection on db.BaseCompanyCode;
  entity LumpSumMapping   as projection on db.LumpSumMapping;

  @readonly entity BaseCompanyCode_History as projection on db.BaseCompanyCode_History;
  @readonly entity LumpSumMapping_History  as projection on db.LumpSumMapping_History;

}