import { keepPreviousData, queryOptions, useMutation, useQuery } from '@tanstack/react-query'

export * from './system-mailbox'

import { useAuthStore } from '../lib/auth-store'
import type { ServerErrorResponse } from '../lib/types'
import { setOnboardingToken as persistOnboardingToken } from '../lib/onboarding-instance'
import { queryClient } from '../lib/query-client'
import {
  attachSupportTicketFiles,
  getSupportTicketAttachmentLink,
  getSupportTicketCsat,
  submitSupportTicketCsat,
  getCapabilities,
  approveSystemDeviceSetupRequest,
  assignSystemDeviceSetupRequest,
  verifySystemDeviceSetupPayment,
  assignSystemDevices,
  importPlatformStock,
  retryDeviceProvisioning,
  assignSystemInstallationOrder,
  updateSystemInstallationOrder,
  getSystemDeviceSetupSummary,
  approveSIMRequest,
  changeRole,
  completeProfile,
  createDeviceCatalogEntry,
  createSupportTicket,
  createSupportTicketMessage,
  createSystemAdmin,
  acceptInstallerJob,
  completeInstallerJob,
  exportInstallerJobs,
  deleteInstallerEvidence,
  getInstallerEvidenceLink,
  getInstallerJob,
  getInstallerJobRoute,
  startInstallerDeviceVerification,
  runInstallerDeviceCheck,
  getInstallerUnitLive,
  sendInstallerDeviceCommand,
  getInstallerJobs,
  reportInstallerJobIssue,
  saveInstallerJobNotes,
  setInstallerChecklistItem,
  setOffInstallerJob,
  startInstallerJob,
  uploadInstallerEvidence,
  createSystemInstaller,
  getSystemInstallationJobs,
  getSystemInstallationJob,
  getSystemInstallationDeviceCommands,
  getSystemInstallers,
  getSystemInstallerReports,
  reportSystemInstaller,
  reactivateSystemInstaller,
  resendSystemInstallerInvite,
  suspendSystemInstaller,
  updateSystemInstaller,
  getInstallerDashboard,
  getInstallerActivity,
  replyInstallerSupportTicket,
  uploadInstallerSupportTicketFiles,
  removeInstallerProfilePhoto,
  getInstallerDisplayPreferences,
  changeInstallerPassword,
  getInstallerNotificationPreferences,
  getInstallerProfile,
  getInstallerWorkPreferences,
  updateInstallerDisplayPreferences,
  updateInstallerNotificationPreferences,
  updateInstallerProfile,
  uploadInstallerProfilePhoto,
  getInstallerNotifications,
  markInstallerNotificationRead,
  markAllInstallerNotificationsRead,
  createInstallerSupportTicket,
  getInstallerSupportTickets,
  getInstallerSupportTicket,
  getInstallerSupportTicketAttachmentLink,
  getInstallerOptions,
  rejectInstallerJob,
  createSystemAdminInvite,
  createTenant,
  deleteOnboardingKycDocument,
  deleteDeviceCatalogEntry,
  suspendSystemDevice,
  reinstateSystemDevice,
  updateSystemDevice,
  deleteOrganizationUser,
  revokePendingInvite,
  updatePendingInvite,
  changePassword,
  deleteSystemAdmin,
  deleteSystemAdminInvite,
  deleteTenant,
  disableDataBundleAutoTopup,
  disableDataBundleSpendingLimit,
  escalateSupportTicket,
  exportSystemDeviceSetupRequests,
  exportSystemDevicesCatalog,
  exportSystemDevices,
  exportSystemSims,
  createSystemSim,
  importSystemSims,
  deleteSystemSim,
  activateSystemSim,
  bulkSystemSimStatus,
  exportSystemSimsRequests,
  exportSystemSupportTickets,
  exportSystemTenants,
  forgotPassword,
  getActivityLog,
  getAuditEvents,
  getAuditReport,
  getAuthHealth,
  getDispatchPreferences,
  getMe,
  getNotificationPreferences,
  getOnboardingBusinessInfo,
  getOnboardingKycDocuments,
  getTenantStorageUsage,
  getOnboardingPlans,
  getOnboardingStatus,
  getOnboardingSubscriptionCaps,
  getOrganizationSettings,
  createPaymentIntent,
  submitEnterpriseEnquiry,
  getOrganizationUsers,
  getProfile,
  getSubscriptionPlans,
  getSupportTicket,
  getSupportTickets,
  getSupportTicketMessages,
  getSystemActivityLog,
  getSystemAdminInvites,
  getSupportPartners,
  getSupportPartnerTenants,
  setSupportPartnerTenants,
  assignTenantSupportPartner,
  raiseStaffSupportTicket,
  attachStaffSupportTicketFiles,
  getSystemAdmins,
  getSystemDashboard,
  getSystemDeviceSetupRequest,
  getSystemDeviceSetupRequests,
  getSystemDevice,
  getSystemDeviceConnection,
  getSystemDeviceReplies,
  querySystemDevice,
  clearSystemDeviceCarrierBlock,
  getSystemDevices,
  getSystemDevicesCatalog,
  getStillReportingDevices,
  actOnUnrecognisedDevice,
  getUnrecognisedDevices,
  getSystemDevicesSummary,
  getSystemDeviceManufacturers,
  getSystemSimCarrierBreakdown,
  getSystemRevenueByMonth,
  getSystemTenantGrowth,
  getSystemSimDataUsage,
  getSystemDeviceMessageRate,
  getSystemEscalatedSupportTickets,
  getSystemFeatureFlags,
  getSystemFeatureFlagsHistory,
  getFeatures,
  getPublicFeatures,
  getSystemHealth,
  getSystemRefDataDeviceCatalog,
  getSystemRefDataTenantOnboarding,
  getSystemFailedLogins,
  getSystemAuthEvents,
  getSystemAutoBlockRules,
  updateSystemAutoBlockRule,
  getSystemSecurityEvents,
  getSystemSecurityOverview,
  getSystemSettings,
  getSystemSim,
  getSystemSims,
  getSystemSimsBatches,
  getSystemSimsBatchesSummary,
  exportSystemSimsBatches,
  getSystemSimBatch,
  getSystemSimsRequests,
  getSystemSimsRequestsSummary,
  getSystemSimsSummary,
  getSystemSubscriptionPlans,
  getSupportTicketContext,
  getSupportTicketOptions,
  getSupportTicketsExport,
  getSupportTicketsSummary,
  getSystemSupportDashboard,
  getSystemSupportTicketSummary,
  getSystemSupportTicket,
  getSystemSupportTickets,
  getSystemTenant,
  getSystemTenantBilling,
  getSystemTenantExports,
  updateSystemTenantQuotas,
  requestSystemTenantExport,
  downloadSystemTenantExport,
  getSystemTenants,
  getSystemTenantsSummary,
  getSystemTelecomMasterRequest,
  getSystemTelecomMasterRequests,
  retrySystemTelecomMasterRequest,
  resolveSystemTelecomMasterRequest,
  getTenantTelecomMaster,
  submitTenantTelecomMaster,
  inviteUser,
  installerLogin,
  installerLoginTwoFactor,
  login,
  loginTwoFactor,
  mtnLogin,
  sendMtnSignInCode,
  systemLoginTwoFactor,
  logout,
  refresh,
  validateInvite,
  register,
  registerInvited,
  reassignSystemSim,
  rejectSystemDeviceSetupRequest,
  rejectSIMRequest,
  resendOrgInvite,
  resendSystemAdminInvite,
  resendTenantInvite,
  resetPassword,
  retrySimBatch,
  suspendSystemSim,
  systemChangePassword,
  systemLogin,
  saveDataBundleAutoTopup,
  saveDataBundleSpendingLimit,
  topUpDataBundleWallet,
  updateDeviceCatalogEntry,
  updateDispatchPreferences,
  updateFeatureFlag,
  updateNotificationPreferences,
  updateOnboardingBusinessInfo,
  updateOrganizationSettings,
  updateOrganizationUser,
  updateOrganizationUserStatus,
  updateProfile,
  updateSubscriptionPlanPrice,
  updateSupportTicketStatus,
  updateSystemAdminStatus,
  confirmTwoFactor,
  disableTwoFactor,
  enrolTwoFactor,
  exportAIRequests,
  getAIGovernance,
  getAIRequests,
  getAIUsage,
  getTwoFactor,
  updateAIGovernance,
  updateOpenRouterCredential,
  updateSystemSettings,
  updateSystemSim,
  updateTenant,
  updateTenantStatus,
  uploadMedia,
  verifyEmail,
  verifyReset,
  provisionDevices,
  registerSims,
  importSimsFromCsv,
  downloadSimImportTemplate,
  importSims,
  downloadSimRequestDeviceMappingTemplate,
  uploadSimRequestDeviceMapping,
  createSimRequest,
  createSim,
  getSims,
  getSim,
  updateSim,
  deleteSim,
  suspendSim,
  reactivateSim,
  unassignSimDevice,
  exportSims,
  getSimCarriers,
  getSimRequests,
  getSimRequest,
  allocateDataBundle,
  createSystemBundle,
  createSystemCarrier,
  deleteSystemBundle,
  exportDataBundleAllocations,
  exportDataBundleRates,
  exportDataBundleTransactions,
  exportDataBundleWalletLedger,
  exportDataBundleHistory,
  getAllocatableSims,
  getDataBundleAllocation,
  getDataBundleAllocations,
  updateSystemBundle,
  updateSystemCarrier,
  getDataBundleCarrierDistribution,
  getDataBundleSpendBreakdown,
  getDataBundleSpendTrend,
  getDataBundleSubscriptionUsage,
  getDataBundleRates,
  getDataBundleCarriers,
  getDataBundleAutoTopup,
  getDataBundleDashboardSummary,
  getDataBundleSpendingLimit,
  getDataBundleTransactions,
  getDataBundleHistory,
  getDataBundleWalletBalance,
  getSimDataBundles,
  provisionSims,
  updateOnboardingFeatures,
  uploadOnboardingKycDocument,
  completeOnboarding,
  getTenantStatus,
  resendVerification,
  verifyActivityLog,
  getMailboxCredentials,
  saveMailboxCredentials,
  deleteMailboxCredentials,
  getMailboxThreads,
  getMailboxThreadsSince,
  getMailboxThread,
  getMailboxAttachmentLink,
  sendMailboxMessage,
  getPlatformAlertSettings,
  updatePlatformAlertSetting,
  sendTestAlert,
  getStaffRoles,
  getStaffPermissions,
  createStaffRole,
  updateStaffRole,
  deleteStaffRole,
  setStaffMemberRole,
  setStaffMemberCustomRole,
  setStaffMemberPermissions,
  getAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  getCommunicationRates,
  updateCommunicationRates,
  getCommunicationRateHistory,
  requestOrganisationUpgrade,
  getOrganisationUpgradeQueue,
  approveOrganisationUpgrade,
  rejectOrganisationUpgrade,
  assignSystemSupportTicket,
  getSystemKycReviewQueue,
  approveSystemKycDocument,
  rejectSystemKycDocument,
  getDataBundleWalletLedger,
  getPlatformWallets,
  getSystemWallets,
  getPlatformWalletLedger,
  platformTopUpWallet,
  updatePlatformWalletCreditSettings,
  approveSystemOnboardingApplication,
  approveSystemOnboardingApplicationDocument,
  closeSupportTicket,
  addOnboardingDeviceRequest,
  addOnboardingVehicle,
  createOnboardingApplication,
  deleteOnboardingDeviceRequest,
  updateOnboardingDeviceRequest,
  getPickupLocations,
  setOnboardingFulfilment,
  sendContactEnquiry,
  deleteOnboardingVehicle,
  getOnboardingIndemnityAgreement,
  getOnboardingOrder,
  sendOnboardingBillingEmailVerification,
  setOnboardingBillingEmail,
  startOnboardingPayment,
  verifyOnboardingPayment,
  getInstallationStatus,
  confirmInstallation,
  cancelInstallation,
  submitInstallationFeedback,
  scheduleOnboardingInstallation,
  verifyOnboardingBillingEmail,
  getOnboardingEmailAvailability,
  verifyOnboardingTelecomMasterNumber,
  getOnboardingM2mPlans,
  getOnboardingVehicleImportColumns,
  getOnboardingVehicleImportTemplate,
  importOnboardingVehicles,
  resumeOnboardingApplication,
  signOnboardingIndemnity,
  updateOnboardingVehicle,
  deleteOnboardingApplicationDocument,
  getOnboardingLiveness,
  startOnboardingLiveness,
  exportBundleAdoption,
  exportBundleCatalog,
  getBundleAdoption,
  getBundleCatalog,
  getBundleSummary,
  getSystemSimImportTemplate,
  getCommunicationsWalletRates,
  getMessageCostEstimate,
  getCommunicationsWalletSpendBreakdown,
  getCommunicationsWalletSpendTrend,
  getOnboardingApplication,
  getOnboardingApplicationStatus,
  getPlatformIntegrations,
  getSystemOnboardingApplication,
  getSystemOnboardingApplicationDocumentLink,
  getSystemOnboardingApplicationTimeline,
  markSystemOnboardingApplicationProvisioned,
  reviewSystemOnboardingPayment,
  refundSystemOnboardingPayment,
  getSystemOnboardingApplications,
  rejectSystemOnboardingApplication,
  rejectSystemOnboardingApplicationDocument,
  reopenSupportTicket,
  replySupportTicket,
  requestChangesSystemOnboardingApplication,
  resendSystemOnboardingApplicationChangesLink,
  resendSystemOnboardingApplicationPaymentLink,
  resendSystemOnboardingApplicationSetupLink,
  sendOnboardingApplicationEmailVerification,
  sendOnboardingApplicationPhoneVerification,
  submitOnboardingApplication,
  exportSystemAuditLog,
  getSystemAuditLog,
  getSystemActionHistory,
  getSystemAuditLogFilters,
  verifySystemAuditLog,
  getSystemOnboardingApplicationsSummary,
  getSystemTenantAuditLog,
  getSystemTenantDocuments,
  getSystemTenantDocumentLink,
  getSystemTenantResources,
  terminateSystemTenant,
  updateMailboxMessageFlags,
  updateOnboardingApplication,
  updatePlatformIntegration,
  updateSubscriptionPlanEntitlements,
  uploadOnboardingApplicationDocument,
  verifyOnboardingApplicationEmail,
  verifyOnboardingApplicationPhone,
} from './requests'
import type {
  RaiseStaffSupportTicketPayload,
  AdminNotificationsQuery,
  AIRequestsQuery,
  SystemInstallationJobsQuery,
  SystemInstallersQuery,
  SystemInstallerReportsQuery,
  SystemOnboardingApplicationsSummaryQuery,
  AIUsageQuery,
  ActivityLogQuery,
  SystemDashboardRange,
  AuditEventsQuery,
  AuditReportQuery,
  CommunicationChannel,
  DataBundleLedgerQuery,
  DataBundleHistoryQuery,
  PlatformWalletLedgerQuery,
  PlatformWalletsQuery,
  MailboxAttachmentPayload,
  MailboxThreadsQuery,
  MailboxThreadsSinceQuery,
  SystemKycReviewQueueQuery,
  OrganizationUsersQuery,
  GetSimBatchPayload,
  SystemDeviceCatalogQuery,
  SystemDeviceSetupRequestsQuery,
  SystemDevicesQuery,
  SystemSimBatchesQuery,
  SystemSimRequestsQuery,
  SystemSimsQuery,
  SystemSupportTicketsQuery,
  SupportTicketContextPayload,
  SupportTicketsQuery,
  SystemTenantsQuery,
  DataBundleAnalyticsRangeQuery,
  SystemDeviceManufacturerScope,
  SystemSnapshotPeriod,
  DataBundleAllocationsQuery,
  AllocatableSimsQuery,
  DataBundleRate,
  DataBundleRatesQuery,
  DataBundleTransactionsQuery,
  SimDataBundlesQuery,
  SimsQuery,
  SimRequestsQuery,
  GetSimPayload,
  GetSimRequestPayload,
  SystemFailedLoginsQuery,
  SystemAuthEventsQuery,
  SystemSecurityEventsQuery,
  BundleAdoptionQuery,
  BundleCatalogQuery,
  CommunicationsWalletRangeQuery,
  CreateOnboardingApplicationResponse,
  OnboardingApplicationResponse,
  SystemAuditLogQuery,
  SystemActionHistoryQuery,
  SystemOnboardingApplicationsQuery,
  SystemTenantResourcesPayload,
  InstallerDeviceCommandResponse,
  InstallerJobResponse,
  InstallerJobDetail,
  DeleteInstallerEvidencePayload,
  InstallerJobsQuery,
  InstallerSupportTicketsQuery,
  InstallerSupportTicketResponse,
  InstallerDashboardQuery,
  InstallerActivityQuery,
  ReportInstallerJobIssuePayload,
  SaveInstallerJobNotesPayload,
  SetInstallerChecklistItemPayload,
  AuthSession,
  SystemLoginResult,
} from './types'

// Every type in ./types is public — no hand-maintained list to fall out of date.
export type * from './types'

// Value + type export: UserRole is a const object, so it must not be type-only.
export { canSeeOrgCard, DEVICE_CATALOG_PROTOCOLS, INSTALLER_CAPABILITIES, INSTALLER_ISSUE_TYPES, NIGERIAN_STATES, SESSION_TIMEOUT_MINUTES, SYSTEM_TENANT_EXPORT_SCOPES, UserRole } from './types'
export { CITIES_BY_STATE } from './nigeriaCities'

export const AUTH_QUERY_KEY = {
  me: ['me'],
  profile: ['profile'],
  notificationPreferences: ['notificationPreferences'],
  dispatchPreferences: ['dispatchPreferences'],

  organizationUsers: (payload?: OrganizationUsersQuery) =>
    payload ? ['organizationUsers', payload] : ['organizationUsers'],
  organizationSettings: ['organizationSettings'],

  activityLog: (payload?: ActivityLogQuery) => ['activityLog', payload],
  auditEvents: (payload?: AuditEventsQuery) => ['auditEvents', payload],
  auditReport: (payload?: AuditReportQuery) => ['auditReport', payload],

  supportTickets: (payload?: SupportTicketsQuery) =>
    payload ? ['supportTickets', payload] : ['supportTickets'],
  supportTicket: (id: string) => ['supportTicket', id],
  supportTicketsSummary: ['supportTicketsSummary'],
  supportTicketCsat: (id: string) => ['supportTicketCsat', id],
  // Keyed by user: the query cache outlives a sign-out.
  capabilities: (userId: string) => ['capabilities', userId],
  supportTicketOptions: ['supportTicketOptions'],
  supportTicketContext: (payload: SupportTicketContextPayload) =>
    ['supportTicketContext', payload],
  supportTicketsExport: (payload?: SupportTicketsQuery) =>
    payload ? ['supportTicketsExport', payload] : ['supportTicketsExport'],

  systemAdmins: ['systemAdmins'],
  supportPartners: ['supportPartners'],
  supportPartnerTenants: (partnerId: string) => ['supportPartnerTenants', partnerId],
  staffRoles: ['staffRoles'],
  staffPermissions: ['staffPermissions'],
  systemInstallers: ['systemInstallers'],
  systemInstallationJobs: (payload?: SystemInstallationJobsQuery) => ['systemInstallationJobs', payload],
  systemInstallationJob: (id: string) => ['systemInstallationJob', id],
  systemInstallationDeviceCommands: (id: string) => ['systemInstallationDeviceCommands', id],
  systemInstallersList: (payload?: SystemInstallersQuery) => ['systemInstallers', 'list', payload],
  systemInstallerReports: (payload?: SystemInstallerReportsQuery) => ['systemInstallers', 'reports', payload],
  systemAdminInvites: ['systemAdminInvites'],

  systemSecurityOverview: ['systemSecurityOverview'],
  systemFailedLogins: (payload?: SystemFailedLoginsQuery) =>
    payload ? ['systemFailedLogins', payload] : ['systemFailedLogins'],
  systemAuthEvents: (payload?: SystemAuthEventsQuery) =>
    payload ? ['systemAuthEvents', payload] : ['systemAuthEvents'],
  systemAutoBlockRules: ['systemAutoBlockRules'] as const,
  systemSecurityEvents: (payload?: SystemSecurityEventsQuery) =>
    payload ? ['systemSecurityEvents', payload] : ['systemSecurityEvents'],

  systemTenants: (payload?: SystemTenantsQuery) =>
    payload ? ['systemTenants', payload] : ['systemTenants'],
  systemTenant: (id: string) => ['systemTenant', id],
  systemTelecomMasterRequests: ['systemTelecomMasterRequests'],
  systemTelecomMasterRequest: (id: string) => ['systemTelecomMasterRequest', id],
  tenantTelecomMaster: ['tenantTelecomMaster'],
  systemTenantBilling: (id: string) => ['systemTenantBilling', id],
  systemTenantExports: (id: string) => ['systemTenantExports', id],
  systemTenantsSummary: ['systemTenantsSummary'],

  systemDevices: (payload?: SystemDevicesQuery) =>
    payload ? ['systemDevices', payload] : ['systemDevices'],
  systemDevice: (id: string) => ['systemDevice', id],
  systemDeviceConnection: (imei: string) => ['systemDeviceConnection', imei],
  systemDevicesSummary: ['systemDevicesSummary'],
  systemDeviceManufacturers: (period?: SystemSnapshotPeriod, scope?: SystemDeviceManufacturerScope) => ['systemDeviceManufacturers', period, scope],
  systemSimCarrierBreakdown: (period?: SystemSnapshotPeriod) => ['systemSimCarrierBreakdown', period],
  systemRevenueByMonth: ['systemRevenueByMonth'],
  systemTenantGrowth: ['systemTenantGrowth'],
  systemSimDataUsage: ['systemSimDataUsage'],
  systemDeviceMessageRate: ['systemDeviceMessageRate'],
  stillReportingDevices: ['stillReportingDevices'],
  unrecognisedDevices: ['unrecognisedDevices'],
  systemDevicesCatalog: (payload?: SystemDeviceCatalogQuery) =>
    payload ? ['systemDevicesCatalog', payload] : ['systemDevicesCatalog'],

  systemSims: (payload?: SystemSimsQuery) => payload ? ['systemSims', payload] : ['systemSims'],
  systemSim: (id: string) => ['systemSim', id],
  systemSimsSummary: ['systemSimsSummary'],
  systemSimsRequests: (payload?: SystemSimRequestsQuery) =>
    payload ? ['systemSimsRequests', payload] : ['systemSimsRequests'],
  systemSimsRequestsSummary: ['systemSimsRequestsSummary'],
  systemSimsBatches: (payload?: SystemSimBatchesQuery) =>
    payload ? ['systemSimsBatches', payload] : ['systemSimsBatches'],
  systemSimsBatchesSummary: ['systemSimsBatchesSummary'] as const,
  systemSimBatch: (id: string) => ['systemSimBatch', id],

  systemFeatureFlags: ['systemFeatureFlags'],
  systemFeatureFlagsHistory: ['systemFeatureFlagsHistory'],
  features: ['features'],
  publicFeatures: ['publicFeatures'],
  systemSettings: ['systemSettings'],
  aiGovernance: ['aiGovernance'],
  aiUsage: (payload?: AIUsageQuery) => payload?.params ? ['aiUsage', payload.params] : ['aiUsage'],
  aiRequests: (payload?: AIRequestsQuery) => payload?.params ? ['aiRequests', payload.params] : ['aiRequests'],
  twoFactor: ['twoFactor'],
  installerDashboard: ['installerDashboard'],
  installerNotifications: (limit?: number) =>
    limit ? ['installerNotifications', limit] : ['installerNotifications'],
  installerOptions: ['installerOptions'],
  installerDisplayPreferences: ['installerDisplayPreferences'],
  installerProfile: ['installerProfile'],
  installerNotificationPreferences: ['installerNotificationPreferences'],
  installerWorkPreferences: ['installerWorkPreferences'],
  installerJobs: (params?: InstallerJobsQuery) => params ? ['installerJobs', params] : ['installerJobs'],
  installerJob: (jobId: string) => ['installerJob', jobId],
  installerUnitLive: (jobId: string, unit: number) => ['installerJob', jobId, 'live', unit],
  installerSupportTickets: (payload?: InstallerSupportTicketsQuery) =>
    payload?.params ? ['installerSupportTickets', payload.params] : ['installerSupportTickets'],
  installerSupportTicket: (id: string) => ['installerSupportTicket', id],

  systemDashboard: ['systemDashboard'],
  systemHealth: ['systemHealth'],
  systemActivityLog: (payload?: ActivityLogQuery) =>
    payload ? ['systemActivityLog', payload] : ['systemActivityLog'],
  systemRefDataDeviceCatalog: ['systemRefDataDeviceCatalog'],
  systemRefDataTenantOnboarding: ['systemRefDataTenantOnboarding'],
  systemSubscriptionPlans: ['systemSubscriptionPlans'],
  subscriptionPlans: ['subscriptionPlans'],
  onboardingBusinessInfo: ['onboardingBusinessInfo'],
  onboardingKycDocuments: ['onboardingKycDocuments'],
  tenantStorageUsage: ['tenantStorageUsage'],
  onboardingStatus: ['onboardingStatus'],
  onboardingPlans: ['onboardingPlans'],
  onboardingSubscriptionCaps: ['onboardingSubscriptionCaps'],
  simDataBundles: (payload: SimDataBundlesQuery) => ['simDataBundles', payload],
  sims: (payload?: SimsQuery) => payload ? ['sims', payload] : ['sims'],
  sim: (id: string) => ['sim', id],
  simCarriers: ['simCarriers'],
  simRequests: ['simRequests'],
  simRequest: (id: string) => ['simRequest', id],
  dataBundleAllocations: (payload?: DataBundleAllocationsQuery) => ['dataBundleAllocations', payload],
  dataBundleAllocation: (id: string) => ['dataBundleAllocation', id],
  allocatableSims: (payload: AllocatableSimsQuery) => ['allocatableSims', payload],
  dataBundleTransactions: (payload?: DataBundleTransactionsQuery) => ['dataBundleTransactions', payload],
  dataBundleSpendTrend: (payload?: DataBundleAnalyticsRangeQuery) => ['dataBundleSpendTrend', payload],
  dataBundleSpendBreakdown: (payload?: DataBundleAnalyticsRangeQuery) => ['dataBundleSpendBreakdown', payload],
  dataBundleCarrierDistribution: (payload?: DataBundleAnalyticsRangeQuery) => ['dataBundleCarrierDistribution', payload],
  dataBundleSubscriptionUsage: (payload?: DataBundleAnalyticsRangeQuery) => ['dataBundleSubscriptionUsage', payload],
  dataBundleRates: (payload?: DataBundleRatesQuery) => ['dataBundleRates', payload],
  dataBundleCarriers: ['dataBundleCarriers'],
  dataBundleDashboardSummary: ['dataBundleDashboardSummary'],
  dataBundleWalletBalance: ['dataBundleWalletBalance'],
  dataBundleSpendingLimit: ['dataBundleSpendingLimit'],
  dataBundleAutoTopup: ['dataBundleAutoTopup'],

  systemSupportDashboard: ['systemSupportDashboard'],
  systemSupportTicketSummary: ['systemSupportTicketSummary'],
  systemEscalatedSupportTickets: ['systemEscalatedSupportTickets'],
  systemDeviceSetupRequests: (payload?: SystemDeviceSetupRequestsQuery) =>
    payload ? ['systemDeviceSetupRequests', payload] : ['systemDeviceSetupRequests'],
  systemDeviceSetupRequest: (id: string) => ['systemDeviceSetupRequest', id],
  systemDeviceSetupSummary: ['systemDeviceSetupSummary'],
  systemSupportTickets: (payload?: SystemSupportTicketsQuery) =>
    payload ? ['systemSupportTickets', payload] : ['systemSupportTickets'],
  systemSupportTicket: (id: string) => ['systemSupportTicket', id],
  systemSupportTicketMessages: (id: string) => ['systemSupportTicketMessages', id],

  authHealth: ['authHealth'],

  tenantStatus: ['tenantStatus'],
  activityLogVerify: ['activityLogVerify'],

  mailboxCredentials: ['mailboxCredentials'],
  mailboxThreads: (payload?: MailboxThreadsQuery) =>
    payload ? ['mailboxThreads', payload] : ['mailboxThreads'],
  mailboxThreadsSince: (payload: MailboxThreadsSinceQuery) => ['mailboxThreadsSince', payload],
  mailboxThread: (id: string) => ['mailboxThread', id],
  mailboxAttachment: ({ messageId, index }: MailboxAttachmentPayload) =>
    ['mailboxAttachment', messageId, index],

  platformAlertSettings: ['platformAlertSettings'],
  adminNotifications: ['adminNotifications'],

  communicationRates: ['communicationRates'],
  communicationRateHistory: (channel: CommunicationChannel) => ['communicationRateHistory', channel],

  organisationUpgradeQueue: ['organisationUpgradeQueue'],

  systemKycReviewQueue: (payload?: SystemKycReviewQueueQuery) =>
    payload ? ['systemKycReviewQueue', payload] : ['systemKycReviewQueue'],

  dataBundleLedger: (payload?: DataBundleLedgerQuery) => ['dataBundleLedger', payload],
  dataBundleHistory: (payload?: DataBundleHistoryQuery) => ['dataBundleHistory', payload],

  platformWallets: (payload?: PlatformWalletsQuery) => ['platformWallets', payload],
  platformWalletLedger: (payload?: PlatformWalletLedgerQuery) => ['platformWalletLedger', payload],

  onboardingApplication: (id: string) => ['onboardingApplication', id],
  onboardingApplicationStatus: (id: string) => ['onboardingApplicationStatus', id],
  onboardingLiveness: (id: string) => ['onboardingLiveness', id],
  onboardingOrder: (id: string) => ['onboardingOrder', id],
  onboardingM2mPlans: ['onboardingM2mPlans'],
  onboardingEmailAvailability: (email: string, applicationId?: string) => ['onboardingEmailAvailability', email, applicationId],
  onboardingIndemnityAgreement: ['onboardingIndemnityAgreement'],
  pickupLocations: ['pickupLocations'],
  onboardingVehicleImportColumns: ['onboardingVehicleImportColumns'],

  systemOnboardingApplications: (payload?: SystemOnboardingApplicationsQuery) =>
    payload ? ['systemOnboardingApplications', payload] : ['systemOnboardingApplications'],
  systemOnboardingApplication: (id: string) => ['systemOnboardingApplication', id],
  systemOnboardingApplicationDocumentLink: (applicationId: string, documentId: string) =>
    ['systemOnboardingApplicationDocumentLink', applicationId, documentId],
  systemOnboardingApplicationTimeline: (id: string) => ['systemOnboardingApplicationTimeline', id],

  platformIntegrations: ['platformIntegrations'],

  communicationsWalletRates: ['communicationsWalletRates'],
  messageCostEstimate: (channel: string, quantity: number) => ['messageCostEstimate', channel, quantity],
  communicationsWalletSpendTrend: (payload?: CommunicationsWalletRangeQuery) =>
    ['communicationsWalletSpendTrend', payload],
  communicationsWalletSpendBreakdown: (payload?: CommunicationsWalletRangeQuery) =>
    ['communicationsWalletSpendBreakdown', payload],

  bundleAdoption: (payload?: BundleAdoptionQuery) =>
    payload ? ['bundleAdoption', payload] : ['bundleAdoption'],
  bundleSummary: ['bundleSummary'] as const,
  systemSimImportTemplate: ['systemSimImportTemplate'] as const,
  bundleCatalog: (payload?: BundleCatalogQuery) =>
    payload ? ['bundleCatalog', payload] : ['bundleCatalog'],

  systemAuditLog: (payload?: SystemAuditLogQuery) =>
    payload ? ['systemAuditLog', payload] : ['systemAuditLog'],
  systemAuditLogFilters: ['systemAuditLogFilters'],
  systemAuditLogVerify: ['systemAuditLogVerify'],
  systemActionHistory: (payload: SystemActionHistoryQuery) => ['systemActionHistory', payload],

  systemTenantResources: (payload: SystemTenantResourcesPayload) =>
    ['systemTenantResources', payload],
  systemTenantDocuments: (id: string) => ['systemTenantDocuments', id],
  systemTenantDocumentLink: (id: string, documentId: string) => ['systemTenantDocumentLink', id, documentId],
  systemTenantAuditLog: (id: string) => ['systemTenantAuditLog', id],
  systemOnboardingApplicationsSummary: ['systemOnboardingApplicationsSummary'],
  systemOnboardingApplicationsSummaryFiltered: (payload?: SystemOnboardingApplicationsSummaryQuery) =>
    payload ? ['systemOnboardingApplicationsSummary', payload] : ['systemOnboardingApplicationsSummary'],
} as const

// Public auth/session

export function useRegister() {
  return useMutation({ mutationFn: register })
}

/** TRU-FE-23 — the password step answered with a two-factor challenge instead of a session. */
export function isTwoFactorChallenge<T extends SystemLoginResult>(data: T): data is Exclude<T, AuthSession> {
  return 'twoFactorRequired' in data
}

// A challenge carries no tokens, so only a real session is stored.
function storeSession(res: { data: SystemLoginResult }) {
  if (!isTwoFactorChallenge(res.data))
    useAuthStore.getState().setSession(res.data)
}

export function useLogin() {
  return useMutation({ mutationFn: login, onSuccess: res => storeSession(res) })
}

export function useSendMtnSignInCode() {
  return useMutation({ mutationFn: sendMtnSignInCode })
}

/** Finishes MTN number sign-in with the OTP; answers like `useLogin` (a session, or a two-factor challenge). */
export function useMtnLogin() {
  return useMutation({ mutationFn: mtnLogin, onSuccess: res => storeSession(res) })
}

export function useLoginTwoFactor() {
  return useMutation({ mutationFn: loginTwoFactor, onSuccess: res => storeSession(res) })
}

export function useSystemLogin() {
  return useMutation({ mutationFn: systemLogin, onSuccess: res => storeSession(res) })
}

export function useSystemLoginTwoFactor() {
  return useMutation({ mutationFn: systemLoginTwoFactor, onSuccess: res => storeSession(res) })
}

// TRU-FE-18
export function useInstallerLogin() {
  return useMutation({ mutationFn: installerLogin, onSuccess: res => storeSession(res) })
}

export function useInstallerLoginTwoFactor() {
  return useMutation({
    mutationFn: installerLoginTwoFactor,
    onSuccess: (res) => {
      useAuthStore.getState().setSession(res.data)
    },
  })
}

export function useRefresh() {
  return useMutation({ mutationFn: refresh })
}

export function useForgotPassword() {
  return useMutation({ mutationFn: forgotPassword })
}

export function useResetPassword() {
  return useMutation({ mutationFn: resetPassword })
}

export function useCompleteProfile() {
  return useMutation({ mutationFn: completeProfile })
}

export function useVerifyEmail() {
  return useMutation({ mutationFn: verifyEmail })
}

export function useVerifyReset() {
  return useMutation({ mutationFn: verifyReset })
}

export function useRegisterInvited() {
  return useMutation({ mutationFn: registerInvited })
}

/** The token is single-use on register, not on validate — safe to refetch; retry off so a bad link fails fast. */
export function useValidateInvite(token: string | null) {
  return useQuery({
    queryKey: ['validateInvite', token],
    queryFn: () => validateInvite({ params: { token: token! } }),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
  })
}

export function getSystemInstallersQueryOptions(payload?: SystemInstallersQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemInstallersList(payload),
    queryFn: () => getSystemInstallers(payload),
    placeholderData: keepPreviousData,
  })
}

export function getSystemInstallerReportsQueryOptions(payload?: SystemInstallerReportsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemInstallerReports(payload),
    queryFn: () => getSystemInstallerReports(payload),
    placeholderData: keepPreviousData,
  })
}

export function getSystemInstallationJobQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemInstallationJob(id),
    queryFn: () => getSystemInstallationJob({ id }),
    enabled: Boolean(id),
  })
}

export function getSystemInstallationDeviceCommandsQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemInstallationDeviceCommands(id),
    queryFn: () => getSystemInstallationDeviceCommands({ id }),
    enabled: Boolean(id),
  })
}

export function getSystemInstallationJobsQueryOptions(payload?: SystemInstallationJobsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemInstallationJobs(payload),
    queryFn: () => getSystemInstallationJobs(payload),
    placeholderData: keepPreviousData,
  })
}

function refreshInstallers() {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemInstallers })
}

export function useUpdateSystemInstaller() {
  return useMutation({ mutationFn: updateSystemInstaller, onSuccess: refreshInstallers })
}

export function useSuspendSystemInstaller() {
  return useMutation({ mutationFn: suspendSystemInstaller, onSuccess: refreshInstallers })
}

export function useReactivateSystemInstaller() {
  return useMutation({ mutationFn: reactivateSystemInstaller, onSuccess: refreshInstallers })
}

export function useResendSystemInstallerInvite() {
  return useMutation({ mutationFn: resendSystemInstallerInvite, onSuccess: refreshInstallers })
}

export function useReportSystemInstaller() {
  return useMutation({ mutationFn: reportSystemInstaller, onSuccess: refreshInstallers })
}

export function useCreateSystemInstaller() {
  return useMutation({ mutationFn: createSystemInstaller, onSuccess: refreshInstallers })
}

// TRU-FE-19 — installer portal dashboard.

export function getInstallerDashboardQueryOptions(params?: InstallerDashboardQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.installerDashboard, params ?? {}],
    queryFn: () => getInstallerDashboard(params),
    placeholderData: keepPreviousData,
  })
}

export function useInstallerDashboard(params?: InstallerDashboardQuery) {
  return useQuery(getInstallerDashboardQueryOptions(params))
}

export function useInstallerActivity(params?: InstallerActivityQuery) {
  return useQuery({
    queryKey: [...AUTH_QUERY_KEY.installerDashboard, 'activity', params ?? {}],
    queryFn: () => getInstallerActivity(params),
    placeholderData: keepPreviousData,
  })
}

export function useInstallerNotifications(limit?: number) {
  return useQuery({
    queryKey: AUTH_QUERY_KEY.installerNotifications(limit),
    queryFn: () => getInstallerNotifications(limit ? { limit } : undefined),
  })
}

// TRU-FE-22 — the prefix key covers the dashboard preview, the header bell and the page.
function refreshInstallerNotifications() {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerNotifications() })
}

export function useMarkInstallerNotificationRead() {
  return useMutation({ mutationFn: markInstallerNotificationRead, onSuccess: refreshInstallerNotifications })
}

export function useMarkAllInstallerNotificationsRead() {
  return useMutation({ mutationFn: markAllInstallerNotificationsRead, onSuccess: refreshInstallerNotifications })
}

export function useInstallerSupportTickets(payload?: InstallerSupportTicketsQuery) {
  return useQuery({
    queryKey: AUTH_QUERY_KEY.installerSupportTickets(payload),
    queryFn: () => getInstallerSupportTickets(payload),
    placeholderData: keepPreviousData,
  })
}

export function useInstallerSupportTicket(id: string | undefined) {
  return useQuery({
    queryKey: AUTH_QUERY_KEY.installerSupportTicket(id ?? ''),
    queryFn: () => getInstallerSupportTicket({ id: id! }),
    enabled: !!id,
  })
}

export function useCreateInstallerSupportTicket() {
  return useMutation({
    mutationFn: createInstallerSupportTicket,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerSupportTickets() })
      refreshInstallerNotifications()
    },
  })
}

function ticketAnswerHandlers() {
  return {
    onSuccess: (res: InstallerSupportTicketResponse) => {
      queryClient.setQueryData(AUTH_QUERY_KEY.installerSupportTicket(res.data.id), res)
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerSupportTickets() })
    },
  }
}

export function useReplyInstallerSupportTicket() {
  return useMutation({ mutationFn: replyInstallerSupportTicket, ...ticketAnswerHandlers() })
}

export function useUploadInstallerSupportTicketFiles() {
  return useMutation({ mutationFn: uploadInstallerSupportTicketFiles, ...ticketAnswerHandlers() })
}

/** Reference data (checklist, categories, tips) — changes with a deploy, not a session. */
export function useInstallerOptions() {
  return useQuery({ queryKey: AUTH_QUERY_KEY.installerOptions, queryFn: getInstallerOptions, staleTime: Infinity })
}

export function useInstallerDisplayPreferences() {
  return useQuery({ queryKey: AUTH_QUERY_KEY.installerDisplayPreferences, queryFn: getInstallerDisplayPreferences, staleTime: 5 * 60 * 1000 })
}

// TRU-FE-21 — installer settings. Every PATCH answers with the whole record, so it goes straight
// into the cache; the display time zone then reaches every page that reads it.
export function useUpdateInstallerDisplayPreferences() {
  return useMutation({
    mutationFn: updateInstallerDisplayPreferences,
    onSuccess: res => queryClient.setQueryData(AUTH_QUERY_KEY.installerDisplayPreferences, res),
  })
}

export function useInstallerProfile() {
  return useQuery({ queryKey: AUTH_QUERY_KEY.installerProfile, queryFn: getInstallerProfile, staleTime: 5 * 60 * 1000 })
}

export function useUpdateInstallerProfile() {
  return useMutation({
    mutationFn: updateInstallerProfile,
    onSuccess: res => queryClient.setQueryData(AUTH_QUERY_KEY.installerProfile, res),
  })
}

export function useUploadInstallerProfilePhoto() {
  return useMutation({
    mutationFn: uploadInstallerProfilePhoto,
    onSuccess: res => queryClient.setQueryData(AUTH_QUERY_KEY.installerProfile, res),
  })
}

export function useRemoveInstallerProfilePhoto() {
  return useMutation({
    mutationFn: removeInstallerProfilePhoto,
    onSuccess: res => queryClient.setQueryData(AUTH_QUERY_KEY.installerProfile, res),
  })
}

/** Every earlier session ends, so the new token pair replaces the stored one. */
export function useChangeInstallerPassword() {
  return useMutation({
    mutationFn: changeInstallerPassword,
    onSuccess: res => useAuthStore.getState().setSession(res.data),
  })
}

export function useInstallerNotificationPreferences() {
  return useQuery({ queryKey: AUTH_QUERY_KEY.installerNotificationPreferences, queryFn: getInstallerNotificationPreferences, staleTime: 5 * 60 * 1000 })
}

export function useUpdateInstallerNotificationPreferences() {
  return useMutation({
    mutationFn: updateInstallerNotificationPreferences,
    onSuccess: res => queryClient.setQueryData(AUTH_QUERY_KEY.installerNotificationPreferences, res),
  })
}

/** Always refetched on mount and focus: the device partner changes it. */
export function useInstallerWorkPreferences() {
  return useQuery({ queryKey: AUTH_QUERY_KEY.installerWorkPreferences, queryFn: getInstallerWorkPreferences })
}

export function useInstallerJobs(params?: InstallerJobsQuery) {
  return useQuery({
    queryKey: AUTH_QUERY_KEY.installerJobs(params),
    queryFn: () => getInstallerJobs(params),
    // Keep the last page on screen while the next one loads, so paging and filtering don't flash empty.
    placeholderData: keepPreviousData,
  })
}

/**
 * The installer's accepted, unfinished jobs booked from one Lagos day to another ("YYYY-MM-DD"), every page of
 * them. No placeholder data: while another range loads, the last one's jobs must not stand in for it.
 */
export function useInstallerBookedJobs(from: string | undefined, to: string | undefined) {
  return useQuery({
    queryKey: [...AUTH_QUERY_KEY.installerJobs(), 'booked', from, to],
    queryFn: async () => {
      const page = async (page: number) => (await getInstallerJobs({
        status: 'scheduled,en_route,in_progress,overdue,issue_reported',
        scheduledFrom: from,
        scheduledTo: to,
        limit: 100,
        page,
      })).data
      const first = await page(1)
      const rest = await Promise.all(
        Array.from({ length: Math.ceil(first.total / 100) - 1 }, (_, i) => page(i + 2)),
      )
      // An offer nobody accepted goes overdue too; its held-back phone is what tells it apart.
      return [first, ...rest].flatMap(p => p.items).filter(job => job.siteContactPhone !== null)
    },
    enabled: !!from && !!to,
  })
}

export function useInstallerJob(jobId: string | undefined) {
  return useQuery({
    queryKey: AUTH_QUERY_KEY.installerJob(jobId ?? ''),
    queryFn: async () => withQueuedTicks(await getInstallerJob({ jobId: jobId! }), jobId!),
    enabled: !!jobId,
    // Poll while a device check runs.
    refetchInterval: (query) => {
      const units = query.state.data?.data?.commandSetup?.units ?? []
      return units.some(u => u.check?.status === 'running') ? 4000 : false
    },
    // A 404 is an answer ("not found, or not yours"), not a blip worth retrying.
    retry: (count, error) => error.statusCode !== 404 && count < 2,
  })
}

// Any job change moves it between the dashboard sections, the list tabs and the counters; a 409
// means it changed under us. Either way everything that shows jobs is stale.
function refreshInstallerJobs(jobId?: string) {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerDashboard })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerNotifications() })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerJobs() })
  if (jobId)
    queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerJob(jobId) })
}

/** Mutations that answer with the whole job write it straight into the job's cache. */
function jobMutationHandlers<TVars extends { jobId: string }>() {
  return {
    onSuccess: (res: InstallerJobResponse, { jobId }: TVars) => {
      queryClient.setQueryData(AUTH_QUERY_KEY.installerJob(jobId), res)
      refreshInstallerJobs()
    },
    onError: (error: ServerErrorResponse, { jobId }: TVars) => {
      if (error.statusCode === 409)
        refreshInstallerJobs(jobId)
    },
  }
}

/**
 * Edits that change only this job (tick, notes, photo removal, verification) write the answer into
 * the job's cache and leave the dashboard, bell and list alone: none of them shows these fields.
 */
function jobEditHandlers<TVars extends { jobId: string }>() {
  return {
    onSuccess: (res: InstallerJobResponse, { jobId }: TVars) => {
      queryClient.setQueryData(AUTH_QUERY_KEY.installerJob(jobId), res)
    },
    onError: (error: ServerErrorResponse, { jobId }: TVars) => {
      if (error.statusCode === 409)
        queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerJob(jobId) })
    },
  }
}

export function useAcceptInstallerJob() {
  return useMutation({ mutationFn: acceptInstallerJob, ...jobMutationHandlers<{ jobId: string }>() })
}

export function useRejectInstallerJob() {
  return useMutation({
    mutationFn: rejectInstallerJob,
    // The job is no longer ours — drop it rather than cache the id-only answer.
    onSuccess: (_res, { jobId }) => {
      queryClient.removeQueries({ queryKey: AUTH_QUERY_KEY.installerJob(jobId) })
      refreshInstallerJobs()
    },
    onError: (error, { jobId }) => {
      if (error.statusCode === 409)
        refreshInstallerJobs(jobId)
    },
  })
}

export function useSetOffInstallerJob() {
  return useMutation({ mutationFn: setOffInstallerJob, ...jobMutationHandlers<{ jobId: string }>() })
}

/** A snapshot from where the installer is now. It holds a location, so nothing outlives the screen. */
export function useInstallerJobRoute() {
  return useMutation({
    mutationFn: getInstallerJobRoute,
    gcTime: 0,
    onError: (error, { jobId }) => {
      if (error.statusCode === 409)
        refreshInstallerJobs(jobId)
    },
  })
}

export function useStartInstallerJob() {
  return useMutation({ mutationFn: startInstallerJob, ...jobMutationHandlers<{ jobId: string }>() })
}

function withTick(res: InstallerJobResponse, itemKey: string, checked: boolean): InstallerJobResponse {
  const job = res.data
  let delta = 0
  const groups = job.checklist.groups.map(g => ({
    ...g,
    items: g.items.map((item) => {
      if (item.key !== itemKey || item.checked === checked)
        return item
      delta = checked ? 1 : -1
      return { ...item, checked, checkedAt: checked ? new Date().toISOString() : null }
    }),
  }))
  const completed = job.checklist.completed + delta
  const { total } = job.checklist
  const next: InstallerJobDetail = {
    ...job,
    checklist: { ...job.checklist, groups, completed },
    completion: { ...job.completion, checklist: `${completed}/${total}` },
    actions: { ...job.actions, canComplete: job.actions.canTick && completed === total },
  }
  return { ...res, data: next }
}

/** Optimistic: the box flips at once and the server's answer replaces it. Ticks run in order. */
const CHECKLIST_MUTATION_KEY = ['installerChecklist']

/** Ticks still on their way to the server, re-applied so a server copy taken before them can't untick them on screen. */
function withQueuedTicks(res: InstallerJobResponse, jobId: string, except?: SetInstallerChecklistItemPayload): InstallerJobResponse {
  return queryClient.getMutationCache()
    .findAll({ mutationKey: CHECKLIST_MUTATION_KEY, status: 'pending' })
    .map(m => m.state.variables as SetInstallerChecklistItemPayload | undefined)
    .filter((v): v is SetInstallerChecklistItemPayload => !!v && v.jobId === jobId && v !== except)
    .reduce((job, v) => withTick(job, v.itemKey, v.data.checked), res)
}

export function useSetInstallerChecklistItem() {
  return useMutation({
    mutationFn: setInstallerChecklistItem,
    mutationKey: CHECKLIST_MUTATION_KEY,
    scope: { id: 'installerChecklist' },
    onMutate: async ({ jobId, itemKey, data }) => {
      const key = AUTH_QUERY_KEY.installerJob(jobId)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<InstallerJobResponse>(key)
      if (previous)
        queryClient.setQueryData(key, withTick(previous, itemKey, data.checked))
      return { previous }
    },
    onSuccess: (res: InstallerJobResponse, vars: SetInstallerChecklistItemPayload) => {
      queryClient.setQueryData(AUTH_QUERY_KEY.installerJob(vars.jobId), withQueuedTicks(res, vars.jobId, vars))
    },
    onError: (error, vars, context) => {
      if (context?.previous)
        queryClient.setQueryData(AUTH_QUERY_KEY.installerJob(vars.jobId), context.previous)
      jobEditHandlers<SetInstallerChecklistItemPayload>().onError(error, vars)
    },
  })
}

/** Only the notes are merged: the answer is the whole job and could undo a tick made meanwhile. */
export function useSaveInstallerJobNotes() {
  return useMutation({
    mutationFn: saveInstallerJobNotes,
    onSuccess: (res: InstallerJobResponse, { jobId }: SaveInstallerJobNotesPayload) => {
      queryClient.setQueryData<InstallerJobResponse>(AUTH_QUERY_KEY.installerJob(jobId), old => old
        ? {
            ...old,
            data: {
              ...old.data,
              notes: res.data.notes,
              completion: { ...old.data.completion, notes: res.data.completion.notes },
            },
          }
        : res)
    },
    onError: jobEditHandlers<SaveInstallerJobNotesPayload>().onError,
  })
}

export function useReportInstallerJobIssue() {
  return useMutation({ mutationFn: reportInstallerJobIssue, ...jobMutationHandlers<ReportInstallerJobIssuePayload>() })
}

export function useCompleteInstallerJob() {
  return useMutation({ mutationFn: completeInstallerJob, ...jobMutationHandlers<{ jobId: string }>() })
}

/** The upload answer is undocumented, so read the new evidence back through the job. */
export function useUploadInstallerEvidence() {
  return useMutation({
    mutationFn: uploadInstallerEvidence,
    onSuccess: (_res, { jobId }) => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerJob(jobId) }),
    onError: (error, { jobId }) => {
      if (error.statusCode === 409)
        queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerJob(jobId) })
    },
  })
}

export function useDeleteInstallerEvidence() {
  return useMutation({ mutationFn: deleteInstallerEvidence, ...jobEditHandlers<DeleteInstallerEvidencePayload>() })
}

export function useStartInstallerDeviceVerification() {
  return useMutation({
    mutationFn: startInstallerDeviceVerification,
    ...jobEditHandlers<{ jobId: string }>(),
  })
}

export function useSendInstallerDeviceCommand() {
  return useMutation({
    mutationFn: sendInstallerDeviceCommand,
    onSettled: (_res: InstallerDeviceCommandResponse | undefined, _error: ServerErrorResponse | null, { jobId }: Parameters<typeof sendInstallerDeviceCommand>[0]) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.installerJob(jobId), exact: true })
    },
  })
}

/** What the platform sees from a unit's tracker, every 10 seconds while `enabled`. */
export function useInstallerUnitLive(jobId: string, unit: number, enabled: boolean) {
  return useQuery({
    queryKey: AUTH_QUERY_KEY.installerUnitLive(jobId, unit),
    queryFn: () => getInstallerUnitLive({ jobId, unit }),
    enabled,
    refetchInterval: enabled ? 10_000 : false,
  })
}

export function useRunInstallerDeviceCheck() {
  return useMutation({
    mutationFn: runInstallerDeviceCheck,
    onSuccess: (res: InstallerJobResponse, { jobId }: Parameters<typeof runInstallerDeviceCheck>[0]) => {
      queryClient.setQueryData(AUTH_QUERY_KEY.installerJob(jobId), res)
    },
  })
}

export { exportInstallerJobs, getInstallerEvidenceLink, getInstallerJobs, getInstallerSupportTicketAttachmentLink }

export function useLogout() {
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      useAuthStore.getState().logout()
    },
  })
}

export function useUploadMedia() {
  return useMutation({ mutationFn: uploadMedia })
}

export { uploadMedia }

/** Plain-function logout for session stores: revokes the refresh token server-side. The caller clears local state. */
export { logout as revokeSession }

// Profile and preferences

export function getMeQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.me, queryFn: getMe })
}

export function getProfileQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.profile, queryFn: getProfile })
}

export function getNotificationPreferencesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.notificationPreferences,
    queryFn: getNotificationPreferences,
  })
}

export function getDispatchPreferencesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dispatchPreferences,
    queryFn: getDispatchPreferences,
  })
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.profile })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.me })
    },
  })
}

export function useUpdateNotificationPreferences() {
  return useMutation({
    mutationFn: updateNotificationPreferences,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.notificationPreferences })
    },
  })
}

export function useUpdateDispatchPreferences() {
  return useMutation({
    mutationFn: updateDispatchPreferences,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dispatchPreferences })
    },
  })
}

// Organization users/settings

export function getOrganizationUsersQueryOptions(payload?: OrganizationUsersQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.organizationUsers(payload),
    queryFn: () => getOrganizationUsers(payload),
  })
}

export function getOrganizationSettingsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.organizationSettings,
    queryFn: getOrganizationSettings,
  })
}

export function useInviteUser() {
  return useMutation({
    mutationFn: inviteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organizationUsers() })
    },
  })
}

export function useResendOrgInvite() {
  return useMutation({ mutationFn: resendOrgInvite })
}

export function useChangeRole() {
  return useMutation({
    mutationFn: changeRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organizationUsers() })
    },
  })
}

export function useUpdateOrganizationUser() {
  return useMutation({
    mutationFn: updateOrganizationUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organizationUsers() })
    },
  })
}

export function useDeleteOrganizationUser() {
  return useMutation({
    mutationFn: deleteOrganizationUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organizationUsers() })
    },
  })
}

export function useUpdatePendingInvite() {
  return useMutation({
    mutationFn: updatePendingInvite,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organizationUsers() })
    },
  })
}

export function useRevokePendingInvite() {
  return useMutation({
    mutationFn: revokePendingInvite,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organizationUsers() })
    },
  })
}

/** Every earlier session ends on the server, so the new one is stored straight away. */
export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
    onSuccess: res => useAuthStore.getState().setSession(res.data),
  })
}

export function useUpdateOrganizationUserStatus() {
  return useMutation({
    mutationFn: updateOrganizationUserStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organizationUsers() })
    },
  })
}

export function useUpdateOrganizationSettings() {
  return useMutation({
    mutationFn: updateOrganizationSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organizationSettings })
    },
  })
}

// Activity log

export function getActivityLogQueryOptions(payload?: ActivityLogQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.activityLog(payload),
    queryFn: () => getActivityLog(payload),
  })
}

export function getAuditEventsQueryOptions(payload?: AuditEventsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.auditEvents(payload),
    queryFn: () => getAuditEvents(payload),
    placeholderData: keepPreviousData,
  })
}

export function getAuditReportQueryOptions(payload?: AuditReportQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.auditReport(payload),
    queryFn: () => getAuditReport(payload),
    gcTime: 0,
    staleTime: 0,
  })
}

export function getSystemActivityLogQueryOptions(payload?: ActivityLogQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemActivityLog(payload),
    queryFn: () => getSystemActivityLog(payload),
  })
}

// System admins and admin invites

export function getSystemAdminsQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.systemAdmins, queryFn: getSystemAdmins })
}

export function getSystemSecurityOverviewQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSecurityOverview,
    queryFn: getSystemSecurityOverview,
  })
}

export function getSystemFailedLoginsQueryOptions(payload?: SystemFailedLoginsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemFailedLogins(payload),
    queryFn: () => getSystemFailedLogins(payload),
  })
}

export function getSystemAuthEventsQueryOptions(payload?: SystemAuthEventsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemAuthEvents(payload),
    queryFn: () => getSystemAuthEvents(payload),
  })
}

export function getSystemAutoBlockRulesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemAutoBlockRules,
    queryFn: getSystemAutoBlockRules,
  })
}

export function useUpdateSystemAutoBlockRule() {
  return useMutation({
    mutationFn: updateSystemAutoBlockRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemAutoBlockRules })
    },
  })
}

export function getSystemSecurityEventsQueryOptions(payload?: SystemSecurityEventsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSecurityEvents(payload),
    queryFn: () => getSystemSecurityEvents(payload),
  })
}

export function getSupportPartnersQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.supportPartners, queryFn: getSupportPartners })
}

export function getSupportPartnerTenantsQueryOptions(partnerId: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.supportPartnerTenants(partnerId),
    queryFn: () => getSupportPartnerTenants(partnerId),
    enabled: !!partnerId,
  })
}

function invalidateSupportPartners() {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.supportPartners })
  queryClient.invalidateQueries({ queryKey: ['supportPartnerTenants'] })
  queryClient.invalidateQueries({ queryKey: ['systemTenants'] })
}

export function useAssignTenantSupportPartner() {
  return useMutation({ mutationFn: assignTenantSupportPartner, onSuccess: invalidateSupportPartners })
}

export function useSetSupportPartnerTenants() {
  return useMutation({ mutationFn: setSupportPartnerTenants, onSuccess: invalidateSupportPartners })
}

export function useRaiseStaffSupportTicket() {
  return useMutation({
    mutationFn: async ({ files, ...body }: RaiseStaffSupportTicketPayload & { files?: File[] }) => {
      const raised = await raiseStaffSupportTicket(body)
      if (files?.length)
        await attachStaffSupportTicketFiles({ ticketId: raised.data.ticket.id, files })
      return raised
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['systemSupportTickets'] })
    },
  })
}

export function getSystemAdminInvitesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemAdminInvites,
    queryFn: getSystemAdminInvites,
  })
}

export function useCreateSystemAdmin() {
  return useMutation({
    mutationFn: createSystemAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemAdmins })
    },
  })
}

export function useUpdateSystemAdminStatus() {
  return useMutation({
    mutationFn: updateSystemAdminStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemAdmins })
    },
  })
}

export function useDeleteSystemAdmin() {
  return useMutation({
    mutationFn: deleteSystemAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemAdmins })
    },
  })
}

export function getStaffRolesQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.staffRoles, queryFn: getStaffRoles })
}

export function getStaffPermissionsQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.staffPermissions, queryFn: getStaffPermissions })
}

function invalidateStaffAccess() {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.staffRoles })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemAdmins })
}

export function useCreateStaffRole() {
  return useMutation({ mutationFn: createStaffRole, onSuccess: invalidateStaffAccess })
}

export function useUpdateStaffRole() {
  return useMutation({ mutationFn: updateStaffRole, onSuccess: invalidateStaffAccess })
}

export function useDeleteStaffRole() {
  return useMutation({ mutationFn: deleteStaffRole, onSuccess: invalidateStaffAccess })
}

export function useSetStaffMemberRole() {
  return useMutation({ mutationFn: setStaffMemberRole, onSuccess: invalidateStaffAccess })
}

export function useSetStaffMemberCustomRole() {
  return useMutation({ mutationFn: setStaffMemberCustomRole, onSuccess: invalidateStaffAccess })
}

export function useSetStaffMemberPermissions() {
  return useMutation({ mutationFn: setStaffMemberPermissions, onSuccess: invalidateStaffAccess })
}

export function useSystemChangePassword() {
  return useMutation({ mutationFn: systemChangePassword })
}

export function useCreateSystemAdminInvite() {
  return useMutation({
    mutationFn: createSystemAdminInvite,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemAdminInvites })
    },
  })
}

export function useDeleteSystemAdminInvite() {
  return useMutation({
    mutationFn: deleteSystemAdminInvite,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemAdminInvites })
    },
  })
}

export function useResendSystemAdminInvite() {
  return useMutation({ mutationFn: resendSystemAdminInvite })
}

// System tenants

export function getSystemTenantsQueryOptions(payload?: SystemTenantsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenants(payload),
    queryFn: () => getSystemTenants(payload),
  })
}

export function getSystemTenantsSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenantsSummary,
    queryFn: getSystemTenantsSummary,
  })
}

export function getSystemTenantQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenant(id),
    queryFn: () => getSystemTenant({ id }),
  })
}

export function getSystemTenantBillingQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenantBilling(id),
    queryFn: () => getSystemTenantBilling({ id }),
  })
}

export function useSystemTenantBilling(id: string, enabled = true) {
  return useQuery({ ...getSystemTenantBillingQueryOptions(id), enabled: enabled && !!id })
}

export function getSystemTenantsExportQueryOptions(payload?: SystemTenantsQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemTenants(payload), 'export'],
    queryFn: () => exportSystemTenants(payload),
  })
}

export function useCreateTenant() {
  return useMutation({
    mutationFn: createTenant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenants() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenantsSummary })
    },
  })
}

export function useUpdateTenant() {
  return useMutation({
    mutationFn: updateTenant,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenants() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenant(id) })
    },
  })
}

export function useDeleteTenant() {
  return useMutation({
    mutationFn: deleteTenant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenants() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenantsSummary })
    },
  })
}

export function useUpdateTenantStatus() {
  return useMutation({
    mutationFn: updateTenantStatus,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenants() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenant(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenantsSummary })
    },
  })
}

export function useResendTenantInvite() {
  return useMutation({ mutationFn: resendTenantInvite })
}

// System devices and device catalog

export function getSystemDevicesQueryOptions(payload?: SystemDevicesQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDevices(payload),
    queryFn: () => getSystemDevices(payload),
  })
}

export function getSystemDeviceQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDevice(id),
    queryFn: () => getSystemDevice({ id }),
  })
}

export function getSystemDeviceConnectionQueryOptions(imei: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDeviceConnection(imei),
    queryFn: () => getSystemDeviceConnection({ imei }),
    enabled: Boolean(imei),
  })
}

export function useQuerySystemDevice() {
  return useMutation({ mutationFn: querySystemDevice })
}

/** A tracker's replies since `since`, every 5 seconds while `poll`. */
export function useSystemDeviceReplies(imei: string, since: string | null, poll: boolean) {
  return useQuery({
    queryKey: ['systemDeviceReplies', imei, since],
    queryFn: () => getSystemDeviceReplies({ imei, since: since! }),
    enabled: !!since,
    refetchInterval: poll ? 5000 : false,
  })
}

export { getSystemDeviceReplies, querySystemDevice }

export function useClearSystemDeviceCarrierBlock() {
  return useMutation({
    mutationFn: clearSystemDeviceCarrierBlock,
    onSuccess: (_res, { imei }) => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceConnection(imei) }),
  })
}

export function getSystemDeviceManufacturersQueryOptions(period?: SystemSnapshotPeriod, scope?: SystemDeviceManufacturerScope) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDeviceManufacturers(period, scope),
    queryFn: () => getSystemDeviceManufacturers(period, scope),
  })
}

export function getSystemSimCarrierBreakdownQueryOptions(period?: SystemSnapshotPeriod) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSimCarrierBreakdown(period),
    queryFn: () => getSystemSimCarrierBreakdown(period),
  })
}

export function getSystemRevenueByMonthQueryOptions(months?: number) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemRevenueByMonth, months],
    queryFn: () => getSystemRevenueByMonth(months),
  })
}

export function getSystemTenantGrowthQueryOptions(months?: number) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemTenantGrowth, months],
    queryFn: () => getSystemTenantGrowth(months),
  })
}

export function getSystemSimDataUsageQueryOptions(days?: number) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemSimDataUsage, days],
    queryFn: () => getSystemSimDataUsage(days),
  })
}

export function getSystemDeviceMessageRateQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDeviceMessageRate,
    queryFn: getSystemDeviceMessageRate,
  })
}

export function getSystemDevicesSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDevicesSummary,
    queryFn: getSystemDevicesSummary,
  })
}

export function getStillReportingDevicesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.stillReportingDevices,
    queryFn: getStillReportingDevices,
  })
}

export function useStillReportingDevices() {
  return useQuery(getStillReportingDevicesQueryOptions())
}

export function getUnrecognisedDevicesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.unrecognisedDevices,
    queryFn: getUnrecognisedDevices,
  })
}

export function useUnrecognisedDevices() {
  return useQuery(getUnrecognisedDevicesQueryOptions())
}

export function useActOnUnrecognisedDevice() {
  return useMutation({
    mutationFn: actOnUnrecognisedDevice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.unrecognisedDevices })
    },
  })
}

export function getSystemDevicesCatalogQueryOptions(payload?: SystemDeviceCatalogQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDevicesCatalog(payload),
    queryFn: () => getSystemDevicesCatalog(payload),
  })
}

export function getSystemDevicesCatalogExportQueryOptions(payload?: SystemDeviceCatalogQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemDevicesCatalog(payload), 'export'],
    queryFn: () => exportSystemDevicesCatalog(payload),
  })
}

export function getSystemDevicesExportQueryOptions(payload?: SystemDevicesQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemDevices(payload), 'export'],
    queryFn: () => exportSystemDevices(payload),
  })
}

export function useCreateDeviceCatalogEntry() {
  return useMutation({
    mutationFn: createDeviceCatalogEntry,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesCatalog() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

export function useUpdateDeviceCatalogEntry() {
  return useMutation({
    mutationFn: updateDeviceCatalogEntry,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesCatalog() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

export function useDeleteDeviceCatalogEntry() {
  return useMutation({
    mutationFn: deleteDeviceCatalogEntry,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesCatalog() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevices() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

// TRU-FE-5 § 7 — Suspend and reinstate a device.
// Do NOT optimistically update on 503 — the change did not happen and can be retried.
export function useSuspendSystemDevice() {
  return useMutation({
    mutationFn: suspendSystemDevice,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevices() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevice(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

export function useReinstateSystemDevice() {
  return useMutation({
    mutationFn: reinstateSystemDevice,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevices() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevice(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

export function useUpdateSystemDevice() {
  return useMutation({
    mutationFn: updateSystemDevice,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevices() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevice(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

export function useAssignSystemDevices() {
  return useMutation({
    mutationFn: assignSystemDevices,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevices() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

export function useImportPlatformStock() {
  return useMutation({
    mutationFn: importPlatformStock,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevices() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

export function useRetryDeviceProvisioning() {
  return useMutation({
    mutationFn: retryDeviceProvisioning,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevices() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevicesSummary })
    },
  })
}

export function useAssignSystemInstallationOrder() {
  return useMutation({
    mutationFn: assignSystemInstallationOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['systemInstallationJobs'] })
    },
  })
}

export function useUpdateSystemInstallationOrder() {
  return useMutation({
    mutationFn: updateSystemInstallationOrder,
    onSuccess: (_, { id }) => Promise.all([
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemInstallationJob(id) }),
      queryClient.invalidateQueries({ queryKey: ['systemInstallationJobs'] }),
    ]),
  })
}

// System SIMs

export function getSystemSimsQueryOptions(payload?: SystemSimsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSims(payload),
    queryFn: () => getSystemSims(payload),
  })
}

export function getSystemSimQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSim(id),
    queryFn: () => getSystemSim({ id }),
  })
}

export function getSystemSimsSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSimsSummary,
    queryFn: getSystemSimsSummary,
  })
}

export function getSystemSimsRequestsQueryOptions(payload?: SystemSimRequestsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSimsRequests(payload),
    queryFn: () => getSystemSimsRequests(payload),
  })
}

export function getSystemSimsRequestsSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSimsRequestsSummary,
    queryFn: getSystemSimsRequestsSummary,
  })
}

export function getSystemSimsRequestsExportQueryOptions(payload?: SystemSimRequestsQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemSimsRequests(payload), 'export'],
    queryFn: () => exportSystemSimsRequests(payload),
  })
}

export function getSystemSimsBatchesQueryOptions(payload?: SystemSimBatchesQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSimsBatches(payload),
    queryFn: () => getSystemSimsBatches(payload),
  })
}

export function getSystemSimsBatchesSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSimsBatchesSummary,
    queryFn: getSystemSimsBatchesSummary,
  })
}

export function getSystemSimBatchQueryOptions({ id }: GetSimBatchPayload) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSimBatch(id),
    queryFn: () => getSystemSimBatch({ id }),
  })
}

export function getSystemSimsBatchesExportQueryOptions(payload?: SystemSimBatchesQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemSimsBatches(payload), 'export'],
    queryFn: () => exportSystemSimsBatches(payload),
  })
}

export function getSystemSimsExportQueryOptions(payload?: SystemSimsQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemSims(payload), 'export'],
    queryFn: () => exportSystemSims(payload),
  })
}

export function useUpdateSystemSim() {
  return useMutation({
    mutationFn: updateSystemSim,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSims() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSim(id) })
    },
  })
}

function invalidateSystemSims(id?: string) {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSims() })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsSummary })
  if (id) queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSim(id) })
}

export function useCreateSystemSim() {
  return useMutation({
    mutationFn: createSystemSim,
    onSuccess: () => invalidateSystemSims(),
  })
}

export function useImportSystemSims() {
  return useMutation({
    mutationFn: importSystemSims,
    onSuccess: () => invalidateSystemSims(),
  })
}

export function useDeleteSystemSim() {
  return useMutation({
    mutationFn: deleteSystemSim,
    onSuccess: (_, { id }) => {
      invalidateSystemSims()
      queryClient.removeQueries({ queryKey: AUTH_QUERY_KEY.systemSim(id) })
    },
  })
}

export function useActivateSystemSim() {
  return useMutation({
    mutationFn: activateSystemSim,
    onSuccess: (_, { id }) => invalidateSystemSims(id),
  })
}

export function useBulkSystemSimStatus() {
  return useMutation({
    mutationFn: bulkSystemSimStatus,
    onSuccess: (_, { ids }) => {
      invalidateSystemSims()
      ids.forEach((id) => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSim(id) }))
    },
  })
}

export function useReassignSystemSim() {
  return useMutation({
    mutationFn: reassignSystemSim,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSims() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSim(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDevices() })
    },
  })
}

export function useSuspendSystemSim() {
  return useMutation({
    mutationFn: suspendSystemSim,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSims() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSim(id) })
    },
  })
}

export function useApproveSIMRequest() {
  return useMutation({
    mutationFn: approveSIMRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsRequests() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsRequestsSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSims() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsSummary })
    },
  })
}

export function useRejectSIMRequest() {
  return useMutation({
    mutationFn: rejectSIMRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsRequests() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsRequestsSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSims() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsSummary })
    },
  })
}

export function useRetrySimBatch() {
  return useMutation({
    mutationFn: retrySimBatch,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsBatches() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSimsBatchesSummary })
    },
  })
}

// Feature flags and system settings

export function getSystemFeatureFlagsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemFeatureFlags,
    queryFn: getSystemFeatureFlags,
  })
}

export function getSystemSettingsQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.systemSettings, queryFn: getSystemSettings })
}

export function getSystemFeatureFlagsHistoryQueryOptions(limit = 50) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemFeatureFlagsHistory, limit],
    queryFn: () => getSystemFeatureFlagsHistory(limit),
  })
}

/** Keys on for the signed-in user. Realtime `features.changed` invalidates it. */
export function getFeaturesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.features,
    queryFn: getFeatures,
    staleTime: 5 * 60 * 1000,
  })
}

export function getPublicFeaturesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.publicFeatures,
    queryFn: getPublicFeatures,
    staleTime: 60 * 1000,
  })
}

export function useUpdateFeatureFlag() {
  return useMutation({
    mutationFn: updateFeatureFlag,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemFeatureFlags })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemFeatureFlagsHistory })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.features })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.publicFeatures })
    },
  })
}

export function useUpdateSystemSettings() {
  return useMutation({
    mutationFn: updateSystemSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSettings })
    },
  })
}

// TRU-FE-7 § B — AI hooks.
export function getAIGovernanceQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.aiGovernance, queryFn: getAIGovernance })
}
export function useAIGovernance() {
  return useQuery(getAIGovernanceQueryOptions())
}
export function useUpdateAIGovernance() {
  return useMutation({
    mutationFn: updateAIGovernance,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.aiGovernance })
    },
  })
}
export function getAIUsageQueryOptions(payload?: AIUsageQuery) {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.aiUsage(payload), queryFn: () => getAIUsage(payload) })
}
export function useAIUsage(payload?: AIUsageQuery) {
  return useQuery(getAIUsageQueryOptions(payload))
}
export function getAIRequestsQueryOptions(payload?: AIRequestsQuery) {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.aiRequests(payload), queryFn: () => getAIRequests(payload) })
}
export function useAIRequests(payload?: AIRequestsQuery) {
  return useQuery(getAIRequestsQueryOptions(payload))
}
export function useUpdateOpenRouterCredential() {
  return useMutation({ mutationFn: updateOpenRouterCredential })
}
export { exportAIRequests }

// TRU-FE-7 § D — per-account 2FA.
export function getTwoFactorQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.twoFactor, queryFn: getTwoFactor })
}
export function useTwoFactor() {
  return useQuery(getTwoFactorQueryOptions())
}
function invalidateTwoFactor() {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.twoFactor })
}
export function useEnrolTwoFactor() {
  return useMutation({ mutationFn: enrolTwoFactor, onSuccess: invalidateTwoFactor })
}
export function useConfirmTwoFactor() {
  return useMutation({ mutationFn: confirmTwoFactor, onSuccess: invalidateTwoFactor })
}
export function useDisableTwoFactor() {
  return useMutation({ mutationFn: disableTwoFactor, onSuccess: invalidateTwoFactor })
}

// Dashboard, reference data, and subscription plans

export function getSystemDashboardQueryOptions(range?: SystemDashboardRange) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemDashboard, range ?? null],
    queryFn: () => getSystemDashboard(range),
  })
}

export function getSystemHealthQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.systemHealth, queryFn: getSystemHealth })
}

export function getSystemRefDataDeviceCatalogQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemRefDataDeviceCatalog,
    queryFn: getSystemRefDataDeviceCatalog,
  })
}

export function getSystemRefDataTenantOnboardingQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemRefDataTenantOnboarding,
    queryFn: getSystemRefDataTenantOnboarding,
  })
}

export function getSystemSubscriptionPlansQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSubscriptionPlans,
    queryFn: getSystemSubscriptionPlans,
  })
}

export function useUpdateSubscriptionPlanPrice() {
  return useMutation({
    mutationFn: updateSubscriptionPlanPrice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSubscriptionPlans })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.subscriptionPlans })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingPlans })
    },
  })
}

export function getSubscriptionPlansQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.subscriptionPlans, queryFn: getSubscriptionPlans })
}

export function getOnboardingPlansQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.onboardingPlans, queryFn: getOnboardingPlans })
}

export function getOnboardingSubscriptionCapsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingSubscriptionCaps,
    queryFn: getOnboardingSubscriptionCaps,
  })
}

export function getOnboardingBusinessInfoQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingBusinessInfo,
    queryFn: getOnboardingBusinessInfo,
  })
}

export function useTenantStorageUsage() {
  return useQuery({
    queryKey: AUTH_QUERY_KEY.tenantStorageUsage,
    queryFn: getTenantStorageUsage,
  })
}

export function getOnboardingKycDocumentsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingKycDocuments,
    queryFn: getOnboardingKycDocuments,
  })
}

export function getOnboardingStatusQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingStatus,
    queryFn: getOnboardingStatus,
  })
}

export function useUpdateOnboardingBusinessInfo() {
  return useMutation({
    mutationFn: updateOnboardingBusinessInfo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingBusinessInfo })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingStatus })
    },
  })
}

export function useUploadOnboardingKycDocument() {
  return useMutation({
    mutationFn: uploadOnboardingKycDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingKycDocuments })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingStatus })
    },
  })
}

export function useDeleteOnboardingKycDocument() {
  return useMutation({
    mutationFn: deleteOnboardingKycDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingKycDocuments })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingStatus })
    },
  })
}

export function useCreatePaymentIntent() {
  return useMutation({ mutationFn: createPaymentIntent })
}

export function useSubmitEnterpriseEnquiry() {
  return useMutation({ mutationFn: submitEnterpriseEnquiry })
}

export function useProvisionDevices() {
  return useMutation({ mutationFn: provisionDevices })
}

export function useRegisterSims() {
  return useMutation({ mutationFn: registerSims })
}

export function useImportSimsFromCsv() {
  return useMutation({ mutationFn: importSimsFromCsv })
}

export function useDownloadSimImportTemplate() {
  return useMutation({ mutationFn: downloadSimImportTemplate })
}

export function useImportSims() {
  return useMutation({
    mutationFn: importSims,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.sims() })
    },
  })
}

export function useDownloadSimRequestDeviceMappingTemplate() {
  return useMutation({ mutationFn: downloadSimRequestDeviceMappingTemplate })
}

export function useUploadSimRequestDeviceMapping() {
  return useMutation({ mutationFn: uploadSimRequestDeviceMapping })
}

export function useCreateSimRequest() {
  return useMutation({
    mutationFn: createSimRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.simRequests })
    },
  })
}

export function useCreateSim() {
  return useMutation({
    mutationFn: createSim,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.sims() })
    },
  })
}

export function getSimDataBundlesQueryOptions(payload: SimDataBundlesQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.simDataBundles(payload),
    queryFn: () => getSimDataBundles(payload),
  })
}

// ─── Tenant — SIMs ────────────────────────────────────────────────────────────

export function getSimsQueryOptions(payload?: SimsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.sims(payload),
    queryFn: () => getSims(payload),
  })
}

export function getSimQueryOptions({ id }: GetSimPayload) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.sim(id),
    queryFn: () => getSim({ id }),
  })
}

export function getSimCarriersQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.simCarriers,
    queryFn: getSimCarriers,
  })
}

export function getSimRequestsQueryOptions(payload?: SimRequestsQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.simRequests, payload?.params ?? {}],
    queryFn: () => getSimRequests(payload),
    placeholderData: keepPreviousData,
  })
}

export function getSimRequestQueryOptions({ id }: GetSimRequestPayload) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.simRequest(id),
    queryFn: () => getSimRequest({ id }),
  })
}

function invalidateSims(id?: string) {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.sims() })
  if (id) queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.sim(id) })
}

export function useUpdateSim() {
  return useMutation({
    mutationFn: updateSim,
    onSuccess: (_, { id }) => invalidateSims(id),
  })
}

export function useDeleteSim() {
  return useMutation({
    mutationFn: deleteSim,
    onSuccess: () => invalidateSims(),
  })
}

export function useSuspendSim() {
  return useMutation({
    mutationFn: suspendSim,
    onSuccess: (_, { id }) => invalidateSims(id),
  })
}

export function useReactivateSim() {
  return useMutation({
    mutationFn: reactivateSim,
    onSuccess: (_, { id }) => invalidateSims(id),
  })
}

export function useUnassignSimDevice() {
  return useMutation({
    mutationFn: unassignSimDevice,
    onSuccess: (_, { id }) => invalidateSims(id),
  })
}

export { exportSims }

export function getDataBundleAllocationsQueryOptions(payload?: DataBundleAllocationsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleAllocations(payload),
    queryFn: () => getDataBundleAllocations(payload),
  })
}

export function getDataBundleTransactionsQueryOptions(payload?: DataBundleTransactionsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleTransactions(payload),
    queryFn: () => getDataBundleTransactions(payload),
  })
}

export function getDataBundleSpendTrendQueryOptions(payload?: DataBundleAnalyticsRangeQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleSpendTrend(payload),
    queryFn: () => getDataBundleSpendTrend(payload),
  })
}

export function getDataBundleSpendBreakdownQueryOptions(payload?: DataBundleAnalyticsRangeQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleSpendBreakdown(payload),
    queryFn: () => getDataBundleSpendBreakdown(payload),
  })
}

export function getDataBundleCarrierDistributionQueryOptions(payload?: DataBundleAnalyticsRangeQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleCarrierDistribution(payload),
    queryFn: () => getDataBundleCarrierDistribution(payload),
  })
}

export function getDataBundleSubscriptionUsageQueryOptions(payload?: DataBundleAnalyticsRangeQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleSubscriptionUsage(payload),
    queryFn: () => getDataBundleSubscriptionUsage(payload),
  })
}

export function getDataBundleRatesQueryOptions(payload?: DataBundleRatesQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleRates(payload),
    queryFn: () => getDataBundleRates(payload),
  })
}

/** Every rate matching the filters: the endpoint caps a page at 100, so this walks pages until `total`. */
export function getAllDataBundleRatesQueryOptions(params: Omit<NonNullable<DataBundleRatesQuery['params']>, 'page' | 'limit' | 'format'>) {
  return queryOptions({
    queryKey: ['dataBundleRates', 'all', params],
    queryFn: async () => {
      const items: DataBundleRate[] = []
      for (let page = 1; ; page++) {
        const { data } = await getDataBundleRates({ params: { ...params, page, limit: 100 } })
        items.push(...data.items)
        if (data.items.length === 0 || items.length >= data.total)
          return items
      }
    },
  })
}

export function getDataBundleAllocationQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleAllocation(id),
    queryFn: () => getDataBundleAllocation({ id }),
    enabled: Boolean(id),
  })
}

export function getAllocatableSimsQueryOptions(payload: AllocatableSimsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.allocatableSims(payload),
    queryFn: () => getAllocatableSims(payload),
    enabled: Boolean(payload.params.carrierId),
  })
}

export function getDataBundleCarriersQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleCarriers,
    queryFn: getDataBundleCarriers,
  })
}

export function getDataBundleDashboardSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleDashboardSummary,
    queryFn: getDataBundleDashboardSummary,
  })
}

export function getDataBundleWalletBalanceQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleWalletBalance,
    queryFn: getDataBundleWalletBalance,
  })
}

export function getDataBundleSpendingLimitQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleSpendingLimit,
    queryFn: getDataBundleSpendingLimit,
  })
}

export function getDataBundleAutoTopupQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleAutoTopup,
    queryFn: getDataBundleAutoTopup,
  })
}

export function useDataBundleAllocation(id: string) {
  return useQuery(getDataBundleAllocationQueryOptions(id))
}

export function useAllocatableSims(payload: AllocatableSimsQuery) {
  return useQuery(getAllocatableSimsQueryOptions(payload))
}

export function useAllocateDataBundle() {
  return useMutation({
    mutationFn: allocateDataBundle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dataBundleAllocations'] })
      queryClient.invalidateQueries({ queryKey: ['dataBundleTransactions'] })
      queryClient.invalidateQueries({ queryKey: ['dataBundleHistory'] })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleWalletBalance })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleDashboardSummary })
      queryClient.invalidateQueries({ queryKey: ['dataBundleSpendTrend'] })
      queryClient.invalidateQueries({ queryKey: ['dataBundleSpendBreakdown'] })
      queryClient.invalidateQueries({ queryKey: ['dataBundleCarrierDistribution'] })
      queryClient.invalidateQueries({ queryKey: ['dataBundleSubscriptionUsage'] })
    },
  })
}

export function useCreateSystemCarrier() {
  return useMutation({
    mutationFn: createSystemCarrier,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleCarriers })
    },
  })
}

export function useUpdateSystemCarrier() {
  return useMutation({
    mutationFn: updateSystemCarrier,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleCarriers })
    },
  })
}

export function useCreateSystemBundle() {
  return useMutation({
    mutationFn: createSystemBundle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dataBundleRates'] })
      for (const key of ['bundleCatalog', 'bundleSummary', 'bundleAdoption'])
        queryClient.invalidateQueries({ queryKey: [key] })
    },
  })
}

export function useUpdateSystemBundle() {
  return useMutation({
    mutationFn: updateSystemBundle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dataBundleRates'] })
      for (const key of ['bundleCatalog', 'bundleSummary', 'bundleAdoption'])
        queryClient.invalidateQueries({ queryKey: [key] })
    },
  })
}

export function useDeleteSystemBundle() {
  return useMutation({
    mutationFn: deleteSystemBundle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dataBundleRates'] })
      for (const key of ['bundleCatalog', 'bundleSummary', 'bundleAdoption'])
        queryClient.invalidateQueries({ queryKey: [key] })
    },
  })
}

export {
  exportDataBundleAllocations,
  exportDataBundleRates,
  exportDataBundleTransactions,
  exportDataBundleWalletLedger,
  exportDataBundleHistory,
}

export function useTopUpDataBundleWallet() {
  return useMutation({
    mutationFn: topUpDataBundleWallet,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleWalletBalance })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleDashboardSummary })
      queryClient.invalidateQueries({ queryKey: ['dataBundleLedger'] })
      queryClient.invalidateQueries({ queryKey: ['dataBundleHistory'] })
    },
  })
}

export function useSaveDataBundleAutoTopup() {
  return useMutation({
    mutationFn: saveDataBundleAutoTopup,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleAutoTopup })
    },
  })
}

export function useDisableDataBundleAutoTopup() {
  return useMutation({
    mutationFn: disableDataBundleAutoTopup,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleAutoTopup })
    },
  })
}

export function useSaveDataBundleSpendingLimit() {
  return useMutation({
    mutationFn: saveDataBundleSpendingLimit,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleSpendingLimit })
    },
  })
}

export function useDisableDataBundleSpendingLimit() {
  return useMutation({
    mutationFn: disableDataBundleSpendingLimit,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.dataBundleSpendingLimit })
    },
  })
}

export function useProvisionSims() {
  return useMutation({ mutationFn: provisionSims })
}

export function useUpdateOnboardingFeatures() {
  return useMutation({ mutationFn: updateOnboardingFeatures })
}

export function useCompleteOnboarding() {
  return useMutation({ mutationFn: completeOnboarding })
}

// Support tickets

export function getSupportTicketsQueryOptions(payload?: SupportTicketsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.supportTickets(payload),
    queryFn: () => getSupportTickets(payload),
  })
}

export function getSupportTicketQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.supportTicket(id),
    queryFn: () => getSupportTicket({ id }),
    enabled: !!id,
  })
}

export function useCreateSupportTicket() {
  return useMutation({
    mutationFn: createSupportTicket,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.supportTickets() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.supportTicketsSummary })
    },
  })
}

export function useAttachSupportTicketFiles() {
  return useMutation({ mutationFn: attachSupportTicketFiles })
}

export { getSupportTicketAttachmentLink }

export function getSupportTicketCsatQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.supportTicketCsat(id),
    queryFn: () => getSupportTicketCsat({ id }),
    enabled: !!id,
  })
}

export function useSubmitSupportTicketCsat() {
  return useMutation({
    mutationFn: submitSupportTicketCsat,
    onSuccess: (res, variables) => queryClient.setQueryData(AUTH_QUERY_KEY.supportTicketCsat(variables.id), res),
  })
}

/** Permissions of the signed-in user; cached for the session since they change rarely. */
export function getCapabilitiesQueryOptions(userId: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.capabilities(userId),
    queryFn: getCapabilities,
    staleTime: 5 * 60 * 1000,
    enabled: !!userId,
  })
}

export function getSupportTicketsSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.supportTicketsSummary,
    queryFn: getSupportTicketsSummary,
  })
}

export function getSupportTicketOptionsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.supportTicketOptions,
    queryFn: getSupportTicketOptions,
    staleTime: 60 * 60 * 1000, // options rarely change
  })
}

export function getSupportTicketContextQueryOptions(payload: SupportTicketContextPayload) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.supportTicketContext(payload),
    queryFn: () => getSupportTicketContext(payload),
    enabled: Boolean(payload.contextType && payload.contextId),
  })
}

export function getSupportTicketsExportQueryOptions(payload?: SupportTicketsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.supportTicketsExport(payload),
    queryFn: () => getSupportTicketsExport(payload),
    gcTime: 0,
    staleTime: 0,
  })
}

export function getSystemSupportDashboardQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSupportDashboard,
    queryFn: getSystemSupportDashboard,
  })
}

export function getSystemSupportTicketSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSupportTicketSummary,
    queryFn: getSystemSupportTicketSummary,
  })
}

export function getSystemEscalatedSupportTicketsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemEscalatedSupportTickets,
    queryFn: getSystemEscalatedSupportTickets,
  })
}

export function getSystemSupportTicketsQueryOptions(payload?: SystemSupportTicketsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSupportTickets(payload),
    queryFn: () => getSystemSupportTickets(payload),
  })
}

export function getSystemSupportTicketsExportQueryOptions(payload?: SystemSupportTicketsQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemSupportTickets(payload), 'export'],
    queryFn: () => exportSystemSupportTickets(payload),
  })
}

export function getSystemDeviceSetupRequestsQueryOptions(payload?: SystemDeviceSetupRequestsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequests(payload),
    queryFn: () => getSystemDeviceSetupRequests(payload),
  })
}

export function getSystemDeviceSetupRequestQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequest(id),
    queryFn: () => getSystemDeviceSetupRequest({ id }),
  })
}

export function getSystemDeviceSetupRequestsExportQueryOptions(payload?: SystemDeviceSetupRequestsQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.systemDeviceSetupRequests(payload), 'export'],
    queryFn: () => exportSystemDeviceSetupRequests(payload),
  })
}

// TRU-FE-5 § 3 — Approval Queue cards.
export function getSystemDeviceSetupSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemDeviceSetupSummary,
    queryFn: getSystemDeviceSetupSummary,
  })
}

export function useSystemDeviceSetupSummary() {
  return useQuery(getSystemDeviceSetupSummaryQueryOptions())
}

export function useVerifySystemDeviceSetupPayment() {
  return useMutation({
    mutationFn: verifySystemDeviceSetupPayment,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequests() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequest(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupSummary })
    },
  })
}

export function useAssignSystemDeviceSetupRequest() {
  return useMutation({
    mutationFn: assignSystemDeviceSetupRequest,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequests() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequest(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupSummary })
    },
  })
}

// TRU-FE-5 § 4 — Approve.
export function useApproveSystemDeviceSetupRequest() {
  return useMutation({
    mutationFn: approveSystemDeviceSetupRequest,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequests() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequest(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupSummary })
    },
  })
}

export function useRejectSystemDeviceSetupRequest() {
  return useMutation({
    mutationFn: rejectSystemDeviceSetupRequest,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequests() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupRequest(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemDeviceSetupSummary })
    },
  })
}

export function getSystemSupportTicketQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSupportTicket(id),
    queryFn: () => getSystemSupportTicket({ id }),
  })
}

export function getSupportTicketMessagesQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSupportTicketMessages(id),
    queryFn: () => getSupportTicketMessages({ id }),
  })
}

export function useUpdateSupportTicketStatus() {
  return useMutation({
    mutationFn: updateSupportTicketStatus,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTickets() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTicketSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemEscalatedSupportTickets })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTicket(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportDashboard })
    },
  })
}

export function useEscalateSupportTicket() {
  return useMutation({
    mutationFn: escalateSupportTicket,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTickets() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTicketSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemEscalatedSupportTickets })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTicket(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportDashboard })
    },
  })
}

export function useCreateSupportTicketMessage() {
  return useMutation({
    mutationFn: createSupportTicketMessage,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTicketMessages(id) })
    },
  })
}

// Diagnostics and health

export function getAuthHealthQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.authHealth, queryFn: getAuthHealth })
}

// ─── Auth (additions) ─────────────────────────────────────────────────────────

export function getTenantStatusQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.tenantStatus, queryFn: getTenantStatus })
}

export function getActivityLogVerifyQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.activityLogVerify, queryFn: verifyActivityLog })
}

export function useResendVerification() {
  return useMutation({ mutationFn: resendVerification })
}

// ─── Mailbox ──────────────────────────────────────────────────────────────────

export function getMailboxCredentialsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.mailboxCredentials,
    queryFn: getMailboxCredentials,
  })
}

export function useSaveMailboxCredentials() {
  return useMutation({
    mutationFn: saveMailboxCredentials,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.mailboxCredentials })
    },
  })
}

export function useDeleteMailboxCredentials() {
  return useMutation({
    mutationFn: deleteMailboxCredentials,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.mailboxCredentials })
    },
  })
}

export function getMailboxThreadsQueryOptions(payload?: MailboxThreadsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.mailboxThreads(payload),
    queryFn: () => getMailboxThreads(payload),
  })
}

export function getMailboxThreadsSinceQueryOptions(payload: MailboxThreadsSinceQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.mailboxThreadsSince(payload),
    queryFn: () => getMailboxThreadsSince(payload),
  })
}

export function getMailboxThreadQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.mailboxThread(id),
    queryFn: () => getMailboxThread({ id }),
    enabled: Boolean(id),
  })
}

export function getMailboxAttachmentLinkQueryOptions(payload: MailboxAttachmentPayload) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.mailboxAttachment(payload),
    queryFn: () => getMailboxAttachmentLink(payload),
  })
}

export function useSendMailboxMessage() {
  return useMutation({
    mutationFn: sendMailboxMessage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mailboxThreads'] })
    },
  })
}

// ─── Platform Alerts ──────────────────────────────────────────────────────────

export function getPlatformAlertSettingsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.platformAlertSettings,
    queryFn: getPlatformAlertSettings,
  })
}

export function useUpdatePlatformAlertSetting() {
  return useMutation({
    mutationFn: updatePlatformAlertSetting,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.platformAlertSettings })
    },
  })
}

export function useSendTestAlert() {
  return useMutation({
    mutationFn: sendTestAlert,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.adminNotifications })
    },
  })
}

export function getAdminNotificationsQueryOptions(payload?: AdminNotificationsQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.adminNotifications, payload],
    queryFn: () => getAdminNotifications(payload),
  })
}

export function useMarkAdminNotificationRead() {
  return useMutation({
    mutationFn: markAdminNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.adminNotifications })
    },
  })
}

export function useMarkAllAdminNotificationsRead() {
  return useMutation({
    mutationFn: markAllAdminNotificationsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.adminNotifications })
    },
  })
}

// ─── Communication Pricing ────────────────────────────────────────────────────

export function getCommunicationRatesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.communicationRates,
    queryFn: getCommunicationRates,
  })
}

export function getCommunicationRateHistoryQueryOptions(channel: CommunicationChannel) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.communicationRateHistory(channel),
    queryFn: () => getCommunicationRateHistory({ channel }),
    enabled: Boolean(channel),
  })
}

export function useUpdateCommunicationRates() {
  return useMutation({
    mutationFn: updateCommunicationRates,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.communicationRates })
      queryClient.invalidateQueries({ queryKey: ['communicationRateHistory'] })
    },
  })
}

// ─── Organisation Upgrades ────────────────────────────────────────────────────

export function getOrganisationUpgradeQueueQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.organisationUpgradeQueue,
    queryFn: getOrganisationUpgradeQueue,
  })
}

export function useRequestOrganisationUpgrade() {
  return useMutation({
    mutationFn: requestOrganisationUpgrade,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organisationUpgradeQueue })
    },
  })
}

export function useApproveOrganisationUpgrade() {
  return useMutation({
    mutationFn: approveOrganisationUpgrade,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organisationUpgradeQueue })
    },
  })
}

export function useRejectOrganisationUpgrade() {
  return useMutation({
    mutationFn: rejectOrganisationUpgrade,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.organisationUpgradeQueue })
    },
  })
}

// ─── System Support (assign) ──────────────────────────────────────────────────

export function useAssignSystemSupportTicket() {
  return useMutation({
    mutationFn: assignSystemSupportTicket,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTickets() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTicket(id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportTicketSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSupportDashboard })
    },
  })
}

// ─── System KYC ───────────────────────────────────────────────────────────────

export function getSystemKycReviewQueueQueryOptions(payload?: SystemKycReviewQueueQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemKycReviewQueue(payload),
    queryFn: () => getSystemKycReviewQueue(payload),
  })
}

export function useApproveSystemKycDocument() {
  return useMutation({
    mutationFn: approveSystemKycDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['systemKycReviewQueue'] })
    },
  })
}

export function useRejectSystemKycDocument() {
  return useMutation({
    mutationFn: rejectSystemKycDocument,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['systemKycReviewQueue'] })
    },
  })
}

// ─── Data Bundles (ledger) ────────────────────────────────────────────────────

export function getDataBundleHistoryQueryOptions(payload?: DataBundleHistoryQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleHistory(payload),
    queryFn: () => getDataBundleHistory(payload),
  })
}

export function getDataBundleWalletLedgerQueryOptions(payload?: DataBundleLedgerQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.dataBundleLedger(payload),
    queryFn: () => getDataBundleWalletLedger(payload),
  })
}

// ─── Platform Wallets ─────────────────────────────────────────────────────────

export function getPlatformWalletsQueryOptions(payload?: PlatformWalletsQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.platformWallets(payload),
    queryFn: () => getPlatformWallets(payload),
  })
}

export function getSystemWalletsQueryOptions(payload?: PlatformWalletsQuery) {
  return queryOptions({
    queryKey: ['systemWallets', payload],
    queryFn: () => getSystemWallets(payload),
  })
}

export function getPlatformWalletLedgerQueryOptions(payload?: PlatformWalletLedgerQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.platformWalletLedger(payload),
    queryFn: () => getPlatformWalletLedger(payload),
  })
}

export function usePlatformTopUpWallet() {
  return useMutation({
    mutationFn: platformTopUpWallet,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platformWallets'] })
      queryClient.invalidateQueries({ queryKey: ['platformWalletLedger'] })
    },
  })
}

export function useUpdatePlatformWalletCreditSettings() {
  return useMutation({
    mutationFn: updatePlatformWalletCreditSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platformWallets'] })
    },
  })
}

// ─── Onboarding Applications (public) ────────────────────────────────────────

export {
  getOnboardingToken,
  setOnboardingToken,
  setOnboardingTokenStorage,
  ONBOARDING_TOKEN_STORAGE_KEY,
} from '../lib/onboarding-instance'
export type { OnboardingTokenStorage } from '../lib/onboarding-instance'

export function useCreateOnboardingApplication() {
  return useMutation({
    mutationFn: createOnboardingApplication,
    onSuccess: (res: CreateOnboardingApplicationResponse) => {
      // Returned once and never again — keep it before anything else can fail.
      persistOnboardingToken(res.data.applicationToken)
      queryClient.setQueryData(AUTH_QUERY_KEY.onboardingApplication(res.data.id), res)
    },
  })
}

export function getOnboardingApplicationQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingApplication(id),
    queryFn: () => getOnboardingApplication({ id }),
    enabled: Boolean(id),
    // A 404 is a bad/expired token, not a blip — retrying only delays the reset.
    retry: false,
  })
}

export function getOnboardingApplicationStatusQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingApplicationStatus(id),
    queryFn: () => getOnboardingApplicationStatus({ id }),
    enabled: Boolean(id),
  })
}

export function getOnboardingM2mPlansQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingM2mPlans,
    queryFn: getOnboardingM2mPlans,
    staleTime: Infinity,
  })
}

export function getOnboardingEmailAvailabilityQueryOptions(email: string, applicationId?: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingEmailAvailability(email, applicationId),
    queryFn: () => getOnboardingEmailAvailability({ email, applicationId }),
    staleTime: 10_000,
    retry: false,
  })
}

export function getOnboardingIndemnityAgreementQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingIndemnityAgreement,
    queryFn: getOnboardingIndemnityAgreement,
  })
}

export function getOnboardingVehicleImportColumnsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingVehicleImportColumns,
    queryFn: getOnboardingVehicleImportColumns,
    staleTime: Infinity,
  })
}

export { getOnboardingVehicleImportTemplate }

// Every applicant mutation answers with the whole application — write it straight into the cache.
function writeOnboardingApplication(id: string, res: OnboardingApplicationResponse) {
  queryClient.setQueryData(AUTH_QUERY_KEY.onboardingApplication(id), res)
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingApplicationStatus(id) })
}

function applicationMutation<TVars extends { id: string }, TRes extends OnboardingApplicationResponse>(
  mutationFn: (vars: TVars) => Promise<TRes>,
) {
  return () => useMutation({
    mutationFn,
    onSuccess: (res, variables) => writeOnboardingApplication(variables.id, res),
  })
}

export const useUpdateOnboardingApplication = applicationMutation(updateOnboardingApplication)
// A refused ID card is kept on the application as rejected, so a failure reloads it too.
export function useUploadOnboardingApplicationDocument() {
  return useMutation({
    mutationFn: uploadOnboardingApplicationDocument,
    onSuccess: (res, variables) => writeOnboardingApplication(variables.id, res),
    onError: (_error, variables) => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingApplication(variables.id) }),
  })
}
export const useDeleteOnboardingApplicationDocument = applicationMutation(deleteOnboardingApplicationDocument)

export function getOnboardingLivenessQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingLiveness(id),
    queryFn: () => getOnboardingLiveness(id),
  })
}
export function useStartOnboardingLiveness() {
  return useMutation({ mutationFn: startOnboardingLiveness })
}
export const useVerifyOnboardingApplicationEmail = applicationMutation(verifyOnboardingApplicationEmail)
export const useVerifyOnboardingApplicationPhone = applicationMutation(verifyOnboardingApplicationPhone)
// A licence the checks refused stays on the vehicle, so a failure reloads the application too.
export function useAddOnboardingVehicle() {
  return useMutation({
    mutationFn: addOnboardingVehicle,
    onSuccess: (res, variables) => writeOnboardingApplication(variables.id, res),
    onError: (_error, variables) => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingApplication(variables.id) }),
  })
}
export function useUpdateOnboardingVehicle() {
  return useMutation({
    mutationFn: updateOnboardingVehicle,
    onSuccess: (res, variables) => writeOnboardingApplication(variables.id, res),
    onError: (_error, variables) => queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingApplication(variables.id) }),
  })
}
export const useDeleteOnboardingVehicle = applicationMutation(deleteOnboardingVehicle)
export const useDeleteOnboardingDeviceRequest = applicationMutation(deleteOnboardingDeviceRequest)
export const useSetOnboardingFulfilment = applicationMutation(setOnboardingFulfilment)

/** Same as adding: a stock shortfall answers without saving, so only a saved change is written. */
export function useUpdateOnboardingDeviceRequest() {
  return useMutation({
    mutationFn: updateOnboardingDeviceRequest,
    onSuccess: (res, variables) => {
      if (!res.data.requestSaved)
        return
      writeOnboardingApplication(variables.id, { ...res, data: res.data })
    },
  })
}

export function getPickupLocationsQueryOptions() {
  return queryOptions({ queryKey: AUTH_QUERY_KEY.pickupLocations, queryFn: getPickupLocations, staleTime: 60 * 60 * 1000 })
}

/** Called directly: the landing contact dialog sits outside any query provider. */
export { sendContactEnquiry }

/** A stock shortfall answers 201 without saving — only a saved request carries the application. */
export function useAddOnboardingDeviceRequest() {
  return useMutation({
    mutationFn: addOnboardingDeviceRequest,
    onSuccess: (res, variables) => {
      if (!res.data.requestSaved)
        return
      writeOnboardingApplication(variables.id, { ...res, data: res.data })
    },
  })
}

// These two nest the application in their response rather than returning it flat.
export function useSignOnboardingIndemnity() {
  return useMutation({
    mutationFn: signOnboardingIndemnity,
    onSuccess: (res, variables) => writeOnboardingApplication(variables.id, { ...res, data: res.data.application }),
  })
}

export function useImportOnboardingVehicles() {
  return useMutation({
    mutationFn: importOnboardingVehicles,
    onSuccess: (res, variables) => writeOnboardingApplication(variables.id, { ...res, data: res.data.application }),
  })
}

export function useSendOnboardingApplicationEmailVerification() {
  return useMutation({ mutationFn: sendOnboardingApplicationEmailVerification })
}

export function useSendOnboardingApplicationPhoneVerification() {
  return useMutation({ mutationFn: sendOnboardingApplicationPhoneVerification })
}

export function getOnboardingOrderQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.onboardingOrder(id),
    queryFn: () => getOnboardingOrder({ id }),
    enabled: Boolean(id),
    retry: false,
  })
}

function invalidateOnboardingOrder(id: string) {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingOrder(id) })
}

export function useSetOnboardingBillingEmail() {
  return useMutation({
    mutationFn: setOnboardingBillingEmail,
    onSuccess: (_res, variables) => invalidateOnboardingOrder(variables.id),
  })
}

export function useSendOnboardingBillingEmailVerification() {
  return useMutation({ mutationFn: sendOnboardingBillingEmailVerification })
}

export function useVerifyOnboardingBillingEmail() {
  return useMutation({
    mutationFn: verifyOnboardingBillingEmail,
    onSuccess: (res, variables) => {
      writeOnboardingApplication(variables.id, res)
      invalidateOnboardingOrder(variables.id)
    },
  })
}

export function useStartOnboardingPayment() {
  return useMutation({
    mutationFn: startOnboardingPayment,
    onSuccess: (_res, variables) => invalidateOnboardingOrder(variables.id),
  })
}

export function useScheduleOnboardingInstallation() {
  return useMutation({
    mutationFn: scheduleOnboardingInstallation,
    // The stage moves past installation_scheduling.
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingApplication(variables.id) })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingApplicationStatus(variables.id) })
    },
  })
}

export function useVerifyOnboardingTelecomMasterNumber() {
  return useMutation({ mutationFn: verifyOnboardingTelecomMasterNumber })
}

export function useResumeOnboardingApplication() {
  return useMutation({ mutationFn: resumeOnboardingApplication })
}

export function useSubmitOnboardingApplication() {
  return useMutation({
    mutationFn: submitOnboardingApplication,
    onSuccess: (res, variables) => {
      if ('incomplete' in res)
        return
      writeOnboardingApplication(variables.id, res)
    },
  })
}

// ─── System Onboarding Applications (bearer) ─────────────────────────────────

export function getSystemOnboardingApplicationsQueryOptions(
  payload?: SystemOnboardingApplicationsQuery,
) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemOnboardingApplications(payload),
    queryFn: () => getSystemOnboardingApplications(payload),
  })
}

export function getSystemOnboardingApplicationQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemOnboardingApplication(id),
    queryFn: () => getSystemOnboardingApplication({ id }),
    enabled: Boolean(id),
    // Document download links expire after five minutes — never serve them from cache.
    staleTime: 0,
    gcTime: 0,
  })
}

export function getSystemOnboardingApplicationDocumentLinkQueryOptions(
  applicationId: string,
  documentId: string,
) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemOnboardingApplicationDocumentLink(applicationId, documentId),
    queryFn: () =>
      getSystemOnboardingApplicationDocumentLink({ id: applicationId, documentId }),
    enabled: Boolean(applicationId && documentId),
    // The URL expires after five minutes; fetch a fresh one every time the viewer opens.
    staleTime: 0,
    gcTime: 0,
  })
}

export function getSystemOnboardingApplicationTimelineQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemOnboardingApplicationTimeline(id),
    queryFn: () => getSystemOnboardingApplicationTimeline({ id }),
    enabled: Boolean(id),
  })
}

function invalidateSystemOnboardingApplication(id: string) {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemOnboardingApplication(id) })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemOnboardingApplicationTimeline(id) })
  queryClient.invalidateQueries({ queryKey: ['systemOnboardingApplications'] })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemOnboardingApplicationsSummary })
}

export function useApproveSystemOnboardingApplicationDocument() {
  return useMutation({
    mutationFn: approveSystemOnboardingApplicationDocument,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useRejectSystemOnboardingApplicationDocument() {
  return useMutation({
    mutationFn: rejectSystemOnboardingApplicationDocument,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useApproveSystemOnboardingApplication() {
  return useMutation({
    mutationFn: approveSystemOnboardingApplication,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useRejectSystemOnboardingApplication() {
  return useMutation({
    mutationFn: rejectSystemOnboardingApplication,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useRequestChangesSystemOnboardingApplication() {
  return useMutation({
    mutationFn: requestChangesSystemOnboardingApplication,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useResendSystemOnboardingApplicationSetupLink() {
  return useMutation({
    mutationFn: resendSystemOnboardingApplicationSetupLink,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useResendSystemOnboardingApplicationChangesLink() {
  return useMutation({
    mutationFn: resendSystemOnboardingApplicationChangesLink,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useResendSystemOnboardingApplicationPaymentLink() {
  return useMutation({
    mutationFn: resendSystemOnboardingApplicationPaymentLink,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useMarkSystemOnboardingApplicationProvisioned() {
  return useMutation({
    mutationFn: markSystemOnboardingApplicationProvisioned,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useReviewSystemOnboardingPayment() {
  return useMutation({
    mutationFn: reviewSystemOnboardingPayment,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

export function useRefundSystemOnboardingPayment() {
  return useMutation({
    mutationFn: refundSystemOnboardingPayment,
    onSuccess: (_res, variables) => invalidateSystemOnboardingApplication(variables.id),
  })
}

// ─── Platform Integrations ───────────────────────────────────────────────────

export function getPlatformIntegrationsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.platformIntegrations,
    queryFn: getPlatformIntegrations,
  })
}

export function useUpdatePlatformIntegration() {
  return useMutation({
    mutationFn: updatePlatformIntegration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.platformIntegrations })
    },
  })
}

// ─── Communications Wallet ───────────────────────────────────────────────────

export function getMessageCostEstimateQueryOptions(channel: 'sms' | 'whatsapp', quantity: number) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.messageCostEstimate(channel, quantity),
    queryFn: () => getMessageCostEstimate({ channel, quantity }),
    enabled: quantity > 0,
    staleTime: 15_000,
  })
}

export function getCommunicationsWalletRatesQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.communicationsWalletRates,
    queryFn: getCommunicationsWalletRates,
  })
}

export function getCommunicationsWalletSpendTrendQueryOptions(
  payload?: CommunicationsWalletRangeQuery,
) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.communicationsWalletSpendTrend(payload),
    queryFn: () => getCommunicationsWalletSpendTrend(payload),
  })
}

export function getCommunicationsWalletSpendBreakdownQueryOptions(
  payload?: CommunicationsWalletRangeQuery,
) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.communicationsWalletSpendBreakdown(payload),
    queryFn: () => getCommunicationsWalletSpendBreakdown(payload),
  })
}

// ─── System Billing — bundle adoption + bundle catalog list ──────────────────

export function getBundleAdoptionQueryOptions(payload?: BundleAdoptionQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.bundleAdoption(payload),
    queryFn: () => getBundleAdoption(payload),
  })
}

export function getBundleAdoptionExportQueryOptions(payload?: BundleAdoptionQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.bundleAdoption(payload), 'export'],
    queryFn: () => exportBundleAdoption(payload),
  })
}

export function getBundleSummaryQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.bundleSummary,
    queryFn: getBundleSummary,
  })
}

export function getBundleCatalogExportQueryOptions(payload?: BundleCatalogQuery) {
  return queryOptions({
    queryKey: [...AUTH_QUERY_KEY.bundleCatalog(payload), 'export'],
    queryFn: () => exportBundleCatalog(payload),
  })
}

export function getSystemSimImportTemplateQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemSimImportTemplate,
    queryFn: getSystemSimImportTemplate,
  })
}

export function getBundleCatalogQueryOptions(payload?: BundleCatalogQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.bundleCatalog(payload),
    queryFn: () => getBundleCatalog(payload),
  })
}

export function useExportBundleAdoption() {
  return useMutation({ mutationFn: exportBundleAdoption })
}

// ─── Mailbox message flags ───────────────────────────────────────────────────

export function useUpdateMailboxMessageFlags() {
  return useMutation({
    mutationFn: updateMailboxMessageFlags,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mailboxThreads'] })
      queryClient.invalidateQueries({ queryKey: ['mailboxThread'] })
    },
  })
}

// ─── Support Tickets (tenant) — reply / close / reopen ───────────────────────

function invalidateSupportTicket(id: string) {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.supportTicket(id) })
  queryClient.invalidateQueries({ queryKey: ['supportTickets'] })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.supportTicketsSummary })
}

export function useReplySupportTicket() {
  return useMutation({
    mutationFn: replySupportTicket,
    onSuccess: (_res, variables) => invalidateSupportTicket(variables.id),
  })
}

export function useCloseSupportTicket() {
  return useMutation({
    mutationFn: closeSupportTicket,
    onSuccess: (_res, variables) => invalidateSupportTicket(variables.id),
  })
}

export function useReopenSupportTicket() {
  return useMutation({
    mutationFn: reopenSupportTicket,
    onSuccess: (_res, variables) => invalidateSupportTicket(variables.id),
  })
}

// ─── System Subscription Plans — entitlements ────────────────────────────────

export function useUpdateSubscriptionPlanEntitlements() {
  return useMutation({
    mutationFn: updateSubscriptionPlanEntitlements,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemSubscriptionPlans })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.subscriptionPlans })
    },
  })
}

// ─── System — cross-tenant audit log ─────────────────────────────────────────

export function getSystemAuditLogQueryOptions(payload?: SystemAuditLogQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemAuditLog(payload),
    queryFn: () => getSystemAuditLog(payload),
  })
}

export function getSystemActionHistoryQueryOptions(payload: SystemActionHistoryQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemActionHistory(payload),
    queryFn: () => getSystemActionHistory(payload),
  })
}

export function getSystemAuditLogFiltersQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemAuditLogFilters,
    queryFn: getSystemAuditLogFilters,
  })
}

export function getSystemAuditLogVerifyQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemAuditLogVerify,
    queryFn: verifySystemAuditLog,
    // Reads whole hash chains — run on load and on the re-verify button only.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
}

export { exportSystemAuditLog }

// ─── System — tenant terminate / detail resource tabs / documents / audit ────

export function useTerminateSystemTenant() {
  return useMutation({
    mutationFn: terminateSystemTenant,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenants() })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenantsSummary })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenant(vars.id) })
    },
  })
}

export function getSystemTenantResourcesQueryOptions(payload: SystemTenantResourcesPayload) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenantResources(payload),
    queryFn: () => getSystemTenantResources(payload),
    enabled: Boolean(payload.id),
  })
}

export function getSystemTenantDocumentsQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenantDocuments(id),
    queryFn: () => getSystemTenantDocuments({ id }),
    enabled: Boolean(id),
  })
}

/** A fresh link to one tenant document, for anyone who can see the tenant (back-office staff included). */
export function getSystemTenantDocumentLinkQueryOptions(id: string, documentId: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenantDocumentLink(id, documentId),
    queryFn: () => getSystemTenantDocumentLink({ id, documentId }),
    enabled: Boolean(id && documentId),
    staleTime: 0,
    gcTime: 0,
  })
}

export function getSystemTenantAuditLogQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenantAuditLog(id),
    queryFn: () => getSystemTenantAuditLog({ id }),
    enabled: Boolean(id),
  })
}

export function getSystemOnboardingApplicationsSummaryQueryOptions(payload?: SystemOnboardingApplicationsSummaryQuery) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemOnboardingApplicationsSummaryFiltered(payload),
    queryFn: () => getSystemOnboardingApplicationsSummary(payload),
  })
}

// ─── System — Telecom Master ─────────────────────────────────────────────────

export function getSystemTelecomMasterRequestsQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTelecomMasterRequests,
    queryFn: getSystemTelecomMasterRequests,
  })
}

export function getSystemTelecomMasterRequestQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTelecomMasterRequest(id),
    queryFn: () => getSystemTelecomMasterRequest({ id }),
    enabled: Boolean(id),
  })
}

export function useRetrySystemTelecomMasterRequest() {
  return useMutation({
    mutationFn: retrySystemTelecomMasterRequest,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTelecomMasterRequests })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTelecomMasterRequest(res.data.request.id) })
    },
  })
}

export function useResolveSystemTelecomMasterRequest() {
  return useMutation({
    mutationFn: resolveSystemTelecomMasterRequest,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTelecomMasterRequests })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTelecomMasterRequest(res.data.request.id) })
    },
  })
}

// ─── Tenant — Telecom Master ─────────────────────────────────────────────────

export function getTenantTelecomMasterQueryOptions() {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.tenantTelecomMaster,
    queryFn: getTenantTelecomMaster,
  })
}

export function useSubmitTenantTelecomMaster() {
  return useMutation({
    mutationFn: submitTenantTelecomMaster,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.tenantTelecomMaster })
    },
  })
}


// ─── System — tenant limits and data export ───────────────────────────

export { downloadSystemTenantExport }

function refreshTenantAfterChange(id: string) {
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenants() })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenant(id) })
  queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenantBilling(id) })
}

export function useUpdateSystemTenantQuotas() {
  return useMutation({
    mutationFn: updateSystemTenantQuotas,
    onSuccess: (_res, { id }) => refreshTenantAfterChange(id),
  })
}

export function getSystemTenantExportsQueryOptions(id: string) {
  return queryOptions({
    queryKey: AUTH_QUERY_KEY.systemTenantExports(id),
    queryFn: () => getSystemTenantExports({ id }),
  })
}

export function useRequestSystemTenantExport() {
  return useMutation({
    mutationFn: requestSystemTenantExport,
    onSuccess: (_res, { id }) => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.systemTenantExports(id) })
    },
  })
}

/** Writes the order cache directly, so the payment step sees a confirmation at once. */
export function useVerifyOnboardingPayment() {
  return useMutation({
    mutationFn: verifyOnboardingPayment,
    onSuccess: (res, { id }) => queryClient.setQueryData(AUTH_QUERY_KEY.onboardingOrder(id), res),
  })
}

const INSTALLATION_STATUS_KEY = ['installationStatus']

export function getInstallationStatusQueryOptions() {
  return queryOptions({
    queryKey: INSTALLATION_STATUS_KEY,
    queryFn: getInstallationStatus,
  })
}

export function useConfirmInstallation() {
  return useMutation({
    mutationFn: confirmInstallation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INSTALLATION_STATUS_KEY })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingStatus })
    },
  })
}

export function useCancelInstallation() {
  return useMutation({
    mutationFn: cancelInstallation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INSTALLATION_STATUS_KEY })
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY.onboardingStatus })
    },
  })
}

export function useSubmitInstallationFeedback() {
  return useMutation({
    mutationFn: submitInstallationFeedback,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INSTALLATION_STATUS_KEY }),
  })
}

export { acceptTenantPriceChange, getTenantAutoRenew, getTenantPriceChanges, setTenantAutoRenew } from './requests'
export type { TenantAutoRenew, TenantPriceChange } from './types'
export { getLicencePurchase, payLicencePurchase } from './requests'
export type { LicencePurchaseQuote, LicencePurchaseResult } from './types'
export type { OnboardingLivenessLaunch, OnboardingLivenessProvider, OnboardingLivenessSession, OnboardingLivenessStatus } from './types'
