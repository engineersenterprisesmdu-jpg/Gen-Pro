import { AppDatabase, BankDetails, Site, ClientDivision, Client } from '../types';

/**
 * Resolves the effective Bank Account ID using the 5-step hierarchy:
 * 1. Receipt-level override (paymentBankId)
 * 2. Site.bankAccountId (if set)
 * 3. ClientDivision.defaultBankAccountId (if site belongs to a division with one set)
 * 4. Client.defaultBankAccountId
 * 5. CompanyConfig.defaultBankAccountId (ultimate fallback)
 */
export function resolveBankAccountId(
  db: AppDatabase,
  siteId?: string,
  receiptBankId?: string
): string | undefined {
  // 1. Receipt-level override
  if (receiptBankId) return receiptBankId;

  if (siteId) {
    const site = db.sites?.find(s => s.id === siteId);
    if (site) {
      // 2. Site.bankAccountId
      if (site.bankAccountId) {
        return site.bankAccountId;
      }

      // 3. ClientDivision.defaultBankAccountId
      if (site.divisionId) {
        const division = db.clientDivisions?.find(d => d.id === site.divisionId);
        if (division?.defaultBankAccountId) {
          return division.defaultBankAccountId;
        }
      }

      // 4. Client.defaultBankAccountId
      if (site.clientId) {
        const client = db.clients?.find(c => c.id === site.clientId);
        if (client?.defaultBankAccountId) {
          return client.defaultBankAccountId;
        }
      }
    }
  }

  // 5. CompanyConfig.defaultBankAccountId
  return db.company.defaultBankAccountId || db.bankAccounts?.[0]?.id || db.company.bankDetails?.id;
}

/**
 * Resolves the BankDetails object corresponding to the resolved bank ID.
 */
export function resolveBankAccount(
  db: AppDatabase,
  siteId?: string,
  receiptBankId?: string
): BankDetails | undefined {
  const bankId = resolveBankAccountId(db, siteId, receiptBankId);
  if (!bankId) return db.company.bankDetails;

  const foundInList = db.bankAccounts?.find(b => b.id === bankId);
  if (foundInList) return foundInList;

  if (db.company.bankDetails && db.company.bankDetails.id === bankId) {
    return db.company.bankDetails;
  }

  return db.bankAccounts?.[0] || db.company.bankDetails;
}
