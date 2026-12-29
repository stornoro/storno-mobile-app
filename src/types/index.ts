import type { DocumentStatus, DocumentType, InvoiceDirection } from './enums'

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totals?: {
    subtotal: string
    vatTotal: string
    total: string
    totalReceivable?: string
    totalPayable?: string
  }
  currency?: string
  distinctCurrencies?: string[]
}

export interface WhiteLabelBranding {
  appName?: string | null
  logoUrl?: string | null
  primaryColor?: string | null
  removeBranding?: boolean
}

export interface UserOrganization {
  id: string
  name: string
  slug: string
  createdAt: string
  whiteLabel?: WhiteLabelBranding | null
}

export interface PlanFeatures {
  maxCompanies: number
  maxUsersPerOrg: number
  autoSync: boolean
  syncIntervalSeconds: number
  maxInvoicesPerMonth: number
  mobileApp: boolean
  pdfGeneration: boolean
  signatureVerification: boolean
  apiAccess: boolean
  realtimeNotifications: boolean
  paymentLinks: boolean
  emailSending: boolean
  emailTemplates: boolean
  reports: boolean
  recurringInvoices: boolean
  importExport: boolean
  backupRestore: boolean
  bankStatements: boolean
  exchangeRates: boolean
  webhooks: boolean
  selfHostingLicense: boolean
  whiteLabel: boolean
  prioritySupport: boolean
}

export interface PlanStatus {
  plan: 'free' | 'freemium' | 'starter' | 'professional' | 'business' | 'trial'
  features: PlanFeatures
  trialEndsAt?: string
  trialActive?: boolean
  trialDaysLeft?: number
}

export interface User {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  phone: string | null
  locale: string
  timezone: string
  respectQuietHours?: boolean
  roles: string[]
  active: boolean
  emailVerified: boolean
  mfaEnabled?: boolean
  hasPassword?: boolean
  passwordLocked?: boolean
  avatarUrl?: string | null
  production: boolean
  createdAt: string
  updatedAt: string | null
  lastConnectedAt: string | null
  organization?: UserOrganization
  plan?: PlanStatus
  permissions?: string[]
  currentRole?: string | null
}

export interface Company {
  id: string
  name: string
  cif: number
  /** company = CUI with ANAF data; individual = an individual person identified by CNP */
  type?: 'company' | 'individual'
  isIndividual?: boolean
  registrationNumber: string | null
  vatPayer: boolean
  vatCode: string | null
  address: string | null
  city: string
  state: string
  country: string
  sector: string | null
  phone: string | null
  email: string | null
  website: string | null
  capitalSocial: string | null
  vatOnCollection: boolean
  oss: boolean
  vatIn: string | null
  eoriCode: string | null
  representative: string | null
  representativeRole: string | null
  caenCode?: string | null
  /** VAT return period; drives D300/D394 deadlines in the fiscal calendar */
  vatPeriod?: 'monthly' | 'quarterly'
  /** Income/profit tax period; drives the D100 deadline */
  incomeTaxPeriod?: 'monthly' | 'quarterly'
  /** With employees the D112 deadline applies every month */
  hasEmployees?: boolean
  bankName: string | null
  bankAccount: string | null
  bankBic: string | null
  defaultCurrency: string
  syncEnabled: boolean
  lastSyncedAt: string | null
  syncDaysBack: number
  archiveEnabled: boolean
  archiveRetentionYears: number | null
  efacturaDelayHours: number | null
  /** Overdue invoices are chased by email on the steps below. */
  overdueRemindersEnabled?: boolean
  overdueReminderSteps?: Array<{ days: number; subject: string | null; body: string | null }>
  /** The company uses only the ANAF token bound to it (exclusive link). */
  anafTokenExclusive?: boolean
  enabledModules?: string[] | null
  isReadOnly?: boolean
  deletedAt?: string | null
  hardDeleteAt?: string | null
  stripeConnect?: {
    connected: boolean
    chargesEnabled: boolean
    paymentEnabledByDefault: boolean
  } | null
}

export interface Client {
  id: string
  type: 'company' | 'individual'
  name: string
  cui: string | null
  cnp: string | null
  vatCode: string | null
  isVatPayer: boolean
  registrationNumber: string | null
  address: string | null
  city: string | null
  county: string | null
  country: string
  postalCode: string | null
  email: string | null
  phone: string | null
  bankName: string | null
  bankAccount: string | null
  defaultPaymentTermDays: number | null
  /** The company's automatic overdue reminders skip this client. */
  overdueRemindersDisabled?: boolean
  notes: string | null
  idNumber: string | null
  currency: string | null
  source: string
  lastSyncedAt: string | null
  viesValid: boolean | null
  viesValidatedAt: string | null
  viesName: string | null
  createdAt: string
  updatedAt: string | null
  invoiceCount?: number
  invoiceTotal?: number
}

export interface Product {
  id: string
  name: string
  code: string | null
  description: string | null
  unitOfMeasure: string
  defaultPrice: string
  currency: string
  vatRate: string
  vatCategoryCode: string
  isService: boolean
  isActive: boolean
  usage: string
  ncCode: string | null
  cpvCode: string | null
  color: string | null
  category: ProductCategory | null
  /** Romanian SGR (Sistem Garantie-Returnare) deposit per unit, e.g. "0.50".
   *  Null when the product is not subject to SGR. The deposit appears as a
   *  separate VAT-exempt line on receipts when this product is sold. */
  sgrAmount: string | null
  source: string
  lastSyncedAt: string | null
  createdAt: string
  updatedAt: string | null
}

export interface ProductCategory {
  id: string
  name: string
  color: string | null
  sortOrder: number
}

export interface NcCode {
  cod: string
  denumire: string
}

export interface CpvCode {
  cod: string
  denumire: string
}

export interface InvoiceLine {
  id: string
  position: number
  description: string
  quantity: string
  unitOfMeasure: string
  unitPrice: string
  vatRate: string
  vatCategoryCode: string
  vatAmount: string
  lineTotal: string
  discount: string
  discountPercent: string
  vatIncluded?: boolean
  productId?: string | null
  productCode?: string | null
}

export interface Supplier {
  id: string
  name: string
  cif: string | null
  vatCode: string | null
  isVatPayer: boolean
  registrationNumber: string | null
  address: string | null
  city: string | null
  county: string | null
  country: string
  postalCode: string | null
  email: string | null
  phone: string | null
  bankName: string | null
  bankAccount: string | null
  notes: string | null
  source: string
  lastSyncedAt: string | null
  createdAt: string
  updatedAt: string | null
}

export interface DocumentSeries {
  id: string
  prefix: string
  currentNumber: number
  nextNumber: string
  type: string
  active: boolean
  source: string
  createdAt: string
  updatedAt: string | null
}

export interface ValidationError {
  message: string
  source: string
  ruleId?: string
  location?: string
}

export interface ValidationResponse {
  valid: boolean
  errors: ValidationError[]
  warnings: string[]
  schematronAvailable: boolean
}

export interface EmailTemplate {
  id: string
  name: string
  subject: string
  body: string
  isDefault: boolean
}

export interface EmailLog {
  id: string
  invoiceId: string | null
  invoiceNumber: string | null
  toEmail: string
  ccEmails: string[] | null
  bccEmails: string[] | null
  subject: string
  sentAt: string
  status: string
  templateUsed: string | null
  sentByEmail: string | null
  errorMessage: string | null
  sesMessageId: string | null
  fromEmail: string | null
  fromName: string | null
  events: EmailEvent[]
}

export interface EmailEvent {
  id: string
  eventType: string
  bounceType: string | null
  bounceSubType: string | null
  timestamp: string
  recipients: string[] | null
  userAgent: string | null
  eventDetail: string | null
  linkClicked: string | null
  createdAt: string
}

export interface ApiKey {
  id: string
  name: string
  token?: string
  tokenPrefix: string
  scopes: string[]
  lastUsedAt: string | null
  expireAt: string | null
  revokedAt: string | null
  createdAt: string
}

export interface ApiKeyScope {
  value: string
  label: string
  category: string
}

export interface OAuth2Client {
  id: string
  name: string
  description: string | null
  clientId: string
  clientSecretPrefix: string | null
  clientType: 'confidential' | 'public'
  redirectUris: string[]
  scopes: string[]
  websiteUrl: string | null
  logoUrl: string | null
  isActive: boolean
  revokedAt: string | null
  createdAt: string
}

export interface OAuth2ClientWithSecret extends OAuth2Client {
  clientSecret: string
}

export interface BankAccount {
  id: string
  iban: string | null
  bankName: string | null
  currency: string
  isDefault: boolean
  source: string
  type: 'bank' | 'cash'
  openingBalance: string | null
  openingBalanceDate: string | null
  createdAt: string
  updatedAt: string | null
}

export interface VatRate {
  id: string
  rate: string
  label: string
  categoryCode: string
  isDefault: boolean
  isActive: boolean
  position: number
}

export interface InvoiceAttachment {
  id: string
  filename: string
  mimeType: string | null
  description: string | null
  size: number | null
}

export interface Payment {
  id: string
  amount: string
  currency: string
  paymentDate: string
  paymentMethod: string
  reference: string | null
  notes: string | null
  isReconciled: boolean
  createdAt: string
  /** The chitanță issued for this (cash) payment, if any */
  receiptNumber?: string | null
  receiptDate?: string | null
  receiptSeriesId?: string | null
  receiptIssuedAt?: string | null
}

export interface Invoice {
  id: string
  /** Set on a refund (storno) invoice: the invoice it reverses. */
  parentDocumentId?: string | null
  parentDocumentNumber?: string | null
  /** Refund invoices issued against this one. */
  refundInvoices?: { id: string; number: string }[]
  documentType: DocumentType
  status: DocumentStatus
  direction: InvoiceDirection | null
  number: string
  senderCif: string | null
  receiverCif: string | null
  senderName: string | null
  receiverName: string | null
  clientName: string | null
  subtotal: string
  vatTotal: string
  total: string
  discount: string
  currency: string
  issueDate: string
  dueDate: string | null
  notes: string | null
  paymentTerms: string | null
  exchangeRate: string | null
  language: string
  anafMessageId: string | null
  anafUploadId: string | null
  anafDownloadId: string | null
  anafStatus: string | null
  syncedAt: string | null
  isDuplicate: boolean
  isLateSubmission: boolean
  amountPaid: string
  balance: string
  paidAt: string | null
  paymentMethod: string | null
  payments?: Payment[]
  cancelledAt: string | null
  cancellationReason: string | null
  invoiceTypeCode: string | null
  scheduledSendAt: string | null
  scheduledEmailAt: string | null
  /** The company's automatic overdue reminders skip this invoice. */
  overdueRemindersDisabled?: boolean
  /** Latest reminder step sent, in days after the due date. */
  lastOverdueReminderDays?: number | null
  lastOverdueReminderAt?: string | null
  deliveryLocation: string | null
  projectReference: string | null
  payeeBankAccount: string | null
  payeeBankName: string | null
  lines: InvoiceLine[]
  client: Client | null
  supplier: Supplier | null
  documentSeries: DocumentSeries | null
  attachments: InvoiceAttachment[]
  createdAt: string
  updatedAt: string | null
}

export interface EFacturaMessage {
  id: string
  anafMessageId: string
  messageType: string
  cif: string
  details: string | null
  uploadId: string | null
  status: string
  errorMessage: string | null
  invoice: { id: string; number: string } | null
  createdAt: string
}

export interface VatBucket {
  taxableBase: string
  vatAmount: string
}

export interface VatTotalBucket {
  taxableBase: string
  vatAmount: string
  total: string
}

export interface VatReportParams {
  year?: number
  month?: number
  quarter?: number
  period?: 'year'
  from?: string
  to?: string
  direction?: 'outgoing' | 'incoming'
  clientId?: string
  supplierId?: string
  currency?: string
  vatRate?: number
  documentType?: 'invoice' | 'credit_note'
  finalOnly?: 0 | 1
}

export interface VatReportFilters {
  direction: 'outgoing' | 'incoming' | null
  clientId: string | null
  supplierId: string | null
  currency: string | null
  vatRate: string | null
  documentType: 'invoice' | 'credit_note' | null
  finalOnly: boolean
}

export interface VatReport {
  period: string
  from: string
  to: string
  filters: VatReportFilters
  currencies: string[]
  outgoing: Record<string, VatBucket>
  incoming: Record<string, VatBucket>
  totals: {
    outgoing: VatTotalBucket
    incoming: VatTotalBucket
  }
  netVat: string
  invoiceCount: {
    outgoing: number
    incoming: number
  }
  /** Rates configured and legal in the period plus the rates in use, highest first. */
  availableVatRates?: string[]
}

// ── VAT OSS (One Stop Shop) quarterly report ─────────────────────────
export interface VatOssRateRow {
  vatRate: string
  currency: string
  taxableBase: string
  vatAmount: string
  taxableBaseEur: string | null
  vatAmountEur: string | null
}

export interface VatOssCountry {
  country: string
  rates: VatOssRateRow[]
  taxableBaseEur: string | null
  vatAmountEur: string | null
  invoiceCount: number
}

export interface VatOssReport {
  period: string
  year: number
  quarter: number
  from: string
  to: string
  ossEnabled: boolean
  currency: 'EUR'
  exchange: {
    date: string | null
    rates: Record<string, { eurPerUnit: string; unitsPerEur: string }>
    missing: string[]
    source: string
  }
  countries: VatOssCountry[]
  totals: {
    taxableBaseEur: string | null
    vatAmountEur: string | null
    invoiceCount: number
    complete: boolean
  }
  payment: {
    iban: string
    bic: string
    bank: string
    beneficiary: string
    beneficiaryCif: string
    currency: string
    dueDate: string
    reference: string
  }
}

// ── Sales Analysis Report ────────────────────────────────────────────
export interface SalesKpiAnnualTotal {
  amount: string
  year: number
  prevAmount: string
  prevYear: number
}

export interface SalesKpiPeriodBlock {
  subtotal: string
  vatTotal: string
  total: string
  count: number
}

export interface SalesKpiSummary {
  annualTotal: SalesKpiAnnualTotal
  periodInvoiced: SalesKpiPeriodBlock
  // Payments received in the period: count = invoices paid, paymentCount = the payments.
  periodCollected: SalesKpiPeriodBlock & { paymentCount?: number }
  periodOutstanding: SalesKpiPeriodBlock
}

export interface MonthlyRevenueItem {
  month: string
  invoiced: string
  collected: string
}

export interface SalesRecentInvoice {
  id: string
  number: string
  issueDate: string
  clientName: string | null
  total: string
  currency: string
  status: string
  paidAt: string | null
}

export interface TopClientItem {
  clientId: string | null
  clientName: string | null
  total: string
  count: number
}

export interface TopProductItem {
  description: string
  productCode: string | null
  total: string
  quantity: string
}

export interface SalesAnalysisReport {
  period: { dateFrom: string; dateTo: string }
  kpiSummary: SalesKpiSummary
  monthlyRevenue: MonthlyRevenueItem[]
  recentInvoices: SalesRecentInvoice[]
  topClients: TopClientItem[]
  topProducts: TopProductItem[]
}

// ── Balance Analysis ───────────────────────────────────────────────
export interface TrialBalance {
  id: string;
  year: number;
  month: number;
  originalFilename: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  totalAccounts: number;
  error: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface BalanceIndicators {
  revenue: string;
  expenses: string;
  netProfit: string;
  turnover: string;
  salaries: string;
  profitTax: string;
  supplierDebts: string;
  clientReceivables: string;
  bankBalance: string;
  cashBalance: string;
}

export interface BalanceMonthlyEvolution {
  month: number;
  revenue: string;
  expenses: string;
  profit: string;
}

export interface BalanceProfitability {
  profitMargin: number;
  expenseRatio: number;
  salaryRatio: number;
}

export interface BalanceTopExpense {
  accountCode: string;
  accountName: string;
  amount: string;
  percentage: number;
}

export interface BalanceYoyComparison {
  currentYear: number;
  previousYear: number;
  current: { revenue: string; expenses: string; profit: string };
  previous: { revenue: string; expenses: string; profit: string };
  changes: { revenue: number; expenses: number; profit: number };
}

export type RatioStatus = 'normal' | 'warning' | 'critical' | 'na';

export interface RatioValue {
  value: number | null;
  status: RatioStatus;
}

export interface AmountValue {
  value: string | null;
  status: RatioStatus;
}

export interface BalanceSheet {
  hasData: boolean;
  currentAssets: string;
  fixedAssets: string;
  totalAssets: string;
  inventory: string;
  receivables: string;
  cash: string;
  bank: string;
  securities: string;
  currentLiabilities: string;
  longTermDebt: string;
  totalLiabilities: string;
  supplierDebts: string;
  salaryDebts: string;
  taxDebts: string;
  vatPayable: string;
  shortTermDebt: string;
  equity: string;
  depreciation: string;
  interestExpense: string;
  cogs: string;
  servicesExpense: string;
}

export interface BalanceLiquidity {
  hasData: boolean;
  currentRatio?: RatioValue;
  quickRatio?: RatioValue;
  cashRatio?: RatioValue;
  workingCapital?: AmountValue;
  workingCapitalLongTerm?: AmountValue;
  workingCapitalRequirement?: AmountValue;
  netCash?: AmountValue;
}

export interface BalanceSolvency {
  hasData: boolean;
  debtToEquity?: RatioValue;
  financialAutonomy?: RatioValue;
  debtRatio?: RatioValue;
  generalSolvency?: RatioValue;
  interestCoverage?: RatioValue;
}

export interface BalanceProfitabilityRatios {
  hasData: boolean;
  grossMargin?: RatioValue;
  operatingMargin?: RatioValue;
  ebitdaMargin?: RatioValue;
  netMargin?: RatioValue;
  returnOnAssets?: RatioValue;
  returnOnEquity?: RatioValue;
  returnOnCapitalEmployed?: RatioValue;
  ebit?: string;
  ebitda?: string;
}

export interface BalanceEfficiency {
  hasData: boolean;
  assetTurnover?: RatioValue;
  fixedAssetTurnover?: RatioValue;
  inventoryTurnover?: RatioValue;
  inventoryDays?: RatioValue;
  dso?: RatioValue;
  dpo?: RatioValue;
  cashConversionCycle?: RatioValue;
}

export interface BalanceFiscal {
  hasData: boolean;
  vatPayable?: AmountValue;
  salaryDebts?: AmountValue;
  stateTaxDebts?: AmountValue;
  microThreshold?: {
    isMicro: boolean;
    plafonEur: number;
    plafonRon: string;
    revenueEur: string;
    usagePercent: number;
    status: RatioStatus;
  };
  vatThreshold?: {
    isVatPayer: boolean;
    plafonRon: string;
    usagePercent: number;
    status: RatioStatus;
  };
}

export interface BalanceCashflow {
  hasData: boolean;
  cashRunwayMonths?: RatioValue;
  monthlyBurnRate?: AmountValue;
  breakEvenRevenue?: AmountValue;
  breakEvenMonths?: RatioValue;
  contributionRatePercent?: number;
  operatingLeverage?: RatioValue;
}

export interface BalanceAgingBucket {
  range: '0-30' | '31-60' | '61-90' | '90+';
  amount: string;
}

export interface BalanceAging {
  buckets: BalanceAgingBucket[];
  totalUnpaid: string;
  totalCount: number;
  countOver90: number;
  percentOver90: number;
  overdueStatus: RatioStatus;
  estimatedProvision: string;
}

export interface BalanceClientConcentration {
  top5SharePercent: number;
  top10SharePercent: number;
  top5Status: RatioStatus;
  topClients: Array<{ name: string; revenue: string; percent: number }>;
  totalRevenue: string;
}

export interface BalanceAnalysisReport {
  year: number;
  balances: TrialBalance[];
  indicators: BalanceIndicators;
  monthlyEvolution: BalanceMonthlyEvolution[];
  profitability: BalanceProfitability;
  topExpenses: BalanceTopExpense[];
  yoyComparison: BalanceYoyComparison;
  balanceSheet: BalanceSheet;
  liquidity: BalanceLiquidity;
  solvency: BalanceSolvency;
  profitabilityRatios: BalanceProfitabilityRatios;
  efficiency: BalanceEfficiency;
  fiscal: BalanceFiscal;
  cashflow: BalanceCashflow;
  aging: BalanceAging;
  concentration: BalanceClientConcentration;
  profitTaxEstimate: BalanceProfitTaxEstimate;
}

export interface SyncStatus {
  syncEnabled: boolean
  lastSyncedAt: string | null
  hasValidToken: boolean
  syncDaysBack: number
}

export interface PaymentSummary {
  outstandingCount: number
  outstandingAmount: string
  overdueCount: number
  overdueAmount: string
}

export interface PreviousPeriod {
  from: string
  to: string
  invoices: { total: number; incoming: number; outgoing: number }
  amounts: { total: string; vat: string }
  amountsByDirection: { incoming: string; outgoing: string }
  clientCount: number
  productCount: number
}

export interface DashboardStats {
  invoices: {
    total: number
    incoming: number
    outgoing: number
  }
  byStatus: Record<string, number>
  amounts: {
    total: string
    vat: string
  }
  amountsByDirection: {
    incoming: string
    outgoing: string
  }
  clientCount: number
  productCount: number
  lastSyncedAt: string | null
  syncEnabled: boolean
  recentActivity: DashboardRecentInvoice[]
  monthlyTotals: {
    month: string
    incoming: string
    outgoing: string
  }[]
  payments?: PaymentSummary
  previousPeriod?: PreviousPeriod | null
}

export interface AnafStatus {
  connected: boolean
  hasToken: boolean
  tokenCount: number
  nearestExpiry?: string | null
  hasExpiredTokens?: boolean
}

export interface AnafToken {
  id: string
  label: string | null
  expiresAt: string | null
  isExpired: boolean
  lastUsedAt: string | null
  createdAt: string | null
  validatedCifs: number[]
  /** Bound to one company by an exclusive link and used for it alone. */
  exclusive?: boolean
}

export interface AnafTokenLink {
  linkToken: string
  linkUrl?: string
  companyId?: string | null
  exclusive?: boolean
  expiresAt: string
}

export interface AnafTokenLinkStatus {
  expired: boolean
  used: boolean
  completed: boolean
  createdAt: string
  expiresAt: string
}

export interface DashboardRecentInvoice {
  id: string
  number: string
  direction: string
  total: string
  currency: string
  senderName: string | null
  receiverName: string | null
  status: DocumentStatus
  issueDate: string
  dueDate?: string | null
  amountPaid?: string
}

export interface InvoiceEvent {
  id: string
  type: string
  previousStatus: string | null
  newStatus: string | null
  metadata: Record<string, unknown> | null
  createdBy: string | null
  createdAt: string
}

export interface ClientDetailResponse {
  client: Client
  invoiceHistory: {
    id: string
    number: string
    issueDate: string
    total: string
    currency: string
    status: DocumentStatus
    direction: string
  }[]
  invoiceCount: number
  invoiceTotal: number
  deliveryNoteHistory: {
    id: string
    number: string
    issueDate: string
    total: string
    currency: string
    status: string
  }[]
  deliveryNoteCount: number
  receiptHistory: {
    id: string
    number: string
    issueDate: string
    total: string
    currency: string
    status: string
  }[]
  receiptCount: number
}

export interface SupplierDetailResponse {
  supplier: Supplier
  invoiceHistory: {
    id: string
    number: string
    issueDate: string
    total: string
    currency: string
    status: DocumentStatus
    direction: string
  }[]
  invoiceCount: number
  invoiceTotal: number
}

export interface SyncResult {
  success: boolean
  stats: SyncStats
}

export interface SyncStats {
  newInvoices: number
  skippedDuplicates: number
  newClients: number
  newProducts: number
  errors: string[]
}

export interface SyncProgress {
  processed: number
  total: number
  stats?: SyncStats
}

export interface SyncLogEntry {
  id: string
  number: string
  direction: string | null
  status: string
  syncedAt: string | null
  senderName: string | null
  receiverName: string | null
  total: string
  currency: string
}

// ── Recurring Invoice ─────────────────────────────────────────────
export interface RecurringInvoiceLine {
  id: string
  position: number
  description: string
  quantity: string
  unitOfMeasure: string
  unitPrice: string
  vatRate: string
  vatCategoryCode: string
  vatAmount: string
  lineTotal: string
  discount: string
  discountPercent: string
  referenceCurrency: string | null
  markupPercent: string | null
  priceRule: string
  priceExpression: string | null
  productId: string | null
  productCode: string | null
  productName: string | null
}

export interface RecurringInvoice {
  id: string
  /** Receiver typed by hand, when the invoice has no saved client. */
  receiverCif?: string | null
  receiverName?: string | null
  reference: string | null
  isActive: boolean
  documentType: string
  invoiceTypeCode: string | null
  currency: string
  dueDateType: string | null
  dueDateDays: number | null
  dueDateFixedDay: number | null
  frequency: string
  frequencyDay: number
  frequencyMonth: number | null
  nextIssuanceDate: string
  stopDate: string | null
  lastIssuedAt: string | null
  lastInvoiceNumber: string | null
  notes: string | null
  paymentTerms: string | null
  autoEmailEnabled: boolean
  autoEmailTime: string | null
  autoEmailDayOffset: number
  penaltyEnabled: boolean
  penaltyPercentPerDay: string | null
  penaltyGraceDays: number | null
  balance: string | null
  balanceStep: string | null
  subtotal: string
  vatTotal: string
  total: string
  estimatedSubtotal: string | null
  estimatedVatTotal: string | null
  estimatedTotal: string | null
  clientName: string | null
  client: Client | null
  documentSeries: DocumentSeries | null
  lines: RecurringInvoiceLine[]
  createdAt: string
  updatedAt: string | null
}

export interface RecurringInvoiceLinePayload {
  description: string
  quantity: string
  unitOfMeasure: string
  unitPrice: string
  vatRate: string
  vatCategoryCode: string
  discount: string
  discountPercent: string
  referenceCurrency?: string | null
  markupPercent?: string | null
  priceRule?: string
  priceExpression?: string | null
  productId?: string | null
  productCode?: string | null
}

export interface CreateRecurringInvoicePayload {
  reference?: string
  documentType?: string
  invoiceTypeCode?: string | null
  currency?: string
  clientId?: string
  documentSeriesId?: string
  dueDateType?: string
  dueDateDays?: number
  dueDateFixedDay?: number
  frequency: string
  frequencyDay: number
  frequencyMonth?: number
  nextIssuanceDate: string
  stopDate?: string
  notes?: string
  paymentTerms?: string
  autoEmailEnabled?: boolean
  autoEmailTime?: string | null
  autoEmailDayOffset?: number
  penaltyEnabled?: boolean
  penaltyPercentPerDay?: string | null
  penaltyGraceDays?: number | null
  lines: RecurringInvoiceLinePayload[]
  balance?: string | null
  balanceStep?: string | null
}

export interface UpdateRecurringInvoicePayload {
  reference?: string
  documentType?: string
  currency?: string
  clientId?: string
  documentSeriesId?: string
  dueDateType?: string | null
  dueDateDays?: number | null
  dueDateFixedDay?: number | null
  frequency?: string
  frequencyDay?: number
  frequencyMonth?: number | null
  nextIssuanceDate?: string
  stopDate?: string | null
  notes?: string | null
  paymentTerms?: string | null
  autoEmailEnabled?: boolean
  autoEmailTime?: string | null
  autoEmailDayOffset?: number
  penaltyEnabled?: boolean
  penaltyPercentPerDay?: string | null
  penaltyGraceDays?: number | null
  lines?: RecurringInvoiceLinePayload[]
}

export interface InvoiceLinePayload {
  description: string
  quantity: string
  unitOfMeasure: string
  unitPrice: string
  vatRate: string
  vatCategoryCode: string
  discount: string
  discountPercent: string
  vatIncluded?: boolean
}

export interface CreateInvoicePayload {
  documentSeriesId?: string
  documentType: string
  invoiceTypeCode?: string | null
  clientId?: string
  receiverName?: string
  receiverCif?: string
  parentDocumentId?: string
  issueDate: string
  dueDate?: string
  currency: string
  notes?: string
  paymentTerms?: string
  deliveryLocation?: string
  projectReference?: string
  scheduledEmailAt?: string | null
  lines: InvoiceLinePayload[]
}

export interface UpdateInvoicePayload {
  documentSeriesId?: string
  documentType?: string
  invoiceTypeCode?: string | null
  clientId?: string
  receiverName?: string
  receiverCif?: string
  issueDate?: string
  dueDate?: string
  currency?: string
  notes?: string
  paymentTerms?: string
  deliveryLocation?: string
  projectReference?: string
  lines?: InvoiceLinePayload[]
}

export interface InvoiceBroadcast {
  type: 'invoice.created' | 'invoice.updated' | 'invoice.validated' | 'invoice.rejected' | 'sync.completed'
  invoice?: { id: string; number: string; status: string; direction: string; total: string; currency: string }
  stats?: { newInvoices: number; skippedDuplicates: number; newClients: number; newProducts: number; errors: string[] }
}

export interface Passkey {
  id: string
  name: string | null
  createdAt: string
  lastUsedAt: string | null
}

// ── Proforma Invoice ─────────────────────────────────────────────
export interface ProformaInvoiceLine {
  id: string
  position: number
  description: string
  quantity: string
  unitOfMeasure: string
  unitPrice: string
  vatRate: string
  vatCategoryCode: string
  vatAmount: string
  lineTotal: string
  discount: string
  discountPercent: string
}

export interface ProformaInvoice {
  id: string
  number: string
  status: string
  currency: string
  issueDate: string
  dueDate: string | null
  validUntil: string | null
  subtotal: string
  vatTotal: string
  total: string
  discount: string
  notes: string | null
  paymentTerms: string | null
  client: Client | null
  documentSeries: DocumentSeries | null
  convertedInvoice: { id: string; number: string } | null
  sentAt: string | null
  acceptedAt: string | null
  rejectedAt: string | null
  cancelledAt: string | null
  expiredAt: string | null
  clientName: string | null
  lines: ProformaInvoiceLine[]
  createdAt: string
  updatedAt: string | null
}

export interface CreateProformaPayload {
  documentSeriesId?: string
  clientId?: string
  issueDate: string
  dueDate?: string
  validUntil?: string
  currency: string
  notes?: string
  paymentTerms?: string
  lines: InvoiceLinePayload[]
}

export interface UpdateProformaPayload {
  clientId?: string
  issueDate?: string
  dueDate?: string
  validUntil?: string
  currency?: string
  notes?: string | null
  paymentTerms?: string | null
  lines?: InvoiceLinePayload[]
}

// ── Delivery Note ─────────────────────────────────────────────
export interface DeliveryNoteLine {
  id: string;
  position: number;
  description: string;
  quantity: string;
  unitOfMeasure: string;
  unitPrice: string;
  vatRate: string;
  vatCategoryCode: string;
  vatAmount: string;
  lineTotal: string;
  discount: string;
  discountPercent: string;
  tariffCode?: string | null;
  purposeCode?: number | null;
  unitOfMeasureCode?: string | null;
  netWeight?: string | null;
  grossWeight?: string | null;
  valueWithoutVat?: string | null;
}

export interface DeliveryNote {
  id: string;
  number: string;
  status: string;
  currency: string;
  issueDate: string;
  dueDate: string | null;
  subtotal: string;
  vatTotal: string;
  total: string;
  discount: string;
  notes: string | null;
  mentions: string | null;
  internalNote: string | null;
  deliveryLocation: string | null;
  projectReference: string | null;
  issuerName: string | null;
  issuerId: string | null;
  salesAgent: string | null;
  deputyName: string | null;
  deputyIdentityCard: string | null;
  deputyAuto: string | null;
  exchangeRate: string | null;
  client: Client | null;
  documentSeries: DocumentSeries | null;
  convertedInvoice: { id: string; number: string } | null;
  issuedAt: string | null;
  cancelledAt: string | null;
  clientName: string | null;
  etransportOperationType?: number | null;
  etransportVehicleNumber?: string | null;
  etransportTrailer1?: string | null;
  etransportTrailer2?: string | null;
  etransportTransporterCountry?: string | null;
  etransportTransporterCode?: string | null;
  etransportTransporterName?: string | null;
  etransportTransportDate?: string | null;
  etransportStartCounty?: number | null;
  etransportStartLocality?: string | null;
  etransportStartStreet?: string | null;
  etransportStartNumber?: string | null;
  etransportStartOtherInfo?: string | null;
  etransportStartPostalCode?: string | null;
  etransportEndCounty?: number | null;
  etransportEndLocality?: string | null;
  etransportEndStreet?: string | null;
  etransportEndNumber?: string | null;
  etransportEndOtherInfo?: string | null;
  etransportEndPostalCode?: string | null;
  etransportUit?: string | null;
  etransportStatus?: string | null;
  etransportErrorMessage?: string | null;
  etransportSubmittedAt?: string | null;
  lines: DeliveryNoteLine[];
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateDeliveryNotePayload {
  documentSeriesId?: string;
  clientId?: string;
  issueDate: string;
  dueDate?: string;
  currency: string;
  notes?: string;
  mentions?: string;
  deliveryLocation?: string;
  projectReference?: string;
  issuerName?: string;
  issuerId?: string;
  salesAgent?: string;
  deputyName?: string;
  deputyIdentityCard?: string;
  deputyAuto?: string;
  etransportOperationType?: number | null;
  etransportVehicleNumber?: string | null;
  etransportTrailer1?: string | null;
  etransportTrailer2?: string | null;
  etransportTransporterCountry?: string | null;
  etransportTransporterCode?: string | null;
  etransportTransporterName?: string | null;
  etransportTransportDate?: string | null;
  etransportStartCounty?: number | null;
  etransportStartLocality?: string | null;
  etransportStartStreet?: string | null;
  etransportStartNumber?: string | null;
  etransportStartOtherInfo?: string | null;
  etransportStartPostalCode?: string | null;
  etransportEndCounty?: number | null;
  etransportEndLocality?: string | null;
  etransportEndStreet?: string | null;
  etransportEndNumber?: string | null;
  etransportEndOtherInfo?: string | null;
  etransportEndPostalCode?: string | null;
  lines: InvoiceLinePayload[];
}

export interface UpdateDeliveryNotePayload {
  clientId?: string;
  issueDate?: string;
  dueDate?: string;
  currency?: string;
  notes?: string | null;
  mentions?: string | null;
  deliveryLocation?: string | null;
  projectReference?: string | null;
  issuerName?: string | null;
  issuerId?: string | null;
  salesAgent?: string | null;
  deputyName?: string | null;
  deputyIdentityCard?: string | null;
  deputyAuto?: string | null;
  etransportOperationType?: number | null;
  etransportVehicleNumber?: string | null;
  etransportTrailer1?: string | null;
  etransportTrailer2?: string | null;
  etransportTransporterCountry?: string | null;
  etransportTransporterCode?: string | null;
  etransportTransporterName?: string | null;
  etransportTransportDate?: string | null;
  etransportStartCounty?: number | null;
  etransportStartLocality?: string | null;
  etransportStartStreet?: string | null;
  etransportStartNumber?: string | null;
  etransportStartOtherInfo?: string | null;
  etransportStartPostalCode?: string | null;
  etransportEndCounty?: number | null;
  etransportEndLocality?: string | null;
  etransportEndStreet?: string | null;
  etransportEndNumber?: string | null;
  etransportEndOtherInfo?: string | null;
  etransportEndPostalCode?: string | null;
  lines?: InvoiceLinePayload[];
}

// ── Receipt (Bon Fiscal) ─────────────────────────────────────────
export interface ReceiptLine {
  id: string;
  position: number;
  description: string;
  quantity: string;
  unitOfMeasure: string;
  unitPrice: string;
  vatRate: string;
  vatCategoryCode: string;
  vatAmount: string;
  lineTotal: string;
  discount: string;
  discountPercent: string;
}

export interface Receipt {
  id: string;
  number: string;
  status: string;
  currency: string;
  issueDate: string;
  subtotal: string;
  vatTotal: string;
  total: string;
  discount: string;
  notes: string | null;
  mentions: string | null;
  internalNote: string | null;
  projectReference: string | null;
  issuerName: string | null;
  issuerId: string | null;
  salesAgent: string | null;
  exchangeRate: string | null;
  paymentMethod: string | null;
  cashPayment: string | null;
  cardPayment: string | null;
  otherPayment: string | null;
  cashRegisterName: string | null;
  fiscalNumber: string | null;
  customerName: string | null;
  customerCif: string | null;
  client: Client | null;
  documentSeries: DocumentSeries | null;
  convertedInvoice: { id: string; number: string; status: string } | null;
  refundOf: { id: string; number: string } | null;
  refundedBy: Array<{ id: string; number: string }>;
  issuedAt: string | null;
  cancelledAt: string | null;
  lines: ReceiptLine[];
  clientName: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateReceiptPayload {
  documentSeriesId?: string;
  clientId?: string;
  issueDate: string;
  currency: string;
  notes?: string;
  mentions?: string;
  internalNote?: string;
  projectReference?: string;
  issuerName?: string;
  issuerId?: string;
  salesAgent?: string;
  paymentMethod?: string;
  cashPayment?: string;
  cardPayment?: string;
  otherPayment?: string;
  cashRegisterName?: string;
  fiscalNumber?: string;
  customerName?: string;
  customerCif?: string;
  idempotencyKey?: string;
  lines: InvoiceLinePayload[];
}

export interface UpdateReceiptPayload {
  clientId?: string;
  issueDate?: string;
  currency?: string;
  notes?: string | null;
  mentions?: string | null;
  projectReference?: string | null;
  paymentMethod?: string | null;
  cashPayment?: string | null;
  cardPayment?: string | null;
  otherPayment?: string | null;
  cashRegisterName?: string | null;
  fiscalNumber?: string | null;
  customerName?: string | null;
  customerCif?: string | null;
  lines?: InvoiceLinePayload[];
}

export interface Notification {
  id: string
  type: string
  channel: string
  title: string
  message: string
  from: string | null
  link: string | null
  data: Record<string, unknown> | null
  isRead: boolean
  readAt: string | null
  sentAt: string
  createdAt: string
  push?: {
    attempted: boolean
    sentAt: string | null
    error: string | null
    skippedReason: string | null
  }
}

// ── Webhook ─────────────────────────────────────────────────────
export interface WebhookEvent {
  event: string
  category: string
  description: string
}

export interface WebhookEndpoint {
  id: string
  url: string
  description: string | null
  events: string[]
  secret: string
  isActive: boolean
  createdAt: string
  updatedAt: string | null
}

export interface WebhookDelivery {
  id: string
  eventType: string
  status: 'pending' | 'success' | 'failed' | 'retrying'
  payload?: Record<string, unknown>
  responseStatusCode: number | null
  responseBody?: string | null
  durationMs: number | null
  attempt: number
  errorMessage: string | null
  triggeredAt: string
  completedAt: string | null
  nextRetryAt?: string | null
}

// ── Tax Declarations ──────────────────────────────────────────────
export interface TaxDeclaration {
  id: string
  type: string
  status: string
  year: number
  month: number
  periodType: string
  data: Record<string, unknown> | null
  metadata: Record<string, unknown> | null
  anafUploadId: string | null
  errorMessage: string | null
  submittedAt: string | null
  acceptedAt: string | null
  createdAt: string | null
  updatedAt: string | null
  companyId?: string | null
  dosarId?: string | null
}

export interface DeclarationWarning { code: string; message: string }

export interface DeclarationListResponse {
  items: TaxDeclaration[]
  total: number
  page: number
  limit: number
}

// ── Fiscal calendar ────────────────────────────────────────────────
export type FiscalCalendarStatus = 'due' | 'overdue' | 'filed'

export interface FiscalCalendarPeriod {
  year: number
  month?: number
  quarter?: number
  from: string
  to: string
}

export interface FiscalCalendarItem {
  code: string
  label: string
  nominalDueDate: string
  dueDate: string
  period: FiscalCalendarPeriod
  appliesBecause: string
  declarationType: string | null
  status: FiscalCalendarStatus
  daysLeft: number
  dosarId?: string | null
  dosarTitle?: string | null
}

export interface FiscalCalendarResponse {
  data: FiscalCalendarItem[]
  from: string
  days: number
  company: { id: string; name: string | null; cif: number; isIndividual: boolean }
  counts: { due: number; overdue: number; filed: number }
}

// ── Client statement (situatie facturi) ────────────────────────────
export type AgingBand = 'current' | 'days1_30' | 'days31_60' | 'days61_90' | 'days91_120' | 'days121_180' | 'over180'

export interface ClientStatementInvoice {
  id: string
  number: string | null
  status: string
  issueDate: string | null
  dueDate: string | null
  currency: string
  total: string
  paid: string
  outstanding: string
  daysOverdue: number
  band: AgingBand | null
}

export interface ClientStatement {
  client: { id: string; name: string; type: string; cui: string | null; cnp: string | null; email: string | null }
  company: { id: string; name: string | null }
  asOf: string
  currency: string
  invoices: ClientStatementInvoice[]
  totals: { count: number; invoiced: string; paid: string; outstanding: string; overdue: string; credits: string; balance: string }
  aging: Record<AgingBand, { amount: string; count: number }>
  balance: string
  otherCurrencies: Record<string, { outstanding: string; count: number }>
  bankAccounts?: Array<{ iban: string; bankName: string | null; currency: string; isDefault: boolean }>
}

// ── SPV inbox (ANAF Spatiul Privat Virtual documents) ───────────────
export type SpvDocumentSeverity = 'critical' | 'high' | 'normal' | 'low'

export interface SpvDocument {
  id: string
  anafMessageId: string
  messageType: string
  category: string
  categoryLabel: string
  severity: SpvDocumentSeverity
  cif: string | null
  details: string | null
  idSolicitare?: string | null
  summary: string | null
  summaryEn: string | null
  anafCreatedAt: string | null
  fileName: string | null
  fileSize: number | null
  downloadedAt: string | null
  downloadError?: string | null
  readAt: string | null
  read: boolean
  hasPdf: boolean
  purgedAt: string | null
  createdAt: string
}

export interface SpvDocumentStats {
  total: number
  unread: number
  pendingPdf: number
  byCategory: Record<string, number>
  bySeverity: Record<string, number>
  categories: Array<{ value: string; label: string }>
  severities: SpvDocumentSeverity[]
  lastSyncedAt: string | null
}

// ── Related records & dosare (case files) ──────────────────────────
export type RelatedType = 'client' | 'supplier' | 'invoice' | 'recurring_invoice' | 'declaration' | 'spv_document' | 'spv_request' | 'dosar'

export interface RelatedItem {
  type: RelatedType
  id: string
  title: string | null
  subtitle: string | null
  status: string | null
  date: string | null
  href: string | null
  direction?: string | null
  balance?: number
}

export type RelatedGroupKey = 'dosare' | 'clients' | 'suppliers' | 'invoices' | 'recurringInvoices' | 'declarations' | 'spvRequests' | 'spvDocuments'

export interface RelatedResponse {
  source: RelatedItem
  groups: Partial<Record<RelatedGroupKey, RelatedItem[]>>
}

export type DosarType = 'rental_contract' | 'annual_return' | 'periodic' | 'fiscal_status' | 'generic'
export type DosarStatus = 'active' | 'attention' | 'closed'

export interface Dosar {
  id: string
  type: DosarType
  title: string
  subject: Record<string, any>
  status: DosarStatus
  nextStep: string | null
  deadlineAt: string | null
  deadlineLabel: string | null
  daysToDeadline: number | null
  notes?: string | null
  client?: { id: string; name: string | null } | null
  supplier?: { id: string; name: string | null } | null
  createdAt: string
  updatedAt: string
}

export interface DosarCounts { declarations: number; requests: number; documents: number }

export interface DosarTimelineEvent {
  date: string
  kind: 'declaration' | 'request' | 'document'
  id: string
  title: string
  status: string
}

export interface DosarFile { id: string; kind: string; name: string; size: number; mime: string; createdAt: string }

export interface DosarDetail {
  dosar: Dosar
  counts: DosarCounts
  files: DosarFile[]
  timeline: DosarTimelineEvent[]
}

export interface DosarActionItem {
  kind: 'dosar' | 'deadline' | 'expiry' | 'declaration' | 'request' | 'document'
  id: string
  title: string
  subtitle: string
  dosarId: string | null
  dosarTitle: string | null
  date: string | null
  severity: 'critical' | 'high' | 'normal' | 'low'
}

export interface DosarActions { todo: DosarActionItem[]; inProgress: DosarActionItem[]; answers: DosarActionItem[] }

export interface DosarStats {
  properties: Array<Record<string, any>>
  activeContracts: number
  expiringWithin60Days: number
  monthlyRent: Record<string, number>
  landlordIsCompany: boolean
}

export interface DosarBillingInvoice {
  id: string
  number: string | null
  issueDate: string | null
  dueDate?: string | null
  total: number
  amountPaid: number
  balance: number
  currency: string
  status: string
  paymentState?: 'paid' | 'partial' | 'unpaid' | 'overdue'
}

export interface DosarBilling {
  tenant: { cif: string; name: string | null; clientIds: string[]; supplierIds: string[] }
  recurring: Array<{ id: string; active: boolean; frequency: string; day: number; total: number; currency: string; nextIssuanceDate: string | null; lastInvoiceNumber: string | null; reference: string | null }>
  issued: DosarBillingInvoice[]
  totals: { invoiced: Record<string, number>; paid: Record<string, number>; unpaid: Record<string, number>; overdue: Record<string, number> }
  received: DosarBillingInvoice[]
}

// ── Fleet (parc auto) and expiry items ──────────────────────────────
export type VehicleOwnership = 'own' | 'leasing' | 'rented'
export type ExpiryKind = 'rca' | 'itp' | 'rovinieta' | 'casco' | 'tahograf' | 'extinctor' | 'trusa_medicala' | 'licenta_transport' | 'copie_conforma' | 'leasing' | 'certificat_digital' | 'contract' | 'autorizatie' | 'other'
export type ExpiryStatus = 'ok' | 'due' | 'expired' | 'renewed'

export interface Vehicle {
  id: string
  plate: string
  vin: string | null
  make: string | null
  model: string | null
  year: number | null
  fuel: string | null
  ownership: VehicleOwnership
  driverName: string | null
  notes?: string | null
  active: boolean
  displayName: string
  createdAt: string
  updatedAt: string
}

export interface ExpiryRow {
  id: string
  kind: ExpiryKind
  label: string
  number: string | null
  provider: string | null
  validFrom: string | null
  expiresAt: string
  daysLeft: number
  status: ExpiryStatus
  remindDaysBefore: number
  vehicleId: string | null
  vehicle: { id: string; plate: string; displayName: string } | null
  notes: string | null
}

export interface ExpiryItem extends Omit<ExpiryRow, 'notes'> {
  notes?: string | null
  renewedFromId: string | null
  closedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface VehicleExpirySummary {
  nextExpiry: ExpiryRow | null
  counts: { expired: number; due: number; ok: number }
}

export interface VehicleListResponse {
  data: Vehicle[]
  expiries: Record<string, VehicleExpirySummary>
  total: number
}

export interface VehicleDetail {
  vehicle: Vehicle
  expiries: ExpiryItem[]
  counts: { total: number; expired: number; due: number; ok: number }
  nextExpiry: ExpiryRow | null
}

// ── Calendar subscription ────────────────────────────────────────
export interface CalendarFeed {
  enabled: boolean
  url?: string
  webcalUrl?: string
  googleCalendarUrl?: string
  outlookUrl?: string
  includeExpiries?: boolean
  includeFiscal?: boolean
  canSeeExpiries: boolean
  canSeeFiscal: boolean
  createdAt?: string
  lastFetchedAt?: string | null
}

export interface BalanceProfitTaxEstimateRow {
  revenue: string;
  invoicedExpenses: string;
  grossProfit: string;
  estimatedProfitTax: string;
  microTax1: string;
  microTax3: string;
  invoiceCount: { outgoing: number; incoming: number };
  invoicedExpenseShare: number | null;
}

export interface BalanceProfitTaxEstimateQuarter extends BalanceProfitTaxEstimateRow {
  quarter: number;
  from: string;
  to: string;
  closed: boolean;
}

export interface BalanceProfitTaxEstimate {
  hasData: boolean;
  year: number;
  currency: 'RON';
  profitTaxRate: number;
  fxSource: string;
  missingRates: string[];
  quarters: BalanceProfitTaxEstimateQuarter[];
  ytd: BalanceProfitTaxEstimateRow;
  tips: BalanceProfitTaxTip[];
}

export interface BalanceProfitTaxTip {
  code: string;
  level: 'action' | 'warning' | 'info';
  params: Record<string, string | number>;
}

// Insight summaries for the client and supplier screens. Money fields are decimal strings,
// percent fields are numbers, and a null percent means there is no base to compare against.

export interface InsightsTopItem {
  hash: string;
  name: string;
  unit: string | null;
  net: string;
  share: number | null;
  invoiceCount: number;
  quantity: number;
  grouped: boolean;
  samples: string[];
}

export interface InsightsMonthPoint {
  month: string;
  net: string;
  invoiceCount: number;
}

export interface PaymentPoint {
  invoiceId: string;
  number: string;
  issueDate: string;
  dueDate: string;
  paidOn: string;
  daysLate: number;
}

export interface ClientInsights {
  asOf: string;
  currency: string;
  period: { from: string; to: string };
  updatedAt: string | null;
  payment: {
    avgDaysLate: number | null;
    paidCount: number;
    previousAvgDaysLate: number | null;
    previousPaidCount: number;
    minimum: number;
    points: PaymentPoint[];
  };
  sales: {
    net: string;
    invoiceCount: number;
    companyNet: string;
    share: number | null;
    lastInvoiceDate: string | null;
    daysSinceLastInvoice: number | null;
  };
  monthly: InsightsMonthPoint[];
  topItems: InsightsTopItem[];
}

export interface PriceWatch {
  hash: string;
  name: string;
  currency: string;
  unitPrice: string;
  previousPrice: string;
  month: string;
  previousMonth: string;
  changePercent: number;
  quantity: number;
  impact: string;
  history: { month: string; unitPrice: string; quantity: number }[];
}

export interface BilledPeriods {
  hash: string;
  name: string;
  months: {
    month: string;
    invoices: number;
    status: 'ok' | 'missing' | 'repeated';
    periods: { from: string; to: string; invoices: number }[];
  }[];
  missing: string[];
  repeated: string[];
}

export interface PayableNext {
  invoiceId: string;
  number: string;
  dueDate: string | null;
  balance: string;
  currency: string;
  overdue: boolean;
}

export interface PriceTrendItem {
  hash: string;
  name: string;
  unit: string | null;
  currency: string;
  firstMonth: string;
  firstPrice: string;
  lastMonth: string;
  lastPrice: string;
  changePercent: number;
  lastChangePercent: number | null;
  direction: 'up' | 'down' | 'stable';
  history: { month: string; unitPrice: string }[];
}

export interface PriceTrends {
  items: PriceTrendItem[];
  up: number;
  down: number;
  stable: number;
  avgChangePercent: number | null;
}

export interface SupplierInsights {
  asOf: string;
  currency: string;
  period: { from: string; to: string };
  updatedAt: string | null;
  purchases: {
    net: string;
    invoiceCount: number;
    companyNet: string;
    share: number | null;
    currentMonthNet: string;
    previousMonthNet: string;
    monthChangePercent: number | null;
  };
  payable: {
    openCount: number;
    totals: { currency: string; total: string; overdue: string }[];
    next: PayableNext[];
  };
  monthly: InsightsMonthPoint[];
  topItems: InsightsTopItem[];
  priceWatch: PriceWatch | null;
  /** Added after the first release of the endpoint, so it can be absent. */
  prices?: PriceTrends | null;
  periods: BilledPeriods | null;
}
