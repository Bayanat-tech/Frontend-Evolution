import { Fragment, type ReactNode } from "react";
import { PlatformAdminPage } from "../pages/security/PlatformAdminPage";
import type { MenuNode } from "../types/auth";
import { AccountWiseBudgetPage } from "../pages/finance/AccountWiseBudgetPage";
import { AccountTreePage } from "../pages/finance/AccountTreePage";
import { AllocatedInvoicePage } from "../pages/finance/AllocatedInvoicePage";
import { AssetDepreciationPage } from "../pages/finance/AssetDepreciationPage";
import { AssetRegisterPage } from "../pages/finance/AssetRegisterPage";
import { AssetSaleRegisterPage } from "../pages/finance/AssetSaleRegisterPage";
import { AssetTransferPage } from "../pages/finance/AssetTransferPage";
import { BankCodeSettingsPage } from "../pages/finance/BankCodeSettingsPage";
import { BankMasterPage } from "../pages/finance/BankMasterPage";
import { BankReconciliationPage } from "../pages/finance/BankReconciliationPage";
import { BudgetVersionPage } from "../pages/finance/BudgetVersionPage";
import { ChequeDepositSlipPage } from "../pages/finance/ChequeDepositSlipPage";
import { CommercialDocumentPage } from "../pages/finance/CommercialDocumentPage";
import { FinanceDashboardPanel } from "../pages/finance/FinanceDashboardPanel";
import { DocumentSetupPage } from "../pages/finance/DocumentSetupPage";
import { CompanyFinanceSetupPage } from "../pages/finance/CompanyFinanceSetupPage";
import { ExpenseTypePage } from "../pages/finance/ExpenseTypePage";
import { FinanceUtilityMasterPage, financeUtilityConfigs } from "../pages/finance/FinanceUtilityMasterPage";
import { PaymentDocumentPage } from "../pages/finance/PaymentDocumentPage";
import { PrepaidRegisterPage } from "../pages/finance/PrepaidRegisterPage";
import { WmsInboundPage } from "../pages/wms/inbound/WmsInboundPage";
import { WmsOutboundPage } from "../pages/wms/outbound/WmsOutboundPage";
import WmsDashboard from "../pages/wms/dashboard/WmsDashboard";
import { WmsSimpleMasterPage } from "../pages/wms/WmsSimpleMasterPage";
import { wmsSimpleMasterConfigs } from "../pages/wms/wmsMasterConfigs";
import { FreightMasterPage } from "../pages/freight/FreightMasterPage";
import { freightMasterConfigs } from "../pages/freight/freightMasterConfigs";
import { FreightEnquiryMainPage } from "../pages/freight/FreightEnquiryMainPage";
import { FreightQuotationPage } from "../pages/freight/FreightQuotationPage";
import { FreightWorkspacePage } from "../pages/freight/FreightWorkspacePage";
import { FreightAirlineTariffPage } from "../pages/freight/FreightAirlineTariffPage";
import { FreightJobPage } from "../pages/freight/FreightJobPage";
import { FreightPacklistPage } from "../pages/freight/FreightPacklistPage";
import { FreightJobActivitiesPage } from "../pages/freight/FreightJobActivitiesPage";
import { FreightJobWorkspacePage } from "../pages/freight/FreightJobWorkspacePage";
import { FreightReportPage, type FreightReportKey } from "../pages/freight/FreightReportPage";
import { SecurityAssignmentPage, securityAssignmentConfigs } from "../pages/security/SecurityAssignmentPage";
import { SecurityMasterPage, securityMasterConfigs } from "../pages/security/SecurityMasterPage";
import { SecurityOperationAccessPage } from "../pages/security/SecurityOperationAccessPage";
import { KpiActivityPage } from "../pages/pams/KpiActivityPage";
import MyTaskPage from "../pages/pams/MyTaskpage";
import AppraisalViewTabsPage from "../pages/pams/AppraisalViewtabspage";
import { KpiItemPage } from "../pages/pams/KpiItemPage";
import AppraisalDivisionSummaryReport from "../pages/pams/AppraisalDivisionSummaryReport";
import { CreditDebiteNotePage } from "../pages/finance/CreditDebiteNotePage";
import { JVDocumentEditor } from "../pages/finance/JVDocumentPage";
import EmployeeWorkspacePage from "../pages/hr/Employee/EmployeeWorkspacePage";
import { PamsAppraisalViewPage, PamsDashboardPage, PamsDepartmentAssignmentPage, PamsMasterPage, PamsReportPage, PamsTaskPage, pamsMasterConfigs, PeriodProcessButton } from "../pages/pams/PamsPages";
import { HrMasterPage } from "../pages/hr/HrMasterPage";
import { hrMasterConfigs } from "../pages/hr/hrMasterConfigs";
import { MasterWithReportPage } from "../pages/hr/Reports/HrMasterWithReportPage";
import { HrLeaveCancelPage, HrPayrollAccountSetupPage, HrPayrollProcessPage, HrPayUnitsPage } from "../pages/hr/HrProcessPages";
import { ApplicationProgressPage } from "../pages/applicationProgress/ApplicationProgressPage";
import {
  OxAssetInventoryPage,
  OxInspectionReportPage,
  OxMaintDashboard,
  OxSimpleMasterPage,
  oxMaintMasterConfigs,
} from "../pages/oxmaint/OxMaintPages";
import { SalaryAdvancePage } from "../pages/hr/SalaryAdvancePage";
import { HrEmployeePayUnits } from "../pages/hr/HrEmployeePayUnits";
import { TrainingFeedbackPage } from "../pages/hr/Trainingfeedbackpage";
import LedgerBasics from "../pages/accounts_report/detailed_reports/LedgerBasics";
import { WmsBillingActPage } from "../pages/wms/Masters/WmsBillingActivityPage";
import AppraisalWeightageMaster from "../pages/pams/Appraisalweightagemaster";
import PeriodWisePage from "../pages/accounts_report/Ageing_reports/PeriodWiseReport";
import { TMSDashboardPage } from "../pages/tms/TMSDashboardPage";
import { DriverMasterPage } from "../pages/tms/DriverMasterPage";
import { VehicleMasterPage } from "../pages/tms/VehicleMasterPage";
import { VehicleTypesPage } from "../pages/tms/VehicleTypesPage";
import { PointMasterPage } from "../pages/tms/PointMasterPage";
import { tmsMasterConfigs } from "../pages/tms/tmsMasterConfigs";
import { TransportRequestPage } from "../pages/tms/TransportRequestPage";
import { TripTicketPage } from "../pages/tms/TripTicketPage";
import { FuelFillingPage } from "../pages/tms/FuelFillingPage";
import { VehicleMaintenancePage } from "../pages/tms/VehicleMaintenancePage";
import { AccidentsFinesPage } from "../pages/tms/AccidentsFinesPage";
import { TMSReportsPage } from "../pages/tms/TMSReportsPage";
import AC_StatementPage from "../pages/accounts_report/detailed_reports/AC_StatementReportPage";
import OutstandingStatementPage from "../pages/accounts_report/detailed_reports/OutstandingStatementPage";
import BalanceSheetReportFilter from "../pages/accounts_report/detailed_reports/BalanceSheetReportFilter";
import AssignUserDiv from "../pages/finance/AssignUserDiv";
import TrialBalancePage from "../pages/accounts_report/detailed_reports/TrailBalaneReports";
import StockTransferPage from "../pages/wms/stock transfer/StockTransferPage";
import { StockTransferViewPage } from "../pages/wms/stock transfer/GetStockTransferPage";
import ProfitLossPage from "../pages/accounts_report/ProfitLossPage";
import VisaExpiryListingPage from "../pages/hr/Reports/Visaexpirylistingpage";
import Dnsummaryreportpage from "../pages/wms/Reports/Dnsummaryreportpage";
import StockSummaryReportPage from "../pages/wms/Reports/StockSummaryReportPage";
import StockAgeingQuantityReport from "../pages/wms/Reports/StockAgeingQuantityReport";
import StockAgeingVolumeReport from "../pages/wms/Reports/StockAgeingVolumeReport";
import { RJVDocumentEditor } from "../pages/finance/RJVDocuments";
import { AlmsSimpleMasterConfigs } from "../pages/almswf/almsMasterConfig";
import { AlmsSimpleMasterPage } from "../pages/almswf/AlmsMasterPage";
import TransactionReportPage from "../pages/wms/Stock_Reports/Transaction_report";
import TaxReportFilter from "../pages/accounts_report/tax_report/TaxReport";
import JobListingReport from "../pages/wms/stock transfer/JobListingReport";
import PLSetupPage from "../pages/finance/PLSetupPage";
import StockDetailReport from "../pages/wms_report/StockDetailReport";
import StockAdjustmentPage from "../pages/wms/stock adjustment/StockAdjustmentPage";
import { VendorWorkspacePage } from "../pages/vendor/VendorWorkspacePage";
import { isVendorRouteText } from "../pages/vendor/vendorRoutes";
import { StockAdjViewPage } from "../pages/wms/stock adjustment/StockAdjustmentViewPage";
import StockAdjPage from "../pages/wms/stock adjustment/StockAdjustmentPage";
import { StorageComputationPage } from "../pages/wms/storage computation/StorageComputation";
import LeaveEncashmentPage from "../pages/hr/LeaveEncashmentPage";
import EmployeeSalaryIncrement from "../pages/hr/EmployeeSalaryIncrement";
import { EmployeeProfilePage } from "../pages/hr/EmployeeProfilePage";
import { ContinuousAutoMemoPage } from "../pages/hr/HrContinuousAutoMemo";
import { ApplicantInfoPage } from "../pages/hr/Applicantinfopage";
import { InterviewEvalPage } from "../pages/hr/Interviewevalpage";
import { HrJoiningPage } from "../pages/hr/HrJoiningPage";
import { HrEmpEducationPage } from "../pages/hr/HrEmpEducationPage";
import GradeSalaryIncrement from "../pages/hr/GradeSalaryIncrement.";
import EmployeeMasterPage from "../pages/hr/Employee Master/EmployeeMasterPage";
import SalaryAdditionDeductionMainPage from "../pages/hr/addition_deduction/SalaryAdditionDeductionMainPage";
import AbsentMemoMainPage from "../pages/hr/absent_memo/AbsentMemoMainPage";
import { BudgetRequestEditor } from "../pages/finance/budget/BudgetRequestEditor";
import { HrManpowerPage } from "../pages/hr/HrManpower";
import { BudgetRequestPage } from "../pages/finance/budget/BudgetRequestPage";
import { ProductWmsPage } from "../pages/wms/Masters/Product_Master/WmsProductPage";
import {
  EmployeePayslipPage,
  EmployeePayslipViewPage,
  LeaveRegisterPage,
  LeaveResumptionWorkspacePage,
  LeaveCancelRequestPage,
  LeaveClosedRequestPage,
  LeaveInProgressPage,
  LeaveRejectedRequestPage,
  LeaveWorkspacePage,
  leaveFlowConfigList,
  type LeaveFlowKey,
} from "../pages/hr/leave";
import { SmsDashboardPage } from "../pages/sms/SmsDashboardPage";
import { SmsMasterPage, smsMasterConfigs } from "../pages/sms/SmsMasterPage";
import { SmsSalesRequestPage } from "../pages/sms/SmsSalesRequestPage";
import InspectionReportMainPage from "../pages/oxmaint/inspection-report-tailwind/InspectionReportMainPage";
import { GradeMasterPage } from "../pages/hr/Grademasterpage";
import InvoicePage from "../pages/wms/invoice/InvoicePage";
import FreightInvoicePage from "../pages/freight/FreightInvoicePage";
import InspectionFormPage from "../pages/oxmaint/inspection-form-tailwind/inspection_form/InspectionFormMainPage";
import GrnSummaryReportPage from "../pages/wms/Reports/Grnsummaryreport";
import AssetInventoryMainPage from "../pages/oxmaint/asset-inventory-tailwind/AssetInventoryMainPage";
import { KpiEmployeeInformationPage } from "../pages/pams/KpiEmployeeInformation";
import StockCountPage from "../pages/wms/stock count/StockCountPage";
import { ExpenseMasterPage } from "../pages/purchase_sales/Expensemasterpage";
import MseProdGroup from "../pages/purchase_sales/MseProdGroup";
import ProductPurchaseSales from "../pages/purchase_sales/PS_Productmaster";
// import { ProductTypePage } from "../pages/purchase_sales/PS_ProductTypePage";
import { ProductCategoryPage } from "../pages/purchase_sales/PS_ProductCategory";
import { ZoneMasterPage } from "../pages/purchase_sales/PS_ZoneMasterPage";
import PamsDashboard from "../pages/pams/PamsDashboard";
import Mytaskalmspage from "../pages/almswf/Mytaskalmspage";
import Credit_Request_page from "../pages/almswf/CreaditRequestPage";
import Capex_Request_page from "../pages/almswf/CapexRequestPage";
import Purchase_Request_page from "../pages/almswf/PurchaseRequestPage";
import PS_PendingPurchaseOrderReport from "../pages/purchase_sales/Reports/PS_PendingPurchaseOrderReport";
import { PurchaseOrderPage } from "../pages/purchase_sales/purchase/Purchaseorderpage";
import { StockInquiryPage } from "../pages/purchase_sales/PS_StockInquiry";
import { PS_ProductBomPage } from "../pages/purchase_sales/PS_ProductBomPage";
import { PurchaseSaleSetupPage } from "../pages/purchase_sales/Purchasesalesetuppage";
import { FlowAssignmentPage } from "../pages/security/FlowAssignmentPage";
import { PurchaseQuotationPage } from "../pages/purchase_sales/purchase/PurchaseQuatationPage";
import { PurchaseGRNPage } from "../pages/purchase_sales/purchase/PurchaseGRNPage";
import { ProductionJobOrderPage } from "../pages/purchase_sales/production/ProductionJobOrderPage";
import { SalesOrderPage } from "../pages/purchase_sales/sales/SalesorderPage";
import { SalesDNPage } from "../pages/purchase_sales/sales/SalesDNPage";
import { StocksTransferPage } from "../pages/purchase_sales/inventory/StockTransferPage";
import { StocksAdjectmentPage } from "../pages/purchase_sales/inventory/StockadjustmentPage";
import { JobProductionOrderPage } from "../pages/purchase_sales/production/JobProductionPage";
import { LeaveTypesPage } from "../pages/hr/Leavetypespage";
import AccuralPayUnit from "../pages/hr/AccuralPayUnit";
import PLSummaryPage from "../pages/purchase_sales/Reports/Plsummarypage";
import PayUnitsPage from "../pages/hr/pay_componants/PayUnitsPage";
import GradePayUnitPage from "../pages/hr/pay_componants/Gradepayunitpage";
import PayUnitDependentPage from "../pages/hr/pay_componants/PayUnitDependentPage";
import PayrollAccountSetupPage from "../pages/hr/pay_componants/Payroll_Account_SetupPage";
import AccrualTypePage from "../pages/hr/pay_componants/AccrualTypePage";
import AttendanceTypesPage from "../pages/hr/pay_componants/AttendanceTypePage";
import { PurchaseInvoicePage } from "../pages/purchase_sales/purchase/PurchaseInvoicePage";
import { SalesInvoicePage } from "../pages/purchase_sales/sales/SalesInvoicePage";
import CompanyInfo from "../pages/security/CompanyInfo";
import PurchaseRequestRegisterReport from "../pages/almswf/PurchaseRequestRegisterReport";
import HolidayCalendarPage from "../pages/hr/masters/HolidayCalendarPage";
import PoOrderRegisterPage from "../pages/purchase_sales/Reports/PoOrderRegister";
import TravelFare from "../pages/hr/TravelFare";
import { HrEmpLanguagePage } from "../pages/hr/HrEmpLanguageSkill";
import ConsolidatePayUnitPage from "../pages/hr/consolidate_pay_unit/ConsolidatePayUnitPage";
import EmployeeDetailsPage from "../pages/hr/Employee Details/Employeedetailspage";
// import PrRegisterOldPage from "../pages/ims/Reports/purchase_request_register(old)";
import { EmployeeTransferPage } from "../pages/hr/Employeetransferpage";
import PayrollProcessingPage from "../pages/hr/payroll_processing/PayrollProcessingPage";
import { HrEmpDependantsPage } from "../pages/hr/Hrempdependantspage";
import { VacationSettlementPage } from "../pages/hr/Vacationsettlement";
import { KpiAcceptancePage } from "../pages/pams/KpiAcceptancePage";
import SalaryAdvanceRecoveryPage from "../pages/hr/SalaryAdvanceRecovery";
import StockReportPage from "../pages/purchase_sales/Reports/StockReportPage";
import { QuotationComparisonPage } from "../pages/purchase_sales/purchase/Quotationcomparisonpage";
import PurchaseSalesDashboard from "../pages/purchase_sales/dashboard/Purchasesalesdashboard";
import { ProductBrandPage } from "../pages/purchase_sales/Productbrandpage";
import PostDateCheque from "../pages/finance/PostDateCheque";
import {
  AirTicketRequestReportPage,
  AttendanceRegisterReportPage,
  EmployeeAccrualBalanceReportPage,
  EmployeeAdvanceDeductionReportPage,
  EmployeeAirfareReportPage,
  EmployeeJoinerReportPage,
  EmployeeLeaversReportPage,
  EmployeeListingReportPage,
  EmployeePayUnitReportPage,
  EmployeeRegisterReportPage,
  EmployeeTenureReportPage,
  PassportExpiryReportPage,
} from "../pages/hr/Reports/EmployeeReportsPage";
import HrAbsenceReport from "../pages/hr/Reports/HrAbsenceReport";
import HREmployeeLeaveEntitlement from "../pages/hr/HREmployeeLeaveEntitlement";
import { SalesReturnPage } from "../pages/purchase_sales/sales/SalesReturnPage";
import { MateriaLReturnPage } from "../pages/purchase_sales/production/MateriaLReturnPage";
import { PurchaseReturnPage } from "../pages/purchase_sales/purchase/PurchaseReturnPage";
import { MaterialIssuesPage } from "../pages/purchase_sales/production/MateriallssuePage";
import LeaveSlapPage from "../pages/hr/LeaveSlab";
import PrRegisterOldPage from "../pages/purchase_sales/Reports/purchase_request_register(old)";
import HrRetirementReport from "../pages/hr/Reports/HrRetirementReport";
import EmployeeAssessmentReportPage from "../pages/hr/Reports/Employeeassessmentreportpage";
import HrDashboard from "../pages/hr/dashboard/HRDashboard";
import EmployeeTicketEligibilityPage from "../pages/hr/Reports/Employeeticketeligibilitypage";
import EmployeeSalaryNotProcessedPage from "../pages/hr/Reports/Employeesalarynotprocessedpage";
import YearlyLeaveBalancePage from "../pages/hr/Reports/Yearlyleavebalancepage";
import LeaveResumptionPage from "../pages/hr/Reports/LeaveResumptionPage";
import VacationSeparationReportPage from "../pages/hr/Reports/Vacationseparationreportpage ";
import MonthlySalarySummaryPage from "../pages/hr/Reports/Monthlysalarysummarypage";
import EmployeeAddressListPage from "../pages/hr/Reports/Employeeaddresslistpage";
import PrRegisterPage from "../pages/almswf/PurchaseRequestRegisterReport";
import HrDocumentReport from "../pages/hr/Reports/HrDocumentReport";
import HrLabourCardExpiryReport from "../pages/hr/Reports/HrLabourCardExpiry";
import HrEmployeeHeadCountList from "../pages/hr/Reports/HrEmployeeHeadCountList";
import HrSalaryRegister from "../pages/hr/Reports/HrSalaryRegister";
import HrVarianceReport from "../pages/hr/Reports/HrVarianceReport";
import HrEmployeeDetailsReport from "../pages/hr/Reports/HrEmployeeDetailsReport";
import HrEmployeeWiseCostReport from "../pages/hr/Reports/HrEmployeeWiseCostReport";
import EmployeeJVProcess from "../pages/hr/utilities/Employeejvprocess";
import { useAuth } from "../state/AuthContext";
import { HrAccuralAccountSetup } from "../pages/hr/HrAccuralAccountSetup";
import SeparationInitiationPage from "../pages/hr/SeperationInitiation";
import SeparationConfirmationPage from "../pages/hr/SeperationConfirmation";
import CreditRequestRegisterPage from "../pages/purchase_sales/Reports/CR_Listing_Report";
import VisaLabourCardCancelPage from "../pages/hr/VisaLabourCardCancel";
import EmployeeListingReport from "../pages/pams/EmployeeListingReport";
import PurchaseQuotationListing from "../pages/purchase_sales/Reports/PurchaseQuotationListing";
import PayrollClosing from "../pages/hr/payroll_closing/PayrollClosingPage";
import PayrollLock from "../pages/hr/payroll_closing/PayrollLockPage";
import EmployeeMasterListPage from "../pages/hr/Employee/EmployeeMasterPage";
import { AbsentProcessPage } from "../pages/hr/absent_memo_flow/Absentprocesspage";
import PurchaseInvoiceListing from "../pages/purchase_sales/Reports/PurchaseInvoiceListing";
import PurchaseGrnListing from "../pages/purchase_sales/Reports/PurchaseGrnListing";
import SalesDnListing from "../pages/purchase_sales/Reports/SalesDNListingReport";
import SalesOrderListing from "../pages/purchase_sales/Reports/SalesOrderListingReport";
import { KpiAssignmentPage } from "../pages/pams/KpiAssignmentpage";
import ManReqMasterPage from "../pages/hr/ManReqMasterPage";
import HcmDashboardTabs from "../pages/pams/HcmDashboardTabs";
import { PRDashboardPanel } from "../pages/almswf/PRDashboardPanel";

/* ============================================================================
 * TYPES
 * ========================================================================== */

type WorkspaceRouteContext = {
  pathname: string;
  activeApp?: MenuNode;
  activeMenu?: MenuNode;
};

type WorkspaceRoute = {
  name: string;
  match: (context: WorkspaceRouteContext) => boolean;
  element: (context: WorkspaceRouteContext) => ReactNode;
};
type WorkspaceRoute = {
  name: string;
  match: (context: WorkspaceRouteContext) => boolean;
  element: (context: WorkspaceRouteContext) => ReactNode;
};

/* ============================================================================
 * RESOLVER
 * ========================================================================== */

export function resolveWorkspaceRoute(context: WorkspaceRouteContext) {
  if (context.pathname.endsWith("/platform-admin")) return <PlatformAdminPage />;
  const route = workspaceRoutes.find((item) => item.match(context));
  const element = route?.element(context);
  return element ? <Fragment key={getWorkspaceRouteKey(context)}>{element}</Fragment> : null;
}

/* ============================================================================
 * SHARED LOCAL COMPONENTS
 * ========================================================================== */

// Placeholder used by pages that require an onClose prop (same behavior as before: throws if invoked).
const notImplemented = (): void => {
  throw new Error("Function not implemented.");
};

const PurchaseSalesDashboardWrapper = () => {
const PurchaseSalesDashboardWrapper = () => {
  const { user } = useAuth();

  // Debug: Check console to see exactly what the user object looks like
  console.log("User Object:", user);

  // Check for tenant_id, TENANT_ID, tenantId, tenant, etc.
  const rawTenant = String(
    (user as any)?.tenant_id ||
    (user as any)?.TENANT_ID ||
    (user as any)?.tenantId ||
    (user as any)?.tenant_id ||
    (user as any)?.TENANT_ID ||
    (user as any)?.tenantId ||
    (user as any)?.tenant ||
    (user as any)?.company_code ||
    (user as any)?.company_code ||
    ""
  ).trim().toUpperCase();

  if (rawTenant.includes("WMSDEV")) {
    return <PRDashboardPanel />;
  }
    return <PRDashboardPanel />;
  }

  return <PurchaseSalesDashboard />;
  return <PurchaseSalesDashboard />;
};

/* ============================================================================
 * ROUTE GROUPS
 * ----------------------------------------------------------------------------
 * To add a route: put a { name, match, element } object in the right group.
 * Routes are matched top-to-bottom (first match wins) in the order the groups
 * are listed in `workspaceRoutes` at the bottom of this section.
 * ========================================================================== */

/* ───────────────────────────── PAMS (priority) ───────────────────────────── */
// Exact-path PAMS routes that must be checked first.
const pamsPriorityRoutes: WorkspaceRoute[] = [
  {
    name: "PAMS KPI Item",
    match: ({ pathname }) =>
      isPamsRoute(pathname) &&
      (pathname.toLowerCase().includes("/appraisals/masters/kpi_item") ||
        pathname.toLowerCase().includes("/appraisals/masters/kpi-item") ||
        pathname.toLowerCase().includes("/appraisals/masters/kpiitem")),
        pathname.toLowerCase().includes("/appraisals/masters/kpi-item") ||
        pathname.toLowerCase().includes("/appraisals/masters/kpiitem")),
    element: () => <KpiItemPage />,
  },
  {
    name: "PAMS Dashboard",
    match: ({ pathname }) => isPamsDashboardRoute(pathname),
    element: () => <PamsDashboard />,
  },
];

/* ─────────────────────────────────── TMS ─────────────────────────────────── */
const tmsRoutes: WorkspaceRoute[] = [
  {
    name: "TMS Dashboard",
    match: ({ pathname }) => /^\/workspace\/tms(?:\/dashboard)?\/?$/i.test(pathname) || pathname.toLowerCase().includes("/tms/dashboard"),
    element: () => <TMSDashboardPage />,
  },
  {
    name: "TMS Driver Master",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/drivers"),
    element: () => <DriverMasterPage />,
  },
  {
    name: "TMS Vehicle Master",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/vehicles"),
    element: () => <VehicleMasterPage />,
  },
  {
    name: "TMS Vehicle Types",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/vehicle-types"),
    element: () => <VehicleTypesPage />,
  },
  {
    name: "TMS Source & Destination Master",
    match: ({ pathname }) =>
      pathname.toLowerCase().includes("/tms/masters/locations") ||
      pathname.toLowerCase().includes("/tms/masters/points") ||
      pathname.toLowerCase().includes("/tms/masters/source-destination"),
    element: () => <PointMasterPage />,
  },
  {
    name: "TMS Fuel Type Master",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/fuel-types") || pathname.toLowerCase().includes("/tms/masters/fuel-type"),
    element: () => (
      <div className="freight-ui-standard">
        <WmsSimpleMasterPage config={tmsMasterConfigs.fuelType} />
      </div>
    ),
  },
  {
    name: "TMS Route Master",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/routes") || pathname.toLowerCase().includes("/tms/masters/route"),
    element: () => (
      <div className="freight-ui-standard">
        <WmsSimpleMasterPage config={tmsMasterConfigs.route} />
      </div>
    ),
  },
  {
    name: "TMS Insurance Policy Types",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/policy-types") || pathname.toLowerCase().includes("/tms/masters/policy-type"),
    element: () => (
      <div className="freight-ui-standard">
        <WmsSimpleMasterPage config={tmsMasterConfigs.policyType} />
      </div>
    ),
  },
  {
    name: "TMS Traffic Fine Types",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/fine-types") || pathname.toLowerCase().includes("/tms/masters/fine-type"),
    element: () => (
      <div className="freight-ui-standard">
        <WmsSimpleMasterPage config={tmsMasterConfigs.fineType} />
      </div>
    ),
  },
  {
    name: "TMS Transport Activities",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/activities") || pathname.toLowerCase().includes("/tms/masters/activity"),
    element: () => (
      <div className="freight-ui-standard">
        <WmsSimpleMasterPage config={tmsMasterConfigs.activity} />
      </div>
    ),
  },
  {
    name: "TMS Fleet Asset Register",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/masters/assets") || pathname.toLowerCase().includes("/tms/masters/asset"),
    element: () => (
      <div className="freight-ui-standard">
        <WmsSimpleMasterPage config={tmsMasterConfigs.asset} />
      </div>
    ),
  },
  {
    name: "TMS Transport Requests",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/operations/requests"),
    element: () => <TransportRequestPage />,
  },
  {
    name: "TMS Trip Tickets",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/operations/trip-tickets") || pathname.toLowerCase().includes("/tms/operations/trip-confirmation"),
    element: () => <TripTicketPage />,
  },
  {
    name: "TMS Fuel Filling",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/operations/fuel-filling"),
    element: () => <FuelFillingPage />,
  },
  {
    name: "TMS Vehicle Maintenance",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/operations/maintenance"),
    element: () => <VehicleMaintenancePage />,
  },
  {
    name: "TMS Accidents & Fines",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/operations/accidents-fines"),
    element: () => <AccidentsFinesPage />,
  },
  {
    name: "TMS Reports",
    match: ({ pathname }) => pathname.toLowerCase().includes("/tms/reports"),
    element: () => <TMSReportsPage />,
  },
];

/* ───────────────────── HR (part 1: reports, employee, leave, transactions) ───────────────────── */
const hrRoutes: WorkspaceRoute[] = [
  // ── Dashboard ──
  {
    name: "HR Dashboard",
    // Matches exactly /workspace/hcm/hcm (ignoring trailing slashes)
    match: ({ pathname }) => pathname.toLowerCase().replace(/\/+$/, "") === "/workspace/hcm/hcm",
    element: () => <HcmDashboardTabs />,
  },
  {
    name: "HR Visa and Labour Card Cancel",
    match: (context) => isHrRoute(context) && isHrVisaLabourCardCancelRoute(context),
    element: () => <VisaLabourCardCancelPage />,
  },
  {
    name: "HR Skills",
    match: ({ pathname }) => pathname.toLocaleLowerCase().includes("/hcm/hr/general_master/source/skills"),
    element: () => <HrMasterPage config={hrMasterConfigs.skills} />,
  },

  // ── Reports ──
  {
    name: "Attendance Register Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/attendance_register"),
    element: () => <AttendanceRegisterReportPage />,
  },
  {
    name: "Passport Expiry Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/passport_expiry_listing"),
    element: () => <PassportExpiryReportPage />,
  },
  {
    name: "Employee Listing",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/employee_listing"),
    element: () => <EmployeeListingReportPage />,
  },
  {
    name: "Employee Advance/Deduction List",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase();
      return (
        normalized.includes("/hcm/hcm/reports/employee/advance/deduction_list") ||
        normalized.includes("/hcm/hcm/reports/employee/advance_deduction")
      );
    },
    element: () => <EmployeeAdvanceDeductionReportPage />,
  },
  {
    name: "Employee Airfare Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/payroll/employee_airfare"),
    element: () => <EmployeeAirfareReportPage />,
  },
  {
    name: "Employee Wise Cost Report",
    match: ({ pathname }) => isHrEmployeeWiseCostRoute(pathname),
    element: () => <HrEmployeeWiseCostReport />,
  },
  {
    name: "Air Ticket Request Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/leave/air_ticket_request_list"),
    element: () => <AirTicketRequestReportPage />,
  },
  {
    name: "Employee Accrual Balance Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/employee_accural_balance"),
    element: () => <EmployeeAccrualBalanceReportPage />,
  },
  {
    name: "Employee Pay Unit List Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/employee_pay_unit"),
    element: () => <EmployeePayUnitReportPage />,
  },
  {
    name: "HR Employee Joining Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/joining_report"),
    element: () => <EmployeeJoinerReportPage />,
  },
  {
    name: "HR Employee Details Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/reports/employee/employee_details_report"),
    element: () => <HrEmployeeDetailsReport />,
  },
  {
    name: "HR Absence Report",
    match: ({ pathname }) => isHrAbsenceReportRoute(pathname),
    element: () => <HrAbsenceReport />,
  },
  {
    name: "HR Variance Report",
    match: ({ pathname }) => isHrVarianceReportRoute(pathname),
    element: () => <HrVarianceReport />,
  },
  {
    name: "HR Leave Entitlement Master",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hr/reports/leave_entitlement"),
    element: () => <HREmployeeLeaveEntitlement />,
  },
  {
    name: "HR Document Report",
    match: ({ pathname }) => isHrDocumentReportRoute(pathname),
    element: () => <HrDocumentReport />,
  },
  {
    name: "HR Employee Register Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/register_report"),
    element: () => <EmployeeRegisterReportPage />,
  },
  {
    name: "HR Employee Leaver Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/leaver_report"),
    element: () => <EmployeeLeaversReportPage />,
  },
  {
    name: "HR Labour Card Expiry Listing Report",
    match: ({ pathname }) => isHrLabourCardExpiryRoute(pathname),
    element: () => <HrLabourCardExpiryReport />,
  },
  {
    name: "HR Employee Tenure Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/reports/employee/tenure_report"),
    element: () => <EmployeeTenureReportPage />,
  },
  {
    name: "HR Salary Register Report",
    match: ({ pathname }) => isHrSalaryRegisterRoute(pathname),
    element: () => <HrSalaryRegister />,
  },
  {
    name: "HR Retirement Report",
    match: ({ pathname }) => isHrRetirementReportRoute(pathname),
    element: () => <HrRetirementReport />,
  },
  {
    name: "HR Employee Head Count List Report",
    match: ({ pathname }) => isHrEmployeeHeadCountListRoute(pathname),
    element: () => <HrEmployeeHeadCountList />,
  },
  {
    name: "Visa Expiry Listing Report",
    match: ({ pathname }) => isVisaExpiryListingRoute(pathname),
    element: () => <VisaExpiryListingPage />,
  },

  // ── Pay setup / payroll ──
  {
    name: "HR Leave Slap Page (path)",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/setup/pay%20units/leave_slab"),
    element: () => <LeaveSlapPage />,
  },
  {
    name: "Payroll Closing",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/payroll_closing"),
    element: () => <PayrollClosing />,
  },
  {
    name: "Payroll Lock",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/payroll_lock"),
    element: () => <PayrollLock />,
  },
  {
    name: "HR Consolidate Pay Unit",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/employee/consolidate_pay_unit"),
    element: () => <ConsolidatePayUnitPage />,
  },
  {
    name: "Salary Advance Recovery",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hr/transactions/memo_and_forms/advance/deduction_letter"),
    element: () => <SalaryAdvanceRecoveryPage />,
  },
  {
    name: "A/C JV Process",
    match: ({ pathname }) => pathname.toLowerCase().includes("workspace/hcm/hcm/utilities/jv-process"),
    element: () => <EmployeeJVProcess />,
  },
  {
    name: "HR Leave Slap Page (context)",
    match: (context) => isHrRoute(context) && isHrLeaveSlapRoute(context),
    element: () => <LeaveSlapPage />,
  },
  {
    name: "Travel Fare Page",
    match: (context) => isHrRoute(context) && isHrTravelFareRoute(context),
    element: () => <TravelFare />,
  },
  {
    name: "HR Accural Pay Unit",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hr/hr/transactions/accural_pay_units"),
    element: () => <AccuralPayUnit />,
  },
  {
    name: "HR Accural Account Setup",
    match: ({ pathname }) => isHrAccuralAccountSetupRoute(pathname),
    element: () => <HrAccuralAccountSetup />,
  },

  // ── Leave ──
  {
    name: "HR Leave Workspace",
    match: (context) => isLeaveFlowRoute(context, "request"),
    element: () => <LeaveWorkspacePage initialTab="request" />,
  },
  {
    name: "HR Leave In Progress",
    match: (context) => isLeaveFlowRoute(context, "inProgress"),
    element: () => <LeaveInProgressPage />,
  },
  {
    name: "HR Leave Closed Request",
    match: (context) => isLeaveFlowRoute(context, "closed"),
    element: () => <LeaveClosedRequestPage />,
  },
  {
    name: "HR Leave Cancel Request",
    match: (context) => isLeaveFlowRoute(context, "cancelled"),
    element: () => <LeaveCancelRequestPage />,
  },
  {
    name: "HR Leave Rejected Request",
    match: (context) => isLeaveFlowRoute(context, "rejected"),
    element: () => <LeaveRejectedRequestPage />,
  },
  {
    name: "HR Employee Payslip",
    match: (context) => isHrRoute(context) && isHrEmployeePayslipRoute(context),
    element: () => <EmployeePayslipPage />,
  },
  {
    name: "HR Employee Payslip View",
    match: (context) => isHrRoute(context) && isHrEmployeePayslipViewRoute(context),
    element: () => <EmployeePayslipViewPage />,
  },
  {
    name: "HR Leave Register",
    match: (context) => isHrRoute(context) && isHrLeaveRegisterRoute(context),
    element: () => <LeaveRegisterPage />,
  },
  {
    name: "HR Leave Resumption",
    match: ({ pathname }) => pathname.toLocaleLowerCase().includes("/ems/activity/request/leave_resumption"),
    element: () => <LeaveResumptionWorkspacePage />,
  },

  // ── Employee ──
  {
    name: "Employee Details",
    match: ({ pathname }) => pathname.toLocaleLowerCase().includes("/hcm/employee/employee_details"),
    element: () => <EmployeeDetailsPage />,
  },
  {
    name: "Employee Master Workspace",
    match: ({ pathname }) => isEmployeeWorkspaceRoute(pathname),
    element: () => <EmployeeWorkspacePage />,
  },
  {
    name: "Employee Master",
    match: ({ pathname }) => pathname.toLocaleLowerCase().includes("/hcm/hr/employee/employee_master"),
    element: () => <EmployeeMasterListPage />,
  },
  // {
  //   name: "Employee Master (old)",
  //   match: ({ pathname }) => pathname.toLocaleLowerCase().includes("/hcm/hr/employee/employee_master"),
  //   element: () => <EmployeeMasterPage />,
  // },
  {
    name: "Employee Transfer",
    match: (context: WorkspaceRouteContext) => isHrEmployeeTransferRoute(context),
    element: () => <EmployeeTransferPage />,
  },
  {
    name: "HR Employee Profile",
    match: (context) => isHrRoute(context) && isHrEmployeeProfileRoute(context),
    element: () => <EmployeeProfilePage />,
  },

  // ── Memos & forms ──
  {
    name: "HR Absent Memo",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hr/transactions/memo_and_forms/absent_memo"),
    element: () => <AbsentMemoMainPage />,
  },
  {
    name: "HR Salary Addition Deduction Page",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hr/transactions/memo_and_forms/addition/deduction_letter"),
    element: () => <SalaryAdditionDeductionMainPage />,
  },

  // ── Grade / salary ──
  {
    name: "HR Grade Master",
    match: ({ pathname }) => pathname.toLowerCase().includes("/workspace/hcm/hcm/general%20master/grade%20master"),
    element: () => <GradeMasterPage />,
  },
  {
    name: "HR Grade Master (BT masters)",
    match: ({ pathname }) => pathname.toLowerCase().includes("/workspace/bt-masters/hcm/general%20master/grade%20maste"),
    element: () => <GradeMasterPage />,
  },
  {
    name: "HR Grade Salary Increment",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/transactions/grade_salary_increment"),
    element: () => <GradeSalaryIncrement />,
  },
  {
    name: "HR Employee Salary Increment",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/transactions/employee_salary_increment"),
    element: () => <EmployeeSalaryIncrement />,
  },
  {
    name: "HR Leave Encashment",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hcm/transactions/leave_encashment"),
    element: () => <LeaveEncashmentPage />,
  },
];

/* ──────────────────────────────── Security ──────────────────────────────── */
const securityRoutes: WorkspaceRoute[] = [
  {
    name: "Security Flow Assignment",
    match: ({ pathname }) => isFlowAssignmentRoute(pathname),
    element: () => <FlowAssignmentPage />,
  },
  {
    name: "Company Info Master",
    match: ({ pathname }) => pathname.toLowerCase().includes("/security/security/masters/gm/com_info"),
    element: () => <CompanyInfo />,
  },
  {
    name: "Security Operation Access",
    match: (context) => Boolean(getSecurityOperationMode(context)),
    element: (context) => <SecurityOperationAccessPage mode={getSecurityOperationMode(context)!} />,
  },
  {
    name: "Security Assignment",
    match: (context) => Boolean(getSecurityAssignmentConfig(context)),
    element: (context) => <SecurityAssignmentPage config={getSecurityAssignmentConfig(context)!} />,
  },
  {
    name: "Security Master",
    match: (context) => Boolean(getSecurityMasterConfig(context)),
    element: (context) => <SecurityMasterPage config={getSecurityMasterConfig(context)!} />,
  },
];

/* ────────────────────────────── MMS / SMS ───────────────────────────────── */
const mmsRoutes: WorkspaceRoute[] = [
  {
    name: "MMS Inspection Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/mms/mms/inspection/inspection-report"),
    element: () => <InspectionReportMainPage />,
  },
  {
    name: "MMS Inspection Form",
    match: ({ pathname }) => pathname.toLowerCase().includes("/mms/mms/inspection/inspection-form"),
    element: () => <InspectionFormPage />,
  },
  {
    name: "MMS Asset Inventory",
    match: ({ pathname }) => pathname.toLowerCase().includes("/mms/mms/oxmaint/asset_inventory"),
    element: () => <AssetInventoryMainPage />,
  },
];

const smsRoutes: WorkspaceRoute[] = [
  {
    name: "SMS Dashboard",
    match: (context) => isSmsRoute(context) && getGenericMatchText(context).includes("dashboard"),
    element: () => <SmsDashboardPage />,
  },
  {
    name: "SMS Sales Request",
    match: (context) => isSmsRoute(context) && getGenericMatchText(context).replace(/[^a-z0-9]/g, "").includes("salesrequest"),
    element: () => <SmsSalesRequestPage />,
  },
  {
    name: "SMS Master",
    match: (context) => Boolean(getSmsMasterConfig(context)),
    element: (context) => <SmsMasterPage config={getSmsMasterConfig(context)!} />,
  },
];

/* ─────────────────────────────────── Vendor ──────────────────────────────── */
const vendorRoutes: WorkspaceRoute[] = [
  {
    name: "Vendor System",
    match: (context) => isVendorRoute(context),
    element: (context) => <VendorWorkspacePage routePath={getGenericMatchText(context)} />,
  },
];

/* ──────────────────────────────── Finance ───────────────────────────────── */
const financeRoutes: WorkspaceRoute[] = [
  // ── Transactions ──
  {
    name: "Post Date Cheque",
    match: ({ pathname }) => pathname.toLowerCase().includes("/finance/accounts/transactions/pdc"),
    element: () => <PostDateCheque />,
  },
  {
    name: "Finance Assign User Div",
    match: ({ pathname }) =>
      pathname.toLowerCase().includes("/finance/utilities/assign_user_division") ||
      pathname.toLowerCase().includes("/finance/finance/utilities/assign_user_division") ||
      pathname.toLowerCase().includes("assign_user_division"),
    element: () => <AssignUserDiv />,
  },

  // ── Masters ──
  {
    name: "Finance Account Tree",
    match: ({ pathname }) => isAccountTreeRoute(pathname),
    element: () => <AccountTreePage />,
  },
  {
    name: "Finance Bank Master",
    match: ({ pathname }) => isBankMasterRoute(pathname),
    element: () => <BankMasterPage />,
  },
  {
    name: "Finance Bank Code Settings",
    match: ({ pathname }) => isBankCodeSettingsRoute(pathname),
    element: () => <BankCodeSettingsPage />,
  },
  {
    name: "Finance P&L Setup",
    match: ({ pathname }) => isPLSetupRoute(pathname),
    element: () => <PLSetupPage />,
  },
  {
    name: "Finance Expense Type",
    match: ({ pathname }) => isExpenseTypeRoute(pathname),
    element: () => <ExpenseTypePage />,
  },
  {
    name: "Finance Document Setup",
    match: ({ pathname }) => isDocumentSetupRoute(pathname),
    element: () => <DocumentSetupPage />,
  },
  {
    name: "Company Finance Setup",
    match: ({ pathname }) => isCompanyFinanceSetupRoute(pathname),
    element: () => <CompanyFinanceSetupPage />,
  },

  // ── Budget ──
  {
    name: "Budget Allocation Setup",
    match: ({ pathname }) => isBudgetSetupRoute(pathname),
    element: () => <BudgetRequestPage onClose={notImplemented} />,
  },
  {
    name: "Finance Budget Version",
    match: ({ pathname }) => isBudgetVersionRoute(pathname),
    element: () => <BudgetVersionPage />,
  },
  {
    name: "Finance Account Wise Budget",
    match: ({ pathname }) => isAccountWiseBudgetRoute(pathname),
    element: ({ pathname }) => <AccountWiseBudgetPage mode={isAccountGroupBudgetRoute(pathname) ? "group" : "account"} />,
  },

  // ── Reports ──
  {
    name: "Finance Account Report",
    match: ({ pathname }) => isAccountReportRoute(pathname),
    element: () => <LedgerBasics initialReportType="ledgerBasic" pageTitle="A/c Ledger Basic" />,
  },
  {
    name: "Sales Register Report",
    match: ({ pathname }) => isSalesRegisterRoute(pathname),
    element: () => <LedgerBasics initialReportType="salesRegister" pageTitle="Sales Register / Sales List" />,
  },
  {
    name: "Purchase Register Report",
    match: ({ pathname }) => isPurchaseRegisterRoute(pathname),
    element: () => <LedgerBasics initialReportType="purchaseRegister" pageTitle="Purchase Register / Purchase List" />,
  },
  {
    name: "Day Book Report",
    match: ({ pathname }) => isDayBookRoute(pathname),
    element: () => <LedgerBasics initialReportType="dayBook" pageTitle="Day Book Report" />,
  },
  {
    name: "Transaction Listing Report",
    match: ({ pathname }) => isTransactionListingRoute(pathname),
    element: ({ pathname }: { pathname: string }) => {
      const norm = pathname.toLowerCase();
      let docType = "ALL";
      let title = "Transaction Listing Report";
      if (norm.includes("cheque_payment")) {
        docType = "BP";
        title = "Cheque Payment Listing";
      } else if (norm.includes("cheque_receipt")) {
        docType = "BR";
        title = "Cheque Receipt Listing";
      } else if (norm.includes("cash_payment")) {
        docType = "CP";
        title = "Cash Payment Listing";
      } else if (norm.includes("cash_receipt")) {
        docType = "CR";
        title = "Cash Receipt Listing";
      } else if (norm.includes("debit_note")) {
        docType = "DN";
        title = "Debit Note Listing";
      } else if (norm.includes("credit_note")) {
        docType = "CN";
        title = "Credit Note Listing";
      } else if (norm.includes("journal")) {
        docType = "JV";
        title = "Journal Listing";
      } else if (norm.includes("lpo") || norm.includes("/gm/po")) {
        docType = "PO";
        title = "Purchase Order (LPO) Listing";
      } else if (norm.includes("transaction_query") || norm.includes("transaction-query")) {
        docType = "ALL";
        title = "Transaction Query";
      }
      return <LedgerBasics initialReportType="transactionListing" initialDocType={docType} pageTitle={title} />;
    },
  },
  {
    name: "Finance Tax Report",
    match: ({ pathname }) => isTaxReportRoute(pathname),
    element: () => <TaxReportFilter />,
  },
  {
    name: "Finance Balance Sheet",
    match: ({ pathname }) => isBalanceSheetRoute(pathname),
    element: () => <BalanceSheetReportFilter />,
  },
  {
    name: "Finance AC Statement",
    match: ({ pathname }) => isAcStatementRoute(pathname),
    element: () => <AC_StatementPage />,
  },
  {
    name: "Finance Outstanding Statement",
    match: ({ pathname }) => isOutstandingStatementRoute(pathname),
    element: () => <OutstandingStatementPage />,
  },
  {
    name: "Finance Ageing Report",
    match: ({ pathname }) => isAgeingReportRoute(pathname),
    element: () => <PeriodWisePage />,
  },
  {
    name: "Finance Trial Balance L2 Report",
    match: ({ pathname }) => isTrialBalanceRoute(pathname),
    element: () => <TrialBalancePage />,
  },
  {
    name: "Profit and Loss",
    match: ({ pathname }) => isProfitLossRoute(pathname),
    element: () => <ProfitLossPage />,
  },

  // ── Documents / vouchers ──
  {
    name: "Finance Commercial Documents",
    match: ({ pathname }) => Boolean(getCommercialDocType(pathname)),
    element: ({ pathname, activeMenu }) => (
      <CommercialDocumentPage
        docType={getCommercialDocType(pathname)!}
        menuTitle={activeMenu?.title ? activeMenu.title.replace(/[_]+/g, " ").trim() : undefined}
      />
    ),
  },
  {
    name: "Finance Journal Voucher",
    match: ({ pathname }) => isJournalVoucherRoute(pathname),
    element: () => <JVDocumentEditor docType={"JV"} />,
  },
  {
    name: "Finance Provisional Journal Voucher",
    match: ({ pathname }) => isProvisionalJVRoute(pathname),
    element: () => <JVDocumentEditor docType={"PJV"} />,
  },
  {
    name: "Finance Reverse Journal Voucher",
    match: ({ pathname }) => isRVoucherRoute(pathname),
    element: () => <RJVDocumentEditor docType={"RJV"} />,
  },
  {
    name: "Finance Year End JV",
    match: ({ pathname }) => isYearEndJVRoute(pathname),
    element: () => <JVDocumentEditor docType={"EJV"} />,
  },
  {
    name: "Finance Bank Reconciliation",
    match: ({ pathname }) => isBankReconciliationRoute(pathname),
    element: () => <BankReconciliationPage />,
  },
  {
    name: "Finance Credit/Debit Notes",
    match: ({ pathname }) => Boolean(getCreditDebitNoteDocType(pathname)),
    element: ({ pathname, activeMenu }) => (
      <CreditDebiteNotePage
        docType={getCreditDebitNoteDocType(pathname)!}
        menuTitle={activeMenu?.title ? activeMenu.title.replace(/[_]+/g, " ").trim() : undefined}
      />
    ),
  },
  {
    name: "Finance Payment Documents",
    match: ({ pathname }) => Boolean(getTransactionDocType(pathname)),
    element: ({ pathname, activeMenu }) => (
      <PaymentDocumentPage
        docType={getTransactionDocType(pathname)!}
        menuTitle={activeMenu?.title ? activeMenu.title.replace(/[_]+/g, " ").trim() : undefined}
      />
    ),
  },
  {
    name: "Finance Cheque Deposit Slip",
    match: ({ pathname }) => isChequeDepositRoute(pathname),
    element: () => <ChequeDepositSlipPage />,
  },
  {
    name: "Finance Allocated Invoice",
    match: ({ pathname }) => isAllocatedInvoiceRoute(pathname),
    element: () => <AllocatedInvoicePage />,
  },

  // ── Assets / prepaid ──
  {
    name: "Finance Utility Master",
    match: ({ pathname }) => Boolean(getUtilityMasterConfig(pathname)),
    element: ({ pathname }) => <FinanceUtilityMasterPage config={getUtilityMasterConfig(pathname)!} />,
  },
  {
    name: "Finance Prepaid Register",
    match: ({ pathname }) => isPrepaidRegisterRoute(pathname),
    element: () => <PrepaidRegisterPage />,
  },
  {
    name: "Finance Asset Register",
    match: ({ pathname }) => isAssetRegisterRoute(pathname),
    element: () => <AssetRegisterPage />,
  },
  {
    name: "Finance Asset Sale/Disposal",
    match: ({ pathname }) => Boolean(getAssetSaleMode(pathname)),
    element: ({ pathname }) => <AssetSaleRegisterPage mode={getAssetSaleMode(pathname)!} />,
  },
  {
    name: "Finance Asset Transfer",
    match: ({ pathname }) => isAssetTransferRoute(pathname),
    element: () => <AssetTransferPage />,
  },
  {
    name: "Finance Asset Depreciation",
    match: ({ pathname }) => isAssetDepreciationRoute(pathname),
    element: () => <AssetDepreciationPage />,
  },

  // ── Dashboard ──
  {
    name: "Finance Dashboard",
    match: (context) => isFinanceDashboardRoute(context),
    element: () => <FinanceDashboardPanel />,
  },
];

/* ─────────────────────────────────── WMS ─────────────────────────────────── */
const wmsRoutes: WorkspaceRoute[] = [
  {
    name: "WMS Dashboard",
    match: ({ pathname }) => isWmsDashboardRoute(pathname),
    element: () => <WmsDashboard />,
  },
  {
    // Must stay before "WMS Stock Summary Report" (its matcher also matches /stock_detail)
    name: "WMS Stock Detail Report",
    match: ({ pathname }) => pathname.toLowerCase().includes("/wms/wms/reports/stock%20report/stock_detail"),
    element: () => <StockDetailReport />,
  },
  {
    name: "Activity WMS Master",
    match: ({ pathname }) => pathname.toLowerCase().includes("/wms/wms/master/gm/activity"),
    element: () => <WmsSimpleMasterPage config={wmsSimpleMasterConfigs.activity} />,
  },

  // ── Stock operations ──
  {
    name: "Storage Computation",
    match: ({ pathname }) => isStorageComputationRoute(pathname),
    element: () => <StorageComputationPage />,
  },
  {
    name: "Stock Transfer View",
    match: ({ pathname }) => isStockTransferViewRoute(pathname),
    element: () => <StockTransferViewPage />,
  },
  {
    name: "Stock Count",
    match: ({ pathname }) => isStockCountRoute(pathname),
    element: () => <StockCountPage />,
  },
  {
    name: "Stock Transfer",
    match: ({ pathname }) => isStockTransferRoute(pathname),
    element: () => <StockTransferPage />,
  },
  {
    name: "Stock Adjustment View",
    match: ({ pathname }) => isStockAdjViewRoute(pathname),
    element: () => <StockAdjViewPage />,
  },
  {
    name: "Stock Adjustment",
    match: ({ pathname }) => isStockAdjustmentRoute(pathname),
    element: () => <StockAdjPage />,
  },

  // ── Invoices ──
  {
    name: "WMS Invoice",
    match: ({ pathname }) => isInvoiceRoute(pathname),
    element: () => <InvoicePage />,
  },
  {
    name: "Freight Invoice",
    match: ({ pathname }) => isFreightInvoiceRoute(pathname),
    element: () => <FreightInvoicePage />,
  },

  // ── Reports ──
  {
    name: "WMS Stock Transaction Report",
    match: ({ pathname }) => isTransactionReportRoute(pathname),
    element: () => <TransactionReportPage />,
  },
  {
    name: "DN Summary Report",
    match: ({ pathname }) => isDnRoute(pathname),
    element: () => <Dnsummaryreportpage />,
  },
  {
    name: "GRN Summary Report",
    match: ({ pathname }) => isGrnRoute(pathname),
    element: () => <GrnSummaryReportPage />,
  },
  {
    name: "WMS Stock Summary Report",
    match: ({ pathname }) => isStockSummaryRoute(pathname),
    element: () => <StockSummaryReportPage />,
  },
  {
    name: "WMS Stock Ageing Quantity Report",
    match: ({ pathname }) => isStockAgeingQuantityRoute(pathname),
    element: () => <StockAgeingQuantityReport />,
  },
  {
    name: "WMS Stock Ageing Volume Report",
    match: ({ pathname }) => isStockAgeingVolumeRoute(pathname),
    element: () => <StockAgeingVolumeReport />,
  },
  {
    name: "WMS Stock Report Job Listing",
    match: ({ pathname }) => isJobListingRoute(pathname),
    element: () => <JobListingReport />,
  },

  // ── Inbound / outbound / masters ──
  {
    name: "WMS Inbound",
    match: ({ pathname }) => isWmsInboundRoute(pathname),
    element: () => <WmsInboundPage />,
  },
  {
    name: "WMS Outbound",
    match: ({ pathname }) => isWmsOutboundRoute(pathname),
    element: () => <WmsOutboundPage />,
  },
  {
    name: "WMS Billing Activity Master",
    match: ({ pathname }) => isWmsBillingActRoute(pathname),
    element: () => <WmsBillingActPage />,
  },
  {
    name: "WMS Product Master",
    match: ({ pathname }) => {
      const n = pathname.toLowerCase().replace(/\/+$/, "");
      return (
        n.endsWith("/wms/wms/masters/gm/product") ||
        n.endsWith("/wms/wms/masters/gm/product_master")
      );
    },
    element: () => <ProductWmsPage />,
  },
  {
    name: "WMS Simple Master",
    match: ({ pathname }) => Boolean(getWmsSimpleMasterConfig(pathname)),
    element: ({ pathname }) => <WmsSimpleMasterPage config={getWmsSimpleMasterConfig(pathname)!} />,
  },
  {
    name: "WMS Product Type",
    match: ({ pathname }) => {
      const n = pathname.toLowerCase().replace(/\/+$/, "");
      return (
        n.includes("/wms/wms/masters/gm/product_type") ||
        n.includes("/wms/wms/masters/gm/product-type") ||
        n.includes("/wms/wms/masters/gm/producttype")
      );
    },
    element: () => <WmsSimpleMasterPage config={wmsSimpleMasterConfigs.productType} />,
  },
];

/* ───────────────────────────────── Freight ───────────────────────────────── */
const freightRoutes: WorkspaceRoute[] = [
  // ── Reports ──
  {
    name: "Freight Reports",
    match: (context) => Boolean(getFreightReportKey(context)),
    element: (context) => <FreightReportPage reportKey={getFreightReportKey(context)!} />,
  },

  // ── RFQ / Enquiry / Quotation ──
  {
    name: "Freight RFQ Activities",
    match: (context) => isFreightRfqActivitiesRoute(context),
    element: (context) => <FreightEnquiryMainPage target={getFreightWorkspaceTarget(context)} screenType="rfq" />,
  },
  {
    name: "Freight RFQ",
    match: (context) => isFreightRfqRoute(context),
    element: (context) => <FreightEnquiryMainPage target={getFreightWorkspaceTarget(context)} screenType="rfq" />,
  },
  {
    name: "Freight Enquiry Activities",
    match: (context) => isFreightEnquiryActivitiesRoute(context),
    element: (context) => <FreightEnquiryMainPage target={getFreightWorkspaceTarget(context)} />,
  },
  {
    name: "Freight Enquiry",
    match: (context) => isFreightEnquiryRoute(context),
    element: (context) => <FreightEnquiryMainPage target={getFreightWorkspaceTarget(context)} />,
  },
  {
    name: "Freight Quotation",
    match: (context) => isFreightQuotationRoute(context),
    element: (context) => <FreightQuotationPage target={getFreightWorkspaceTarget(context)} initialTab={getFreightQuotationInitialTab(context)} />,
  },
  {
    name: "Freight Airline Tariff Report",
    match: (context) => isFreightAirlineTariffReportRoute(context),
    element: () => <FreightAirlineTariffPage mode="report" />,
  },
  {
    name: "Freight Airline Tariff",
    match: (context) => isFreightAirlineTariffRoute(context),
    element: () => <FreightAirlineTariffPage mode="entry" />,
  },

  // ── Jobs ──
  {
    name: "Freight Job Sheet",
    match: (context) => isFreightJobSheetRoute(context),
    element: (context) => <FreightJobWorkspacePage target={getFreightWorkspaceTarget(context)} initialTab="job" />,
  },
  {
    name: "Freight Pack List",
    match: (context) => isFreightPacklistRoute(context),
    element: (context) => <FreightJobWorkspacePage target={getFreightWorkspaceTarget(context)} initialTab="packlist" />,
  },
  {
    name: "Freight Alerts",
    match: (context) => isFreightJobFollowupRoute(context, "alerts"),
    element: (context) => <FreightJobWorkspacePage target={getFreightWorkspaceTarget(context)} initialTab="alerts" />,
  },
  {
    name: "Freight Instructions",
    match: (context) => isFreightJobFollowupRoute(context, "instructions"),
    element: (context) => <FreightJobWorkspacePage target={getFreightWorkspaceTarget(context)} initialTab="instructions" />,
  },
  {
    name: "Freight Documents",
    match: (context) => isFreightJobFollowupRoute(context, "documents"),
    element: (context) => <FreightJobWorkspacePage target={getFreightWorkspaceTarget(context)} initialTab="documents" />,
  },
  {
    name: "Freight Deposits",
    match: (context) => isFreightJobFollowupRoute(context, "deposits"),
    element: (context) => <FreightJobWorkspacePage target={getFreightWorkspaceTarget(context)} initialTab="deposits" />,
  },
  {
    name: "Freight Service Activities",
    match: (context) => isFreightServiceActivitiesRoute(context),
    element: (context) => <FreightJobWorkspacePage target={getFreightWorkspaceTarget(context)} initialTab="activities" />,
  },
  {
    name: "Freight Job",
    match: (context) => isFreightOperationalJobRoute(context),
    element: (context) => <FreightJobWorkspacePage target={getFreightWorkspaceTarget(context)} />,
  },

  // ── Masters / workspace (generic fallbacks last) ──
  {
    name: "Freight Master",
    match: (context) => Boolean(getFreightMasterConfig(context)),
    element: (context) => <FreightMasterPage config={getFreightMasterConfig(context)!} />,
  },
  {
    name: "Freight Workspace",
    match: (context) => isFreightWorkspaceRoute(context),
    element: (context) => <FreightWorkspacePage target={getFreightWorkspaceTarget(context)} />,
  },
];

/* ─────────────────────────────────── ALMS ────────────────────────────────── */
const almsRoutes: WorkspaceRoute[] = [
  {
    name: "ALMS Simple Master",
    match: ({ pathname }) => Boolean(getAlmsSimpleMasterConfig(pathname)),
    element: ({ pathname }) => <AlmsSimpleMasterPage config={getAlmsSimpleMasterConfig(pathname)!} />,
  },
  {
    name: "Purchase Request Register",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase().replace(/\/+$/, "");
      return (
        normalized.endsWith("/almswf/almswf/reports/purchase_request_register") ||
        normalized.endsWith("/almswf/reports/purchase_request_register")
      );
    },
    element: () => <PrRegisterPage />,
  },

  // ── My Task (specific tabs first, then generic fallback) ──
  {
    name: "ALMS My Task Pending",
    match: (context) => isAlmsMyTaskTabRoute(context, ["pending"]),
    element: () => <Mytaskalmspage initialTab={0} />,
  },
  {
    name: "ALMS My Task In Progress",
    match: (context) => isAlmsMyTaskTabRoute(context, ["in_progress", "in-progress"]),
    element: () => <Mytaskalmspage initialTab={1} />,
  },
  {
    name: "ALMS My Task Rejected",
    match: (context) => isAlmsMyTaskTabRoute(context, ["rejected"]),
    element: () => <Mytaskalmspage initialTab={2} />,
  },
  {
    name: "ALMS My Task Sent Back",
    match: (context) => isAlmsMyTaskTabRoute(context, ["sent_back", "sent-back"]),
    element: () => <Mytaskalmspage initialTab={3} />,
  },
  {
    name: "ALMS My Task Approved",
    match: (context) => isAlmsMyTaskTabRoute(context, ["approved", "final_approved", "final-approved"]),
    element: () => <Mytaskalmspage initialTab={4} />,
  },
  {
    name: "ALMS My Task Po Generated",
    match: (context) => isAlmsMyTaskTabRoute(context, ["po_generated", "po-generated"]),
    element: () => <Mytaskalmspage initialTab={5} />,
  },
  {
    name: "My Task",
    match: (context) => isMyTaskRoute(context),
    element: () => <Mytaskalmspage initialTab={0} />,
  },

  // ── Requests ──
  {
    name: "Credit Request Page",
    match: (context) => isCreditRequestTaskRoute(context),
    element: () => <Credit_Request_page initialTab={0} />,
  },
  {
    name: "Capex Request Page",
    match: (context) => isCapexRequestTaskRoute(context),
    element: () => <Capex_Request_page initialTab={0} />,
  },
  {
    name: "Purchase Request Page",
    match: (context) => isPurchaseRequestTaskRoute(context),
    element: () => <Purchase_Request_page initialTab={0} />,
  },
  {
    name: "Credit Request Register",
    match: (context) => isCRListingReportRoute(context),
    element: () => <CreditRequestRegisterPage />,
  },
];

/* ─────────────────────────────────── PAMS ────────────────────────────────── */
const pamsRoutes: WorkspaceRoute[] = [
  // ── Reporting pages — MUST come BEFORE "PAMS Appraisal List" ──
  {
    name: "PAMS Appraisal Summary Report",
    match: ({ pathname }) => isPamsRoute(pathname) && isPamsAppraisalSummaryRoute(pathname),
    element: () => <EmployeeListingReport />,
  },
  {
    name: "PAMS Appraisal Division Summary Report",
    match: ({ pathname }) => isPamsRoute(pathname) && isPamsAppraisalDivisionSummaryRoute(pathname),
    element: () => <AppraisalDivisionSummaryReport />,
  },
  {
    name: "PAMS Bulk Appraisal",
    match: ({ pathname }) => isPamsRoute(pathname) && isPamsBulkAppraisalRoute(pathname),
    element: () => <KpiAssignmentPage />,
  },
  {
    name: "PAMS Appraisal List",
    match: (context) => {
      const compact = getPamsCompact(context);
      // Guard: never claim listing-summary URLs (they belong to reports above)
      if (
        compact.includes("appraisallisting") ||
        compact.includes("appraisallistingsummary") ||
        compact.includes("appraisalsummary")
      ) {
        return false;
      }
      return isPamsToken(
        context,
        "activityrequestappraisal",
        "activityrequestappraisals",
        "activityrequestappraiselist"
      );
    },
    element: () => <MyTaskPage initialTab={0} />,
  },

  // ── My Task (specific tabs first, then default) ──
  {
    name: "PAMS My Task Pending",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase();
      return isPamsRoute(pathname) && normalized.includes("/appraisal/pending");
    },
    element: () => <MyTaskPage initialTab={0} />,
  },
  {
    name: "PAMS My Task In Progress",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase();
      return isPamsRoute(pathname) &&
        (normalized.includes("/appraisal/in_progress") ||
          normalized.includes("/appraisal/in-progress"));
    },
    element: () => <MyTaskPage initialTab={1} />,
  },
  {
    name: "PAMS My Task Rejected",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase();
      return isPamsRoute(pathname) && normalized.includes("/appraisal/rejected");
    },
    element: () => <MyTaskPage initialTab={2} />,
  },
  {
    name: "PAMS My Task Sent Back",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase();
      return isPamsRoute(pathname) &&
        (normalized.includes("/appraisal/sent_back") ||
          normalized.includes("/appraisal/sent-back"));
    },
    element: () => <MyTaskPage initialTab={3} />,
  },
  {
    name: "PAMS My Task Closed",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase();
      return isPamsRoute(pathname) && normalized.includes("/appraisal/closed");
    },
    element: () => <MyTaskPage initialTab={4} />,
  },
  {
    name: "PAMS My Task",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase();
      return isPamsRoute(pathname) &&
        normalized.includes("/appraisal") &&
        !normalized.includes("/view/") &&
        !normalized.includes("/edit/") &&
        !normalized.includes("/pending") &&
        !normalized.includes("/in_progress") &&
        !normalized.includes("/rejected") &&
        !normalized.includes("/sent_back") &&
        !normalized.includes("/closed");
    },
    element: () => <MyTaskPage initialTab={0} />,
  },

  // ── Appraisal View/Edit ──
  {
    name: "PAMS Appraisal Tabs View",
    match: ({ pathname }) => {
      const normalized = pathname.toLowerCase();
      return isPamsRoute(pathname) &&
        (normalized.includes("/appraisal/view/") ||
          normalized.includes("/appraisal/edit/") ||
          (normalized.includes("/view/") && normalized.includes("employee_code")));
    },
    element: () => <AppraisalViewTabsPage />,
  },
  {
    name: "PAMS Appraisal Tabs View (extended match)",
    match: ({ pathname }) => {
      const normalized = decodeRouteText(pathname).toLowerCase().replace(/\/+$/, "");
      const compact = normalized.replace(/[^a-z0-9]/g, "");

      const isViewOrEdit =
        normalized.includes("/appraisal/view/") ||
        normalized.includes("/appraisal/edit/") ||
        /\/appraisal\/(view|edit)(\/|$)/.test(normalized) ||
        /\/appraisal\/(view|edit)\//.test(normalized) ||
        compact.includes("appraisalview") ||
        compact.includes("appraisaledit");
      const isViewOrEdit =
        normalized.includes("/appraisal/view/") ||
        normalized.includes("/appraisal/edit/") ||
        /\/appraisal\/(view|edit)(\/|$)/.test(normalized) ||
        /\/appraisal\/(view|edit)\//.test(normalized) ||
        compact.includes("appraisalview") ||
        compact.includes("appraisaledit");

      const isPamsContext =
        normalized.includes("/pams/") ||
        normalized.includes("/ems/") ||
        normalized.includes("appraisal");
      const isPamsContext =
        normalized.includes("/pams/") ||
        normalized.includes("/ems/") ||
        normalized.includes("appraisal");

      return isPamsContext && isViewOrEdit;
    },
    element: () => <AppraisalViewTabsPage />,
  },
      return isPamsContext && isViewOrEdit;
    },
    element: () => <AppraisalViewTabsPage />,
  },

  // ── KPI / assignment (compact-token matching) ──
  {
    name: "PAMS Department Assignment",
    match: (context) => isPamsToken(context, "kpiassignment", "departmentkpi", "deptkpi"),
    element: () => <KpiAssignmentPage />,
  },
  {
    name: "PAMS KPI Item (token match)",
    match: (context) => isPamsToken(context, "kpiactivity", "kpiitem"),
    element: () => <KpiItemPage />,
  },
  {
    name: "PAMS KPI Acceptance",
    match: (context) => isPamsToken(context, "kpiacceptance", "kpiacceptences"),
    element: () => <KpiAcceptancePage />,
  },

  // ── Masters (Period Setup must stay BEFORE "PAMS Master") ──
  {
    name: "PAMS Period Setup",
    match: ({ pathname, activeApp }) => {
      if (!isPamsRoute(pathname)) return false;
      const context = { pathname, activeApp };
      const normalized = getPamsMatchText(context);
      const compact = normalized.replace(/[^a-z0-9]/g, "");
      return (
        normalized.includes("/period_setup") ||
        normalized.includes("/period-setup") ||
        normalized.includes("appraisal_period_setup") ||
        normalized.includes("appraisalperiodsetup") ||
        compact.includes("periodsetup")
      );
    },
    element: () => (
      <PamsMasterPage
        config={pamsMasterConfigs.period}
        hideRefresh={true}
        headerActions={<PeriodProcessButton />}
      />
    ),
  },
  {
    name: "PAMS Master",
    match: (context) => Boolean(getPamsMasterConfig(context)),
    element: (context) => <PamsMasterPage config={getPamsMasterConfig(context)!} />,
  },
  {
    name: "Appraisal Weightage Master",
    match: ({ pathname }) => isPamsRoute(pathname) && isPamsAppraisalWeightageRoute(pathname),
    element: () => <AppraisalWeightageMaster />,
  },
];

/* ─────────────────────────── Purchase & Sales (IMS) ──────────────────────── */
const purchaseSalesRoutes: WorkspaceRoute[] = [
  // ── Masters ──
  {
    name: "Purchase Sales Product Group",
    match: ({ pathname }) => pathname.toLowerCase().includes("/ims/purchase_sales/masters/product_group"),
    element: () => <MseProdGroup />,
  },
  {
    name: "Purchase Sales Product Brand",
    match: ({ pathname }) => pathname.toLowerCase().includes("/ims/purchase_sales/masters/product_brand"),
    element: () => <ProductBrandPage />,
  },
  {
    name: "Purchase Sales Product",
    match: ({ pathname }) => isProductRoute(pathname),
    element: () => <ProductPurchaseSales />,
  },
  // {
  //   name: "Purchase Sales Product Type",
  //   match: ({ pathname }) => isProductTypeRoute(pathname),
  //   element: () => <ProductTypePage />,
  // },
  {
    name: "Purchase Sales Product Category",
    match: ({ pathname }) => isProductCategoryRoute(pathname),
    element: () => <ProductCategoryPage />,
  },
  {
    name: "Purchase Sales Zone Master",
    match: ({ pathname }) => isZoneMasterRoute(pathname),
    element: () => <ZoneMasterPage />,
  },
  {
    name: "Expense Master",
    match: ({ pathname }) => isExpenseMasterRoute(pathname),
    element: () => <ExpenseMasterPage />,
  },
  {
    name: "Product BOM",
    match: ({ pathname }) => isProductBomRoute(pathname),
    element: () => <PS_ProductBomPage />,
  },
  {
    name: "Purchase Sale Setup",
    match: ({ pathname }) => isPurchaseSaleSetupRoute(pathname),
    element: () => <PurchaseSaleSetupPage />,
  },

  // ── Purchase ──
  {
    name: "Quotation Comparison",
    match: ({ pathname }) => pathname.toLowerCase().includes("purchase_sales/purchase/quotation_comparison"),
    element: () => <QuotationComparisonPage />,
  },
  {
    name: "Purchase Order Setup",
    match: ({ pathname }) => isPurchaseSalesSetupRoute(pathname),
    element: () => <PurchaseOrderPage onClose={notImplemented} />,
  },
  {
    name: "Purchase Invoice Setup",
    match: ({ pathname }) => isPurchaseInvoiceSetupRoute(pathname),
    element: () => <PurchaseInvoicePage onClose={notImplemented} />,
  },
  {
    name: "Purchase Quotation Setup",
    match: ({ pathname }) => isPurchaseQuotationSetupRoute(pathname),
    element: () => <PurchaseQuotationPage onClose={notImplemented} />,
  },
  {
    name: "Purchase GRN Setup",
    match: ({ pathname }) => isPurchaseGRNSetupRoute(pathname),
    element: () => <PurchaseGRNPage onClose={notImplemented} />,
  },
  {
    name: "Purchase Return Setup",
    match: ({ pathname }) => isPurchaseReturnSetupRoute(pathname),
    element: () => <PurchaseReturnPage onClose={notImplemented} />,
  },

  // ── Production ──
  {
    name: "Production Job Order Setup",
    match: ({ pathname }) => isPProductionJoborderSetupRoute(pathname),
    element: () => <ProductionJobOrderPage onClose={notImplemented} />,
  },
  {
    name: "Material Return Setup",
    match: ({ pathname }) => isMaterialReturnSetupRoute(pathname),
    element: () => <MateriaLReturnPage onClose={notImplemented} />,
  },
  {
    name: "Material Issues Setup",
    match: ({ pathname }) => isMaterialIssuesSetupRoute(pathname),
    element: () => <MaterialIssuesPage onClose={notImplemented} />,
  },
  {
    name: "Job Production Order",
    match: ({ pathname }) => isJobProductionSetupRoute(pathname),
    element: () => <JobProductionOrderPage />,
  },

  // ── Sales ──
  {
    name: "Sales Invoice Setup",
    match: ({ pathname }) => isSalesInvoiceSetupRoute(pathname),
    element: () => <SalesInvoicePage onClose={notImplemented} />,
  },
  {
    name: "Sales Return Setup",
    match: ({ pathname }) => isSalesReturnSetupRoute(pathname),
    element: () => <SalesReturnPage onClose={notImplemented} />,
  },
  {
    name: "Sales Order Setup",
    match: ({ pathname }) => isSalesorderSetupRoute(pathname),
    element: () => <SalesOrderPage onClose={notImplemented} />,
  },
  {
    name: "Sales DN Setup",
    match: ({ pathname }) => isSalesDNSetupRoute(pathname),
    element: () => <SalesDNPage onClose={notImplemented} />,
  },

  // ── Inventory ──
  {
    name: "Inventory Stock Transfer Setup",
    match: ({ pathname }) => isStocksTransferSetupRoute(pathname),
    element: () => <StocksTransferPage onClose={notImplemented} />,
  },
  {
    name: "Inventory Stock Adjustment Setup",
    match: ({ pathname }) => isStocksAdjectmentSetupRoute(pathname),
    element: () => <StocksAdjectmentPage onClose={notImplemented} />,
  },
  {
    name: "Purchase Sales Stock Inquiry",
    match: ({ pathname }) => isStockInquiryRoute(pathname),
    element: () => <StockInquiryPage />,
  },

  // ── Reports ──
  {
    name: "Pending Purchase Order Report",
    match: ({ pathname }) => isPendingPurchaseOrderRoute(pathname),
    element: () => <PS_PendingPurchaseOrderReport />,
  },
  {
    name: "PurchaseSales Stock Reports",
    match: ({ pathname }) => isStockReportsRoute(pathname),
    element: () => <StockReportPage />,
  },
  {
    name: "Purchase Request Register (old) Report",
    match: ({ pathname }) => isPurchaseRequestRegisterOldRoute(pathname),
    element: () => <PrRegisterOldPage />,
  },
  {
    name: "Profit & Loss Summary Report",
    match: ({ pathname }) => isProfitLossSummaryRoute(pathname),
    element: () => <PLSummaryPage />,
  },
  {
    name: "PO Order Register Report",
    match: ({ pathname }) => isPoOrderRegisterRoute(pathname),
    element: () => <PoOrderRegisterPage />,
  },
  {
    name: "PQ Register Report",
    match: ({ pathname }) => isPqOrderRegisterRoute(pathname),
    element: () => <PurchaseQuotationListing />,
  },
  {
    name: "Sales DN Register Report",
    match: ({ pathname }) => isSalesDNListingRoute(pathname),
    element: () => <SalesDnListing />,
  },
  {
    name: "Sales Order Register Report",
    match: ({ pathname }) => isSalesOrderListingRoute(pathname),
    element: () => <SalesOrderListing />,
  },
  {
    name: "PI Register Report",
    match: ({ pathname }) => isPIRegisterRoute(pathname),
    element: () => <PurchaseInvoiceListing />,
  },
  {
    name: "Purchase GRN Register Report",
    match: ({ pathname }) => isPurchaseGrnRegisterRoute(pathname),
    element: () => <PurchaseGrnListing />,
  },

  // ── Dashboard ──
  {
    name: "Purchase Request Dashboard",
    match: ({ pathname }) => isPnSRoute(pathname),
    element: () => <PurchaseSalesDashboardWrapper />,
  },
];

/* ───────────────────────── Application Progress / Oxmaint ────────────────── */
// NOTE: "Oxmaint" has broad token matching (assetinventory / assettype / siteproject / status),
// so it must stay AFTER the more specific groups above and BEFORE hrPayComponentRoutes.
const applicationRoutes: WorkspaceRoute[] = [
  {
    name: "Application Progress",
    match: (context) => isApplicationProgressRoute(context),
    element: () => <ApplicationProgressPage />,
  },
  {
    name: "Oxmaint",
    match: (context) => isOxMaintRoute(context),
    element: (context) => getOxMaintElement(context),
  },
];

/* ──────────── HR (part 2: pay components, forms, masters, late reports) ──────────── */
const hrPayComponentRoutes: WorkspaceRoute[] = [
  // ── Pay components ──
  {
    name: "HR Employee Pay Units",
    match: (context) => isHrRoute(context) && isHrEmployeePayUnitsRoute(context),
    element: () => <HrEmployeePayUnits />,
  },
  {
    name: "HR Pay Units",
    match: (context) =>
      !context.pathname.toLowerCase().includes("/hcm/hr/masters/gm/") &&
      isHrRoute(context) &&
      isHrPayUnitsRoute(context),
    element: () => <PayUnitsPage />,
  },
  {
    name: "HR Pay Units Dependant",
    match: (context) => isHrRoute(context) && isHrPayUnitsDependantRoute(context),
    element: () => <PayUnitDependentPage />,
  },
  {
    name: "HR Grade Pay Unit",
    match: (context) => isHrRoute(context) && isHrGradePayUnitRoute(context),
    element: () => <GradePayUnitPage />,
  },
  {
    name: "HR Payroll Account Setup",
    match: (context) => isHrRoute(context) && isHrPayrollAccountSetupRoute(context),
    element: () => <PayrollAccountSetupPage />,
  },
  {
    name: "HR Accrual Type",
    match: (context) => isHrRoute(context) && isHrAccrualTypeRoute(context),
    element: () => <AccrualTypePage />,
  },
  {
    name: "HR Attendance Types",
    match: (context) => isHrRoute(context) && isHrAttendanceTypesRoute(context),
    element: () => <AttendanceTypesPage />,
  },
  {
    name: "HR Payroll Process",
    match: (context) => isHrRoute(context) && isHrPayrollProcessRoute(context),
    element: () => <PayrollProcessingPage />,
  },
  {
    name: "HR Leave Cancel",
    match: (context) => isHrRoute(context) && isHrLeaveCancelRoute(context),
    element: () => <HrLeaveCancelPage />,
  },

  // ── Memos, recruitment, forms ──
  {
    name: "HR Warning Letter",
    match: (context) => isHrRoute(context) && isHrMemosAndFormsWarningLetterRoute(context),
    element: () => <SalaryAdvancePage />,
  },
  {
    name: "HR Applicant Info",
    match: (context) => isHrRoute(context) && isHrApplicantInfoRoute(context),
    element: () => <ApplicantInfoPage />,
  },
  {
    name: "HR Continuous Auto Memo",
    match: (context) => isHrRoute(context) && isHrContinuousAutoMemoRoute(context),
    element: () => <ContinuousAutoMemoPage />,
  },
  {
    name: "HR Interview Evaluation",
    match: (context) => isHrRoute(context) && isHrInterviewEvalRoute(context),
    element: () => <InterviewEvalPage />,
  },
  {
    name: "HR Training Feedback",
    match: (context) => isHrRoute(context) && isHrTrainingFeedbackRoute(context),
    element: () => <TrainingFeedbackPage />,
  },
  {
    name: "HR Joining",
    match: (context) => isHrRoute(context) && isHrJoiningRoute(context),
    element: () => <HrJoiningPage />,
  },
  {
    name: "HR Review Manpower Requisition Form",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/forms/review_confirm_form"),
    element: () => <HrManpowerPage />,
  },
  {
    name: "HR Manpower Requisition",
    match: ({ pathname }) => pathname.toLowerCase().includes("/hcm/hr/transactions/memo_and_forms/manpower_requisition"),
    element: () => <ManReqMasterPage />,
  },

  // ── Employee details ──
  {
    name: "HR Employee Education",
    match: (context) => isHrRoute(context) && isHrEmpEducationRoute(context),
    element: () => <HrEmpEducationPage />,
  },
  {
    name: "Employee Information",
    match: (context) => isHrRoute(context) && isHrEmployeeInformationRoute(context),
    element: () => <KpiEmployeeInformationPage />,
  },
  {
    name: "HR Employee Language Skills",
    match: ({ pathname }) => isHrEmpLanguageSkillRoute(pathname),
    element: () => <HrEmpLanguagePage />,
  },
  {
    name: "Employee Dependants",
    match: ({ pathname }) => isHrEmpDependantsRoute(pathname),
    element: () => <HrEmpDependantsPage />,
  },
  {
    name: "Vacation Settlement",
    match: ({ pathname }) => isVacationSettlementRoute(pathname),
    element: () => <VacationSettlementPage />,
  },

  // ── Leave setup / separation ──
  {
    name: "HR Leave Types",
    match: ({ pathname }) => isHrLeaveTypeRoute(pathname),
    element: () => <LeaveTypesPage />,
  },
  {
    name: "HR Holiday Calendar",
    match: ({ pathname }) => isHrHolidayCalendarRoute(pathname),
    element: () => <HolidayCalendarPage />,
  },
  {
    name: "HR Separation Initiation",
    match: ({ pathname }) => isHrSeparationInitiationRoute(pathname),
    element: () => <SeparationInitiationPage />,
  },
  {
    name: "HR Separation Confirmation",
    match: ({ pathname }) => isHrSeparationConfirmationRoute(pathname),
    element: () => <SeparationConfirmationPage />,
  },

  // ── Generic HR masters (keep after the specific routes above) ──
  {
    name: "HR Category Master",
    match: (context) =>
      !context.pathname.toLowerCase().includes("/hcm/hr/masters/gm/") &&
      isHrRoute(context) &&
      isHrCategoryMasterRoute(context),
    element: () => <HrMasterPage config={hrMasterConfigs.categorymaster} />,
  },
  {
    name: "HR Master",
    match: (context) => Boolean(getHrMasterConfig(context)),
    element: (context) => <HrMasterPage config={getHrMasterConfig(context)!} />,
  },

  // ── Late-registered HR reports ──
  {
    name: "Employee Assessment Report",
    match: ({ pathname }) => isEmployeeAssessmentReportRoute(pathname),
    element: () => <EmployeeAssessmentReportPage />,
  },
  {
    name: "Employee Ticket Eligibility",
    match: ({ pathname }) => isEmployeeTicketEligibilityRoute(pathname),
    element: () => <EmployeeTicketEligibilityPage />,
  },
  {
    name: "Employees Salary Not Processed",
    match: ({ pathname }) => isEmployeeSalaryNotProcessedRoute(pathname),
    element: () => <EmployeeSalaryNotProcessedPage />,
  },
  {
    name: "Yearly Leave Balance",
    match: ({ pathname }) => isYearlyLeaveBalanceRoute(pathname),
    element: () => <YearlyLeaveBalancePage />,
  },
  {
    name: "Leave Resumption Report",
    match: ({ pathname }) => isLeaveResumptionRoute(pathname),
    element: () => <LeaveResumptionPage />,
  },
  {
    name: "Vacation Separation Details",
    match: ({ pathname }) => isVacationSeparationDeatilsRoute(pathname),
    element: () => <VacationSeparationReportPage />,
  },
  {
    name: "Monthly Salary Summary",
    match: ({ pathname }) => isMonthlySummarySalaryRoute(pathname),
    element: () => <MonthlySalarySummaryPage />,
  },
  {
    name: "Employee Address List",
    match: ({ pathname }) => isEmployeeAddressListRoute(pathname),
    element: () => <EmployeeAddressListPage />,
  },
];

/* ============================================================================
 * MASTER ROUTE LIST
 * ----------------------------------------------------------------------------
 * ORDER MATTERS — first match wins. Keep this order unless you know the
 * matchers of the groups involved don't overlap.
 * ========================================================================== */
export const workspaceRoutes: WorkspaceRoute[] = [
  ...pamsPriorityRoutes,
  ...tmsRoutes,
  ...hrRoutes,
  ...securityRoutes,
  ...mmsRoutes,
  ...smsRoutes,
  ...vendorRoutes,
  ...financeRoutes,
  ...wmsRoutes,
  ...freightRoutes,
  ...almsRoutes,
  ...pamsRoutes,
  ...purchaseSalesRoutes,
  ...applicationRoutes,
  ...hrPayComponentRoutes,
];

/* ============================================================================
 * HELPERS
 * ========================================================================== */

/* ───────────────────────────── Shared helpers ───────────────────────────── */

function decodeRouteText(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function collectMenuLeaves(nodes: MenuNode[]) {
  const leaves: MenuNode[] = [];
  const walk = (items: MenuNode[]) => {
    items.forEach((item) => {
      if (item.type === "item" || item.url_path) leaves.push(item);
      if (item.children?.length) walk(item.children);
    });
  };
  walk(nodes);
  return leaves;
}

function getActiveLeaf(context: WorkspaceRouteContext) {
  if (context.activeMenu) return context.activeMenu;
  const pathname = decodeRouteText(context.pathname).toLowerCase();
  const leaves = collectMenuLeaves(context.activeApp?.children || []);
  return leaves.find((leaf) => {
    const path = decodeRouteText((leaf.url_path || "").replace(/^\/+/, "")).toLowerCase();
    return path && pathname.includes(path);
  });
}

function buildRouteMatchText(pathname: string, activeApp?: MenuNode, activeLeaf?: MenuNode) {
  return [
    pathname,
    activeApp?.title,
    activeApp?.url_path,
    activeApp?.component_name,
    activeApp?.componentName,
    activeLeaf?.title,
    activeLeaf?.url_path,
    activeLeaf?.component_name,
    activeLeaf?.componentName,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function getGenericMatchText(context: WorkspaceRouteContext) {
  const pathname = context.pathname.toLowerCase();
  const activeLeaf = getActiveLeaf(context);
  return buildRouteMatchText(pathname, context.activeApp, activeLeaf);
}

function getWorkspaceRouteKey(context: WorkspaceRouteContext) {
  const activeLeaf = getActiveLeaf(context);
  const leafRecord = (activeLeaf || {}) as Record<string, unknown>;
  const appRecord = (context.activeApp || {}) as Record<string, unknown>;
  return [
    context.pathname.toLowerCase(),
    String(leafRecord.menu_id || leafRecord.MENU_ID || leafRecord.menu_code || leafRecord.MENU_CODE || leafRecord.route || leafRecord.path || leafRecord.name || ""),
    String(appRecord.app_code || appRecord.APP_CODE || appRecord.name || ""),
  ].join("|");
}

/* ───────────────────────────── PAMS helpers ───────────────────────────── */

function isPamsDashboardRoute(pathname: string) {
  const normalized = pathname.toLowerCase().trim().replace(/\/+$/, "");
  return normalized === "/workspace/ems/ems";
}

function isPamsRoute(pathname: string) {
  return pathname.toLowerCase().includes("/hcm/");
}

function getPamsMatchText(context: WorkspaceRouteContext) {
  const pathname = context.pathname.toLowerCase();
  const activeLeaf = getActiveLeaf(context);
  return buildRouteMatchText(pathname, context.activeApp, activeLeaf);
}

function getPamsCompact(context: WorkspaceRouteContext): string {
  return getPamsMatchText(context).replace(/[^a-z0-9]/g, "");
}

function isPamsToken(context: WorkspaceRouteContext, ...tokens: string[]): boolean {
  if (!isPamsRoute(context.pathname)) return false;
  const compact = getPamsCompact(context);
  return tokens.some((token) => compact.includes(token.replace(/[^a-z0-9]/g, "")));
}

function isPamsBulkAppraisalRoute(pathname: string) {
  const normalized = pathname.toLowerCase().replace(/\/+$/, "");
  return normalized.endsWith("/pams/masters/gm/kpi") || normalized.includes("/bulk");
}

function isPamsKpiGroupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/kpi_groups");
}

function isPamsKpiItemRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/kpi_activity");
}

function isPamsAppraisalSummaryRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/employee_listing") ||
    normalized.includes("/employee-listing") ||
    normalized.includes("/appraisal_listing_summary") ||
    normalized.includes("/appraisal-listing-summary") ||
    compact.includes("appraisallistingsummary")
  );
}

function isPamsAppraisalDivisionSummaryRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/appraisal_listing") ||
    normalized.includes("/appraisal-listing");
}

function isPamsAppraisalWeightageRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/appraisal_weightage");
}

function getPamsMasterConfig(context: WorkspaceRouteContext) {
  if (!isPamsRoute(context.pathname)) return null;
  const normalized = getPamsMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  const matches = Object.values(pamsMasterConfigs)
    .flatMap((config) => config.routeKeys.map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  return matches.find(({ key }) => {
    const keyCompact = key.replace(/[^a-z0-9]/g, "");
    return normalized.includes(`/${key}`) || normalized.includes(`/${key.replace(/_/g, "-")}`) || normalized.includes(key) || compact.includes(keyCompact);
  })?.config || null;
}

/* ───────────────────────────── HR helpers ───────────────────────────── */

function getHrMatchText(context: WorkspaceRouteContext) {
  const pathname = decodeRouteText(context.pathname).toLowerCase();
  const activeLeaf = getActiveLeaf(context);
  return buildRouteMatchText(pathname, context.activeApp, activeLeaf);
}

function isHrRoute(context: WorkspaceRouteContext) {
  const matchText = getHrMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return (
    matchText.includes("/hr/") ||
    matchText.includes("/hcm/") ||
    matchText.includes("/ems/") ||
    matchText.includes(" hr ") ||
    matchText.includes(" hcm ") ||
    matchText.includes(" ems ") ||
    matchText.includes("human") ||
    matchText.includes("employee management") ||
    compact.includes("employeemanagement") ||
    compact.includes("humancapitalmanagement")
  );
}

function getHrMasterConfig(context: WorkspaceRouteContext) {
  const matchText = getHrMatchText(context);
  if (!isHrRoute(context)) return null;
  const path = context.pathname.toLowerCase();
  // Listing pages are disabled; only Leave Type is enabled under /masters/gm/
  if (path.includes("/hcm/hr/masters/gm/") && !path.includes("/masters/gm/leavetype")) return null;
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  const matches = Object.values(hrMasterConfigs)
    .flatMap((config) => (config.routeKeys || [config.master]).map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  return matches.find(({ key }) => {
    const keyCompact = key.replace(/[^a-z0-9]/g, "");
    return matchText.includes(`/${key}`) || matchText.includes(`/${key.replace(/_/g, "-")}`) || matchText.includes(key) || compact.includes(keyCompact);
  })?.config || null;
}

function isLeaveFlowRoute(context: WorkspaceRouteContext, key: LeaveFlowKey) {
  if (!isHrRoute(context)) return false;
  const config = leaveFlowConfigList.find((item) => item.key === key);
  if (!config) return false;
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return config.routeTokens.some((token) => compact.includes(token));
}

function isHrJoiningRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("hrjoining") ||
    compact.includes("joiningform") ||
    compact.includes("hrjoin") ||
    normalized.includes("hr_joining") ||
    normalized.includes("joining_form") ||
    normalized.includes("cam_join")
  );
}

function isHrEmployeeInformationRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("employeeinformation") ||
    normalized.includes("employee_information") ||
    normalized.includes("employee-information")
  );
}

function isHrEmpEducationRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("empeducation") ||
    compact.includes("educationqualification") ||
    normalized.includes("emp_education") ||
    normalized.includes("educational_qualification") ||
    normalized.includes("education_qualification")
  );
}

function isHrManpowerRequisitionRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("manpowerrequisition") ||
    compact.includes("confirmationreview") ||
    normalized.includes("manpower_requisition") ||
    normalized.includes("manpower-requisition") ||
    normalized.includes("confirmation_review")
  );
}

function isHrContinuousAutoMemoRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("continousautomemo") ||
    normalized.includes("continous_auto_memo")
  );
}

function isHrApplicantInfoRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("applicantinfo") ||
    compact.includes("applicantinformation") ||
    normalized.includes("applicant_info") ||
    normalized.includes("applicant-info")
  );
}

function isHrInterviewEvalRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("intervieweval") ||
    compact.includes("interviewevaluation") ||
    normalized.includes("interview_eval") ||
    normalized.includes("int_eval")
  );
}

function isHrLeaveSlapRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("leaveslap") || compact.includes("LeaveSlap");
}

function isHrTravelFareRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("TravelFare") || compact.includes("travelfare");
}

function isHrPayrollProcessRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("payrollprocessing") || compact.includes("payrollprocess") || compact.includes("payrollprocesspage");
}

function isHrPayUnitsRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return (compact.includes("payunits") || compact.includes("payunit")) && !compact.includes("depend") && !compact.includes("grade") && !compact.includes("payrollaccountsetup") && !compact.includes("accrualtype") && !compact.includes("attendancetypes") && !compact.includes("leaveslap") && !compact.includes("travelfare");
}

function isHrPayUnitsDependantRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("payunitsdependant") || compact.includes("payunitdependant") || compact.includes("payunitsdependent") || compact.includes("payunitdependent");
}

function isHrGradePayUnitRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("gradepayunit") || compact.includes("gradepayunits");
}

function isHrPayrollAccountSetupRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("payrollaccountsetup") || compact.includes("payrollaccountssetup") || compact.includes("payrollacsetup");
}

function isHrAccrualTypeRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("accrualtype") || compact.includes("accrualtypes");
}

function isHrAttendanceTypesRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("attendancetypes") || compact.includes("attendance_type");
}

function isHrLeaveCancelRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("leavecancel") || compact.includes("leavecancellation") || compact.includes("pgleaveflowcancel");
}

function isHrEmployeePayslipRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return (
    !compact.includes("employeepayslipview") &&
    !compact.includes("viewpayslipreport") &&
    (compact.includes("employeepayslip") || compact.includes("hrpayslips") || compact.includes("payslip"))
  );
}

function isHrEmployeePayslipViewRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("employeepayslipview") || compact.includes("viewpayslipreport");
}

function isHrLeaveRegisterRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("leaveregister") || compact.includes("hremployeeregistermainpage");
}

function isHrLeaveResumptionRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("leaveresumption") || compact.includes("hrleaveresumptionmainpage");
}

function isEmployeeWorkspaceRoute(pathname: string) {
  return /\/hcm\/hr\/employee\/employee_master\/[^/]+/i.test(decodeRouteText(pathname));
}

function isHrEmployeeProfileRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("employeeprofile") || compact.includes("employeemaster") || compact.includes("hremployeeprofile");
}

function isHrEmployeeTransferRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("employeetransfer") || compact.includes("employeetransfers") || compact.includes("hremployeetransfer");
}

function isHrVisaLabourCardCancelRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("visaandlabourcardcancel") ||
    compact.includes("visalabourcardcancel") ||
    compact.includes("labourcardcancel") ||
    compact.includes("labourvisacancel")
  );
}

function isHrMemosAndFormsWarningLetterRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  return (
    (normalized.includes("memos") || normalized.includes("memo_and_forms") || normalized.includes("memo-and-forms") || normalized.includes("memosandforms") || normalized.includes("memo and forms")) &&
    (normalized.includes("forms") || normalized.includes("memo_and_forms") || normalized.includes("memo-and-forms") || normalized.includes("memo and forms")) &&
    (normalized.includes("warning letter") || normalized.includes("warning-letter") || normalized.includes("warning_letter") || normalized.includes("warning"))
  );
}

function isHrTrainingFeedbackRoute(context: WorkspaceRouteContext) {
  const normalized = getHrMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("trainingfeedback") ||
    normalized.includes("training_feedback") ||
    normalized.includes("training-feedback")
  );
}

function isHrEmployeePayUnitsRoute(context: WorkspaceRouteContext) {
  const compact = getHrMatchText(context).replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("employeepayunits") ||
    compact.includes("employee_payunits")
  );
}

function isHrAccuralAccountSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/hcm/hcm/pay%20components/accrual%20account%20setup");
}

function isHrLeaveTypeRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  return (
    normalized.includes("/hcm/hcm/pay components/leave_types") ||
    normalized.includes("/hcm/hcm/pay%20components/leave_types")
  );
}

function isHrHolidayCalendarRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hr/general_master/source/holiday_calendar") ||
    normalized.includes("/hcm/hr/general%20master/source/holiday_calendar") ||
    compact.includes("generalmastersourceholidaycalendar") ||
    compact.includes("holidaycalendar")
  );
}

function isHrSeparationConfirmationRoute(pathname: string) {
  const compact = decodeRouteText(pathname).toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("separationconfirmation") ||
    compact.includes("seprationconfirmation") // menu url has this typo
  );
}

function isHrSeparationInitiationRoute(pathname: string) {
  const compact = decodeRouteText(pathname).toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("separationinitiation") ||
    compact.includes("seprationinitiation") // menu url has this typo
  );
}

function isHrEmpLanguageSkillRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  return (
    normalized.includes("/hcm/hcm/employee/language_skills") ||
    normalized.includes("/hcm/hcm/employee/language%20skills")
  );
}
function isHrEmpLanguageSkillRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  return (
    normalized.includes("/hcm/hcm/employee/language_skills") ||
    normalized.includes("/hcm/hcm/employee/language%20skills")
  );
}

function isHrEmpDependantsRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  return (
    normalized.includes("/hcm/hcm/employee/employee_dependants") ||
    normalized.includes("/hcm/hcm/employee/employee%20dependants")
  );
}
function isHrEmpDependantsRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  return (
    normalized.includes("/hcm/hcm/employee/employee_dependants") ||
    normalized.includes("/hcm/hcm/employee/employee%20dependants")
  );
}

function isVacationSettlementRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  return (
    normalized.includes("/hcm/hcm/transactions/vacation_settlement") ||
    normalized.includes("/hcm/hcm/transactions/vacation%20settlement")
  );
}
function isVacationSettlementRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  return (
    normalized.includes("/hcm/hcm/transactions/vacation_settlement") ||
    normalized.includes("/hcm/hcm/transactions/vacation%20settlement")
  );
}

function isHrCategoryMasterRoute(context: WorkspaceRouteContext) {
  const normalized = decodeRouteText(context.pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/general master/category") ||
    normalized.includes("/hcm/hcm/general%20master/category") ||
    normalized.includes("/hcm/hr/general_master/category") ||
    compact.includes("generalmastercategory") ||
    compact.includes("categorymaster")
  );
}

function isHrSectionMasterRoute(context: WorkspaceRouteContext) {
  const normalized = decodeRouteText(context.pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/general master/section") ||
    normalized.includes("/hcm/hcm/general%20master/section") ||
    normalized.includes("/hcm/hcm/general-master/section") ||
    compact.includes("generalmastersection") ||
    compact.endsWith("section")
  );
}

function isHrFormalDesignationRoute(context: WorkspaceRouteContext) {
  const normalized = decodeRouteText(context.pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hr/general_master/formal_designation") ||
    normalized.includes("/hcm/hcm/general_master/formal_designation") ||
    normalized.includes("/hcm/hr/general_master/labour_designation") ||
    compact.includes("formald") ||
    compact.includes("labourdesg")
  );
}

/* ── HR report helpers ── */

function isHrAbsenceReportRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/absence report") ||
    normalized.includes("/hcm/hcm/reports/employee/absence%20report") ||
    normalized.includes("/hcm/hcm/reports/employee/absence_report") ||
    normalized.includes("/hcm/hcm/reports/employee/absence-report") ||
    compact.includes("employeeabsencereport")
  );
}

function isHrDocumentReportRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/document report") ||
    normalized.includes("/hcm/hcm/reports/employee/document%20report") ||
    normalized.includes("/hcm/hcm/reports/employee/document_report") ||
    normalized.includes("/hcm/hcm/reports/employee/document-report") ||
    compact.includes("employeedocumentreport")
  );
}

function isHrLabourCardExpiryRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/labour_card_expiry_listing") ||
    normalized.includes("/hcm/hcm/reports/employee/labour%20card%20expiry%20listing") ||
    normalized.includes("/hcm/hcm/reports/employee/labour-card-expiry-listing") ||
    normalized.includes("/hcm/hcm/reports/employee/labour_card_expiry") ||
    compact.includes("labourcardexpirylisting") ||
    compact.includes("labourcardexpiry")
  );
}

function isHrEmployeeHeadCountListRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/employee_head_count_list") ||
    normalized.includes("/hcm/hcm/reports/employee/employee%20head%20count%20list") ||
    normalized.includes("/hcm/hcm/reports/employee/employee-head-count-list") ||
    normalized.includes("/hcm/hcm/reports/employee/employee_head_count") ||
    compact.includes("employeeheadcountlist") ||
    compact.includes("employeeheadcount")
  );
}

function isHrSalaryRegisterRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/payroll/salary_register") ||
    normalized.includes("/hcm/hcm/reports/payroll/salary%20register") ||
    normalized.includes("/hcm/hcm/reports/payroll/salary-register") ||
    compact.includes("reportspayrollsalaryregister")
  );
}

function isHrVarianceReportRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/payroll/variance_report") ||
    normalized.includes("/hcm/hcm/reports/payroll/variance%20report") ||
    normalized.includes("/hcm/hcm/reports/payroll/variance-report") ||
    compact.includes("reportspayrollvariancereport")
  );
}

function isHrEmployeeDetailsRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/employee_details") ||
    normalized.includes("/hcm/hcm/reports/employee/employee-details") ||
    compact.includes("employee_details") ||
    compact.includes("employeedetails")
  );
}

function isHrEmployeeWiseCostRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/payroll/employee_wise_cost_report") ||
    normalized.includes("/hcm/hcm/reports/payroll/employee-wise-cost-report") ||
    compact.includes("employeewisecostreport")
  );
}

function isHrRetirementReportRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/retirement report") ||
    normalized.includes("/hcm/hcm/reports/employee/retirement%20report") ||
    normalized.includes("/hcm/hcm/reports/employee/retirement_report") ||
    normalized.includes("/hcm/hcm/reports/employee/retirement-report") ||
    compact.includes("employeeretirementreport")
  );
}

function isVisaExpiryListingRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("hr/reports/employee/visa_expiry_listing") ||
    normalized.includes("hr/reports/employee/visa-expiry-listing");
}

function isEmployeeAssessmentReportRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/employee assessment report") ||
    compact.includes("reportsemployeeemployeeassessmentreport") ||
    compact.includes("reportsemployeeemployeeassessment")
  );
}

function isVacationSeparationDeatilsRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/payroll/vacation-separation details") ||
    normalized.includes("/hcm/hcm/reports/payroll/vacation_separation_details") ||
    compact.includes("reportsemployeevacationseparationdetails")
  );
}

function isMonthlySummarySalaryRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/payroll/monthly salary summary") ||
    normalized.includes("/hcm/hcm/reports/payroll/monthlysalarysummary") ||
    compact.includes("reportsmonthlysalarysummary")
  );
}

function isEmployeeSalaryNotProcessedRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/payroll/employee-salary not processed") ||
    normalized.includes("/hcm/hcm/reports/payroll/employees-salary not processed") ||
    compact.includes("employeesalarynotprocessed") ||
    compact.includes("employeessalarynotprocessed")
  );
}

function isYearlyLeaveBalanceRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/leave/yearly leave balance") ||
    normalized.includes("/hcm/hcm/reports/leave/yearlyleavebalance") ||
    compact.includes("yearlyleavebalance")
  );
}

function isLeaveResumptionRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/leave/leave resumption report") ||
    normalized.includes("/hcm/hcm/reports/leave/leaveresumptionreport") ||
    compact.includes("leaveresumption")
  );
}

function isEmployeeTicketEligibilityRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/employee ticket eligibility") ||
    compact.includes("reportsemployeeticketeligibility")
  );
}

function isEmployeeAddressListRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/hcm/hcm/reports/employee/employee address list") ||
    compact.includes("reportsemployeeaddresslist")
  );
}

/* ───────────────────────────── Security helpers ───────────────────────────── */

function isFlowAssignmentRoute(pathname: string) {
  const normalized = decodeRouteText(pathname).toLowerCase();
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("/security/security/masters/general master/flow_assignment") ||
    normalized.includes("/security/security/masters/general%20master/flow_assignment") ||
    compact.includes("generalmasterflowassignment") ||
    compact.includes("flowassignment")
  );
}

function isSecurityContext({ pathname, activeApp }: WorkspaceRouteContext) {
  const normalized = pathname.toLowerCase();
  const appTitle = activeApp?.title?.toLowerCase() || "";
  return normalized.includes("/security") || normalized.includes("/secuity") || appTitle.includes("security") || appTitle.includes("secuity");
}

function getSecurityMatchText(context: WorkspaceRouteContext) {
  const pathname = context.pathname.toLowerCase();
  const leaves = collectMenuLeaves(context.activeApp?.children || []);
  const activeLeaf = leaves.find((leaf) => {
    const path = (leaf.url_path || "").replace(/^\/+/, "").toLowerCase();
    return path && pathname.includes(path);
  });
  return [pathname, activeLeaf?.title, activeLeaf?.url_path].filter(Boolean).join(" ").toLowerCase();
}

function getSecurityAssignmentConfig(context: WorkspaceRouteContext) {
  const normalized = getSecurityMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  if (!isSecurityContext(context)) return null;
  const matches = Object.values(securityAssignmentConfigs)
    .flatMap((config) => config.routeKeys.map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  return matches.find(({ key }) => {
    const keyCompact = key.replace(/[^a-z0-9]/g, "");
    return normalized.includes(`/${key}`) || normalized.includes(`/${key.replace(/_/g, "-")}`) || normalized.includes(key) || compact.includes(keyCompact);
  })?.config || null;
}

function getSecurityOperationMode(context: WorkspaceRouteContext) {
  if (!isSecurityContext(context)) return null;
  const normalized = getSecurityMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  const roleKeys = [
    "accessassignrole",
    "accessassignroll",
    "accesstorole",
    "accesstoroll",
    "assignaccessrole",
    "assignaccessroll",
    "assignaccesstorole",
    "assignaccesstoroll",
  ];
  const userKeys = ["accessassignuser", "accesstouser", "assignaccessuser", "assignaccesstouser"];
  if (roleKeys.some((key) => compact.includes(key))) return "role" as const;
  if (userKeys.some((key) => compact.includes(key))) return "user" as const;
  return null;
}

function getSecurityMasterConfig(context: WorkspaceRouteContext) {
  const normalized = getSecurityMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  if (!isSecurityContext(context)) return null;
  const matches = Object.values(securityMasterConfigs)
    .flatMap((config) => config.routeKeys.map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  return matches.find(({ key }) => {
    const keyCompact = key.replace(/[^a-z0-9]/g, "");
    return normalized.includes(`/${key}`) || normalized.includes(`/${key.replace(/_/g, "-")}`) || normalized.includes(key) || compact.includes(keyCompact);
  })?.config || null;
}

/* ───────────────────────────── SMS / Vendor / Oxmaint / App Progress helpers ───────────────────────────── */

function isVendorRoute(context: WorkspaceRouteContext) {
  return isVendorRouteText(getGenericMatchText(context));
}

function isSmsRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  return matchText.includes("/sms/") || matchText.includes(" sms ") || matchText.startsWith("sms ");
}

function getSmsMasterConfig(context: WorkspaceRouteContext) {
  if (!isSmsRoute(context)) return null;
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  const matches = Object.values(smsMasterConfigs)
    .flatMap((config) => config.routeKeys.map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  return matches.find(({ key }) => {
    const keyCompact = key.replace(/[^a-z0-9]/g, "");
    return matchText.includes(`/${key}`) || matchText.includes(`/${key.replace(/_/g, "-")}`) || matchText.includes(key) || compact.includes(keyCompact);
  })?.config || null;
}

function isApplicationProgressRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return (
    compact.includes("applicationprogress") ||
    compact.includes("appprogress") ||
    matchText.includes("app_progress") ||
    matchText.includes("application_progress")
  );
}

function isOxMaintRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return (
    matchText.includes("/oxmaint") ||
    compact.includes("oxmaint") ||
    compact.includes("assetinventory") ||
    compact.includes("assettype") ||
    compact.includes("siteproject") ||
    compact.includes("status")
  );
}

function getOxMaintElement(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("assettype")) return <OxSimpleMasterPage config={oxMaintMasterConfigs.assetType} />;
  if (compact.includes("siteproject")) return <OxSimpleMasterPage config={oxMaintMasterConfigs.siteProject} />;
  if (compact.includes("status")) return <OxSimpleMasterPage config={oxMaintMasterConfigs.status} />;
  return <OxMaintDashboard />;
}

/* ───────────────────────────── Finance helpers ───────────────────────────── */

function isBankMasterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/bank") &&
    !normalized.includes("bank_code") &&
    !normalized.includes("bank-code")
  );
}

function isAccountGroupBudgetRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/budget_a/c_group") ||
    normalized.includes("/finance/accounts/masters/budget_ac_group")
  );
}
function isAccountGroupBudgetRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/budget_a/c_group") ||
    normalized.includes("/finance/accounts/masters/budget_ac_group")
  );
}

function isAccountWiseBudgetRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/budget_a/c_wise") ||
    normalized.includes("/finance/accounts/masters/budget_a/c_group") ||
    normalized.includes("/finance/accounts/masters/budget_ac_group") ||
    normalized.includes("/finance/accounts/masters/budget_ac_wise") ||
    normalized.includes("/finance/accounts/masters/account-wise-budget")
  );
}
function isAccountWiseBudgetRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/budget_a/c_wise") ||
    normalized.includes("/finance/accounts/masters/budget_a/c_group") ||
    normalized.includes("/finance/accounts/masters/budget_ac_group") ||
    normalized.includes("/finance/accounts/masters/budget_ac_wise") ||
    normalized.includes("/finance/accounts/masters/account-wise-budget")
  );
}

function isBudgetVersionRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/accounts/masters/budget_version") || normalized.includes("/finance/accounts/masters/budget-version");
}

function isBudgetSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/budget/budget_allocation");
}

function isCompanyFinanceSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/finance/utilities/setup") ||
    normalized.includes("/finance/utilities/setup") ||
    normalized.includes("/finance/utilities/company_setup") ||
    normalized.includes("/finance/utilities/company-setup") ||
    normalized.includes("/finance/utilities/companysetup") ||
    normalized.includes("/finance/settings/company") ||
    normalized.includes("/finance/utilities/company")
  );
}
function isCompanyFinanceSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/finance/utilities/setup") ||
    normalized.includes("/finance/utilities/setup") ||
    normalized.includes("/finance/utilities/company_setup") ||
    normalized.includes("/finance/utilities/company-setup") ||
    normalized.includes("/finance/utilities/companysetup") ||
    normalized.includes("/finance/settings/company") ||
    normalized.includes("/finance/utilities/company")
  );
}

function isDocumentSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/documentsetup") ||
    normalized.includes("/finance/accounts/masters/document_setup") ||
    normalized.includes("/finance/accounts/masters/document-setup") ||
    normalized.includes("/finance/utilities/document_setup") ||
    normalized.includes("/finance/utilities/document-setup") ||
    normalized.includes("/finance/utilities/documentsetup")
  );
}

function isExpenseTypeRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/expensetype") ||
    normalized.includes("/finance/accounts/masters/expense_type") ||
    normalized.includes("/finance/accounts/masters/expense-type")
  );
}
function isExpenseTypeRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/expensetype") ||
    normalized.includes("/finance/accounts/masters/expense_type") ||
    normalized.includes("/finance/accounts/masters/expense-type")
  );
}

function isPLSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/pl_setup") ||
    normalized.includes("/finance/accounts/masters/pl-setup") ||
    normalized.includes("/finance/accounts/masters/p-l_setup") ||
    normalized.includes("/finance/utilities/pl_setup") ||
    normalized.includes("/finance/utilities/pl-setup") ||
    normalized.includes("/finance/utilities/p&l_setup") ||
    normalized.includes("/finance/utilities/p%26l_setup") ||
    normalized.includes("/finance/utilities/p-l_setup")
  );
}
function isPLSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/pl_setup") ||
    normalized.includes("/finance/accounts/masters/pl-setup") ||
    normalized.includes("/finance/accounts/masters/p-l_setup") ||
    normalized.includes("/finance/utilities/pl_setup") ||
    normalized.includes("/finance/utilities/pl-setup") ||
    normalized.includes("/finance/utilities/p&l_setup") ||
    normalized.includes("/finance/utilities/p%26l_setup") ||
    normalized.includes("/finance/utilities/p-l_setup")
  );
}

function isBankCodeSettingsRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/bank_code_setting") ||
    normalized.includes("/finance/accounts/masters/bank-code-setting") ||
    normalized.includes("/finance/accounts/masters/bank_code")
  );
}
function isBankCodeSettingsRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/bank_code_setting") ||
    normalized.includes("/finance/accounts/masters/bank-code-setting") ||
    normalized.includes("/finance/accounts/masters/bank_code")
  );
}

function isAccountTreeRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/a-c_tree") ||
    normalized.includes("/finance/accounts/masters/ac_tree") ||
    normalized.includes("/finance/accounts/masters/a/c_tree")
  );
}
function isAccountTreeRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/masters/a-c_tree") ||
    normalized.includes("/finance/accounts/masters/ac_tree") ||
    normalized.includes("/finance/accounts/masters/a/c_tree")
  );
}

function isTrialBalanceRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("trial_balance") ||
    normalized.includes("trial-balance") ||
    normalized.includes("trail_balance") ||
    normalized.includes("trail-balance")
  );
}

function isAccountReportRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/detailed_reports/ledger_basic") ||
    normalized.includes("/finance/accounts/reports/account-report/detailed-reports/ledger-basic") ||
    normalized.includes("/finance/accounts_report/detailed_reports/ledger")
  );
}
function isAccountReportRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/detailed_reports/ledger_basic") ||
    normalized.includes("/finance/accounts/reports/account-report/detailed-reports/ledger-basic") ||
    normalized.includes("/finance/accounts_report/detailed_reports/ledger")
  );
}

function isSalesRegisterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/detailed_reports/sales_register") ||
    normalized.includes("sales_register") ||
    normalized.includes("sales-register") ||
    normalized.includes("salesregister") ||
    normalized.includes("sales_list") ||
    normalized.includes("sales-list") ||
    normalized.includes("saleslist")
  );
}
function isSalesRegisterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/detailed_reports/sales_register") ||
    normalized.includes("sales_register") ||
    normalized.includes("sales-register") ||
    normalized.includes("salesregister") ||
    normalized.includes("sales_list") ||
    normalized.includes("sales-list") ||
    normalized.includes("saleslist")
  );
}

function isPurchaseRegisterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/detailed_reports/purchase_register") ||
    normalized.includes("purchase_register") ||
    normalized.includes("purchase-register") ||
    normalized.includes("purchaseregister") ||
    normalized.includes("purchase_list") ||
    normalized.includes("purchase-list") ||
    normalized.includes("purchaselist")
  );
}

function isDayBookRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/detailed_reports/day_book") ||
    normalized.includes("day_book") ||
    normalized.includes("day-book") ||
    normalized.includes("daybook")
  );
}
function isDayBookRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/detailed_reports/day_book") ||
    normalized.includes("day_book") ||
    normalized.includes("day-book") ||
    normalized.includes("daybook")
  );
}

function isTransactionListingRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/transaction_reports") ||
    normalized.includes("/finance/reports/gm/") ||
    normalized.includes("/finance/masters/gm/journal") ||
    normalized.includes("/finance/masters/gm/cash_receipt")
  );
}

function isTaxReportRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts_report/tax_report") ||
    normalized.includes("/finance/accounts_report/tax_reports") ||
    normalized.includes("/finance/accounts/reports/tax-report") ||
    normalized.includes("/finance/accounts/reports/tax_report") ||
    normalized.includes("tax_register")
  );
}

function isBalanceSheetRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/finance/accounts_report/balance_sheet/balance_sheet") ||
    normalized.includes("/finance/finance/accounts_report/balance_sheet") ||
    normalized.includes("/finance/accounts_report/balance_sheet/balance_sheet") ||
    normalized.includes("/finance/accounts_report/balance_sheet") ||
    normalized.includes("/finance/accounts/reports/account-report/balance-sheet")
  );
}
function isBalanceSheetRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/finance/accounts_report/balance_sheet/balance_sheet") ||
    normalized.includes("/finance/finance/accounts_report/balance_sheet") ||
    normalized.includes("/finance/accounts_report/balance_sheet/balance_sheet") ||
    normalized.includes("/finance/accounts_report/balance_sheet") ||
    normalized.includes("/finance/accounts/reports/account-report/balance-sheet")
  );
}

function isAcStatementRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/accounts_report/detailed_reports/a/c_statement") ||
    normalized.includes("/finance/accounts_report/detailed_reports/a%2fc_statement") ||
    normalized.includes("/finance/accounts/reports/account-report/detailed-reports/a/c-statement");
}
function isAcStatementRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/accounts_report/detailed_reports/a/c_statement") ||
    normalized.includes("/finance/accounts_report/detailed_reports/a%2fc_statement") ||
    normalized.includes("/finance/accounts/reports/account-report/detailed-reports/a/c-statement");
}

function isOutstandingStatementRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/accounts_report/detailed_reports/outstanding_statement") ||
    normalized.includes("/finance/accounts_report/detailed_reports/outstanding-statement") ||
    normalized.includes("/finance/accounts/reports/account-report/detailed-reports/outstanding-statement");
}
function isOutstandingStatementRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/accounts_report/detailed_reports/outstanding_statement") ||
    normalized.includes("/finance/accounts_report/detailed_reports/outstanding-statement") ||
    normalized.includes("/finance/accounts/reports/account-report/detailed-reports/outstanding-statement");
}

function isAgeingReportRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/accounts_report/ageing/period_wise") || normalized.includes("/finance/accounts/reports/ageing/period_wise/PeriodWisePage");
}
function isAgeingReportRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/accounts_report/ageing/period_wise") || normalized.includes("/finance/accounts/reports/ageing/period_wise/PeriodWisePage");
}

function isProfitLossRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/finance/accounts_report/profit_and_loss/profit_and_loss");
}

function getCreditDebitNoteDocType(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (
    normalized.includes("/finance/accounts/transactions/credit-note") ||
    normalized.includes("/finance/accounts/transactions/credit_note") ||
    normalized.includes("/finance/accounts/transactions/creditnote") ||
    normalized.includes("/finance/accounts/transactions/cn")
  ) return "CN" as const;
  if (
    normalized.includes("/finance/accounts/transactions/debit-note") ||
    normalized.includes("/finance/accounts/transactions/debit_note") ||
    normalized.includes("/finance/accounts/transactions/debitnote") ||
    normalized.includes("/finance/accounts/transactions/dn")
  ) return "DN" as const;
  return null;
}
function getCreditDebitNoteDocType(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (
    normalized.includes("/finance/accounts/transactions/credit-note") ||
    normalized.includes("/finance/accounts/transactions/credit_note") ||
    normalized.includes("/finance/accounts/transactions/creditnote") ||
    normalized.includes("/finance/accounts/transactions/cn")
  ) return "CN" as const;
  if (
    normalized.includes("/finance/accounts/transactions/debit-note") ||
    normalized.includes("/finance/accounts/transactions/debit_note") ||
    normalized.includes("/finance/accounts/transactions/debitnote") ||
    normalized.includes("/finance/accounts/transactions/dn")
  ) return "DN" as const;
  return null;
}

function getTransactionDocType(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (
    normalized.includes("/finance/accounts/transactions/cheque-payment") ||
    normalized.includes("/finance/accounts/transactions/bank-payment") ||
    normalized.includes("/finance/accounts/transactions/bank_payment")
  ) return "BP" as const;
  if (
    normalized.includes("/finance/accounts/transactions/cheque-receipt") ||
    normalized.includes("/finance/accounts/transactions/bank-receipt") ||
    normalized.includes("/finance/accounts/transactions/bank_receipt")
  ) return "BR" as const;
  if (
    normalized.includes("/finance/accounts/transactions/cash-receipt") ||
    normalized.includes("/finance/accounts/transactions/cash_receipt")
  ) return "CR" as const;
  if (
    normalized.includes("/finance/accounts/transactions/petty_cash_payment") ||
    normalized.includes("/finance/accounts/transactions/petty-cash-payment") ||
    normalized.includes("/finance/accounts/transactions/cash-payment") ||
    normalized.includes("/finance/accounts/transactions/cash_payment")
  ) return "CP" as const;
  return null;
}
function getTransactionDocType(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (
    normalized.includes("/finance/accounts/transactions/cheque-payment") ||
    normalized.includes("/finance/accounts/transactions/bank-payment") ||
    normalized.includes("/finance/accounts/transactions/bank_payment")
  ) return "BP" as const;
  if (
    normalized.includes("/finance/accounts/transactions/cheque-receipt") ||
    normalized.includes("/finance/accounts/transactions/bank-receipt") ||
    normalized.includes("/finance/accounts/transactions/bank_receipt")
  ) return "BR" as const;
  if (
    normalized.includes("/finance/accounts/transactions/cash-receipt") ||
    normalized.includes("/finance/accounts/transactions/cash_receipt")
  ) return "CR" as const;
  if (
    normalized.includes("/finance/accounts/transactions/petty_cash_payment") ||
    normalized.includes("/finance/accounts/transactions/petty-cash-payment") ||
    normalized.includes("/finance/accounts/transactions/cash-payment") ||
    normalized.includes("/finance/accounts/transactions/cash_payment")
  ) return "CP" as const;
  return null;
}

function getCommercialDocType(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (normalized.includes("/finance/accounts/transactions/lpo")) return "PO" as const;
  if (normalized.includes("/finance/accounts/transactions/purchase")) return "PI" as const;
  if (normalized.includes("/purchase/purchase_booking") || normalized.includes("purchase_booking")) return "PI" as const;
  if (normalized.includes("/finance/accounts/transactions/sales")) return "SI" as const;
  if (normalized.includes("/finance/accounts/transactions/service-invoice") || normalized.includes("/finance/accounts/transactions/service_invoice")) return "SV" as const;
  return null;
}
function getCommercialDocType(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (normalized.includes("/finance/accounts/transactions/lpo")) return "PO" as const;
  if (normalized.includes("/finance/accounts/transactions/purchase")) return "PI" as const;
  if (normalized.includes("/purchase/purchase_booking") || normalized.includes("purchase_booking")) return "PI" as const;
  if (normalized.includes("/finance/accounts/transactions/sales")) return "SI" as const;
  if (normalized.includes("/finance/accounts/transactions/service-invoice") || normalized.includes("/finance/accounts/transactions/service_invoice")) return "SV" as const;
  return null;
}

function isJournalVoucherRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  const isReverse = normalized.includes("rjv") || normalized.includes("reverse");
  const isYearEnd = normalized.includes("ejv") || normalized.includes("year_end") || normalized.includes("year-end");
  const isProvisional = normalized.includes("provisional") || normalized.includes("pjv");
  return (
    !isReverse &&
    !isYearEnd &&
    !isProvisional &&
    (normalized.includes("/finance/accounts/transactions/jv") ||
      normalized.includes("/finance/accounts/transactions/journal"))
  );
}
function isJournalVoucherRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  const isReverse = normalized.includes("rjv") || normalized.includes("reverse");
  const isYearEnd = normalized.includes("ejv") || normalized.includes("year_end") || normalized.includes("year-end");
  const isProvisional = normalized.includes("provisional") || normalized.includes("pjv");
  return (
    !isReverse &&
    !isYearEnd &&
    !isProvisional &&
    (normalized.includes("/finance/accounts/transactions/jv") ||
      normalized.includes("/finance/accounts/transactions/journal"))
  );
}

function isYearEndJVRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/transactions/ejv") ||
    normalized.includes("/finance/accounts/transactions/year_end_jv") ||
    normalized.includes("/finance/accounts/transactions/year-end-jv") ||
    normalized.includes("/finance/accounts/transactions/yearend")
  );
}
function isYearEndJVRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/transactions/ejv") ||
    normalized.includes("/finance/accounts/transactions/year_end_jv") ||
    normalized.includes("/finance/accounts/transactions/year-end-jv") ||
    normalized.includes("/finance/accounts/transactions/yearend")
  );
}

function isProvisionalJVRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/transactions/provisional") ||
    normalized.includes("/finance/accounts/transactions/provisional_jv") ||
    normalized.includes("/finance/accounts/transactions/provisional-jv") ||
    normalized.includes("/finance/accounts/transactions/pjv") ||
    normalized.includes("provisional_jv") ||
    normalized.includes("provisional-jv") ||
    normalized.includes("provisionaljv")
  );
}
function isProvisionalJVRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/transactions/provisional") ||
    normalized.includes("/finance/accounts/transactions/provisional_jv") ||
    normalized.includes("/finance/accounts/transactions/provisional-jv") ||
    normalized.includes("/finance/accounts/transactions/pjv") ||
    normalized.includes("provisional_jv") ||
    normalized.includes("provisional-jv") ||
    normalized.includes("provisionaljv")
  );
}

function isRVoucherRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    !isProvisionalJVRoute(pathname) &&
    (normalized.includes("/finance/accounts/transactions/rjv") ||
      normalized.includes("/finance/accounts/transactions/reverse_jv") ||
      normalized.includes("/finance/accounts/transactions/reverse-jv") ||
      normalized.includes("/finance/accounts/transactions/reverse") ||
      normalized.includes("reverse_jv") ||
      normalized.includes("reverse-jv") ||
      normalized.includes("reversejv"))
  );
}
function isRVoucherRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    !isProvisionalJVRoute(pathname) &&
    (normalized.includes("/finance/accounts/transactions/rjv") ||
      normalized.includes("/finance/accounts/transactions/reverse_jv") ||
      normalized.includes("/finance/accounts/transactions/reverse-jv") ||
      normalized.includes("/finance/accounts/transactions/reverse") ||
      normalized.includes("reverse_jv") ||
      normalized.includes("reverse-jv") ||
      normalized.includes("reversejv"))
  );
}

function isBankReconciliationRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/finance/accounts/transactions/bank_recon") || normalized.includes("/finance/accounts/transactions/bank-reconciliation");
}

function isChequeDepositRoute(pathname: string) {
  return pathname.toLowerCase().includes("/finance/accounts/transactions/cheque-deposit-slip");
}

function isAllocatedInvoiceRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/finance/accounts/transactions/allocated_invoice") ||
    normalized.includes("/finance/accounts/transactions/allocated-invoice") ||
    normalized.includes("/finance/accounts/transactions/allocate_and_unallocate_invoice") ||
    normalized.includes("/finance/accounts/transactions/allocate-and-unallocate-invoice") ||
    normalized.includes("allocate_and_unallocate_invoice") ||
    normalized.includes("allocate-and-unallocate-invoice") ||
    normalized.includes("allocated_invoice") ||
    normalized.includes("allocated-invoice")
  );
}

function getUtilityMasterConfig(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (normalized.includes("asset_group") || normalized.includes("assetgroup")) return financeUtilityConfigs.assetGroup;
  if (normalized.includes("asset_subgroup") || normalized.includes("assetsubgroup")) return financeUtilityConfigs.assetSubgroup;
  if (normalized.includes("asset_location") || normalized.includes("assetlocation") || normalized.includes("asset_site") || normalized.includes("assetsite")) return financeUtilityConfigs.assetLocation;
  if (normalized.includes("prepaid_group") || normalized.includes("prepaidgroup")) return financeUtilityConfigs.prepaidGroup;
  return null;
}
function getUtilityMasterConfig(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (normalized.includes("asset_group") || normalized.includes("assetgroup")) return financeUtilityConfigs.assetGroup;
  if (normalized.includes("asset_subgroup") || normalized.includes("assetsubgroup")) return financeUtilityConfigs.assetSubgroup;
  if (normalized.includes("asset_location") || normalized.includes("assetlocation") || normalized.includes("asset_site") || normalized.includes("assetsite")) return financeUtilityConfigs.assetLocation;
  if (normalized.includes("prepaid_group") || normalized.includes("prepaidgroup")) return financeUtilityConfigs.prepaidGroup;
  return null;
}

function isPrepaidRegisterRoute(pathname: string) {
  return pathname.toLowerCase().includes("/finance/a/c_others/prepaid/prepaid_register");
}
function isPrepaidRegisterRoute(pathname: string) {
  return pathname.toLowerCase().includes("/finance/a/c_others/prepaid/prepaid_register");
}

function isAssetRegisterRoute(pathname: string) {
  return pathname.toLowerCase().includes("/finance/a/c_others/assets/asset_register");
}
function isAssetRegisterRoute(pathname: string) {
  return pathname.toLowerCase().includes("/finance/a/c_others/assets/asset_register");
}

function getAssetSaleMode(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (normalized.includes("/finance/a/c_others/assets/asset_disposal")) return "disposal" as const;
  if (normalized.includes("/finance/a/c_others/assets/asset_sales")) return "sale" as const;
  return null;
}
function getAssetSaleMode(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (normalized.includes("/finance/a/c_others/assets/asset_disposal")) return "disposal" as const;
  if (normalized.includes("/finance/a/c_others/assets/asset_sales")) return "sale" as const;
  return null;
}

function isAssetTransferRoute(pathname: string) {
  return pathname.toLowerCase().includes("/finance/a/c_others/assets/asset_transfer");
}

function isAssetDepreciationRoute(pathname: string) {
  return pathname.toLowerCase().includes("/finance/a/c_others/assets/asset_depreciation");
}

function isFinanceDashboardRoute(context: WorkspaceRouteContext) {
  const pathname = context.pathname.toLowerCase().trim().replace(/\/+$/, "");
  if (
    pathname === "/workspace/finance" ||
    pathname === "/workspace/finance/finance" ||
    pathname === "/workspace/finance/dashboard" ||
    pathname === "/workspace/finance/finance/dashboard"
  ) {
    return true;
  }
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return (
    compact === "financedashboard" ||
    compact === "finance" ||
    matchText.includes("finance/dashboard")
  );
}

/* ───────────────────────────── WMS helpers ───────────────────────────── */

function isWmsDashboardRoute(pathname: string) {
  const normalized = pathname.toLowerCase().replace(/\/+$/, "");
  return normalized === "/workspace/wms/wms";
}

function isStorageComputationRoute(pathname: string) {
  return pathname.toLowerCase().includes("wms/activity/request/storage_computation");
}

function isStockAdjViewRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("wms/activity/request/stock_adj") &&
    normalized.includes("/view/")
  );
}

function isStockAdjustmentRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("wms/activity/request/stock_adj") && !normalized.includes("/view/");
}

function isStockTransferRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("wms/activity/request/stock_transfer") &&
    !normalized.includes("/view/")
  );
}

function isStockTransferViewRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("wms/activity/request/stock_transfer") &&
    normalized.includes("/view/")
  );
}

function isStockCountRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("wms/activity/stock_count") && !normalized.includes("/view/");
}

function isInvoiceRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("wms/activity/request/invoice");
}

function isFreightInvoiceRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/freight_invoice/invoice");
}

function isTransactionReportRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/wms/reports/stock%20report/transaction_report") ||
    normalized.includes("/wms/reports/stock%20report/transaction-report");
}

function isJobListingRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/wms/reports/stock%20report/job_listing") ||
    normalized.includes("/wms/reports/stock-report/job_listing") ||
    normalized.includes("/wms/reports/stock-report/job-listing")
  );
}

function isStockSummaryRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  const stockReportPath =
    normalized.includes("/wms/wms/reports/stock%20report/") ||
    normalized.includes("/wms/wms/reports/stock_report/") ||
    normalized.includes("/wms/wms/reports/stock-report/") ||
    normalized.includes("/wms/wms/reports/stockreport/") ||
    normalized.includes("/wms/reports/stock%20report/") ||
    normalized.includes("/wms/reports/stock_report/") ||
    normalized.includes("/wms/reports/stock-report/") ||
    normalized.includes("/wms/reports/stockreport/");

  const stockSummarySegment =
    normalized.includes("/stock_summary") ||
    normalized.includes("/stock-summary") ||
    normalized.includes("/stock_detail");
  const stockSummarySegment =
    normalized.includes("/stock_summary") ||
    normalized.includes("/stock-summary") ||
    normalized.includes("/stock_detail");

  return stockReportPath && stockSummarySegment;
}
  return stockReportPath && stockSummarySegment;
}

function isStockAgeingQuantityRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/wms/wms/reports/stock%20report/stock_ageing_quantity") ||
    normalized.includes("/wms/wms/reports/stock_report/stock_ageing_quantity") ||
    normalized.includes("/wms/wms/reports/stock-report/stock_ageing_quantity") ||
    normalized.includes("/wms/reports/stock%20report/stock_ageing_quantity") ||
    normalized.includes("/wms/reports/stock_report/stock_ageing_quantity") ||
    normalized.includes("/wms/reports/stock-report/stock_ageing_quantity")
  );
}

function isStockAgeingVolumeRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/wms/wms/reports/stock%20report/stock_ageing_volume") ||
    normalized.includes("/wms/wms/reports/stock_report/stock_ageing_volume") ||
    normalized.includes("/wms/wms/reports/stock-report/stock_ageing_volume") ||
    normalized.includes("/wms/reports/stock%20report/stock_ageing_volume") ||
    normalized.includes("/wms/reports/stock_report/stock_ageing_volume") ||
    normalized.includes("/wms/reports/stock-report/stock_ageing_volume")
  );
}

function isDnRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/wms/wms/reports/summary%20report/dn_summary")
    || normalized.includes("/wms/wms/reports/summary_report/dn_summary");
}
function isDnRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/wms/wms/reports/summary%20report/dn_summary")
    || normalized.includes("/wms/wms/reports/summary_report/dn_summary");
}

function isGrnRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/wms/wms/reports/summary%20report/grn_summary")
    || normalized.includes("/wms/wms/reports/summary_report/grn_summary");
}

function isWmsCountryRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/wms/") && normalized.includes("/country");
}

function isWmsBillingActRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/wms/") && normalized.includes("/principal_masters") && (normalized.includes("/billing_activity"));
}

function isWmsInboundRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (!normalized.includes("/wms/")) return false;

  const isListing =
    normalized.includes("/inbound") &&
    (normalized.includes("/jobs") || normalized.includes("/inboundjob"));
  const isListing =
    normalized.includes("/inbound") &&
    (normalized.includes("/jobs") || normalized.includes("/inboundjob"));

  const isDetail =
    normalized.includes("/inbound") && normalized.includes("/view/");
  const isDetail =
    normalized.includes("/inbound") && normalized.includes("/view/");

  return isListing || isDetail;
}
  return isListing || isDetail;
}

function isWmsOutboundRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (!normalized.includes("/wms/")) return false;
function isWmsOutboundRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (!normalized.includes("/wms/")) return false;

  const isListing =
    normalized.includes("/outbound") &&
    (normalized.includes("/jobs") || normalized.includes("/job") || normalized.includes("jobs_oub"));
  const isListing =
    normalized.includes("/outbound") &&
    (normalized.includes("/jobs") || normalized.includes("/job") || normalized.includes("jobs_oub"));

  const isDetail =
    normalized.includes("/outbound") && normalized.includes("/view/");
  const isDetail =
    normalized.includes("/outbound") && normalized.includes("/view/");

  return isListing || isDetail;
}
  return isListing || isDetail;
}

function getWmsSimpleMasterConfig(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (!normalized.includes("/wms/")) return null;
  const allConfigs = { ...wmsSimpleMasterConfigs, ...freightMasterConfigs };
  const matches = Object.values(allConfigs)
    .flatMap((config) => (config.routeKeys || [config.master]).map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  return matches.find(({ key }) => normalized.includes(`/${key}`) || normalized.includes(`/${key.replace(/_/g, "-")}`))?.config || null;
}

/* ───────────────────────────── Freight helpers ───────────────────────────── */

function getFreightMasterConfig(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  const isFreight =
    matchText.includes("/freight") ||
    compact.includes("freight") ||
    compact.includes("frieght") ||
    matchText.includes("/fms") ||
    compact.includes("fms");
function getFreightMasterConfig(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  const isFreight =
    matchText.includes("/freight") ||
    compact.includes("freight") ||
    compact.includes("frieght") ||
    matchText.includes("/fms") ||
    compact.includes("fms");

  if (!isFreight) return null;
  if (!isFreight) return null;

  const matches = Object.values(freightMasterConfigs)
    .flatMap((config) => (config.routeKeys || [config.master]).map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  const matches = Object.values(freightMasterConfigs)
    .flatMap((config) => (config.routeKeys || [config.master]).map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);

  return matches.find(({ key }) => {
    const hyphenKey = key.replace(/_/g, "-");
    const keyCompact = key.replace(/[^a-z0-9]/g, "");
    return matchText.includes(`/${key}`) || matchText.includes(`/${hyphenKey}`) || matchText.includes(key) || compact.includes(keyCompact);
  })?.config || null;
}

function isFreightWorkspaceRoute(context: WorkspaceRouteContext) {
  const pathname = context.pathname.toLowerCase();
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return (
    pathname === "/workspace/fms/fms" ||
    pathname === "/workspace/fms/fms/" ||
    matchText.includes("/freight") ||
    compact.includes("freight") ||
    compact.includes("frieght") ||
    compact.includes("freightenquirymainpage")
  );
}

function getFreightReportKey(context: WorkspaceRouteContext): FreightReportKey | null {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  if (!compact.includes("freightreports")) return null;
  if (compact.includes("enquirylist") || compact.includes("equirylist")) return "enquiry_list";
  if (compact.includes("rfqlist")) return "rfq_list";
  if (compact.includes("quotationlist") || compact.includes("quotationtable")) return "quotation_list";
  if (compact.includes("freightjoblist") || compact.includes("joblist")) return "freight_job_list";
  if (compact.includes("freightprofit") || compact.includes("profit")) return "freight_profit";
  if (compact.includes("freightexpense") || compact.includes("expense")) return "freight_expense";
  if (compact.includes("freightrevenue") || compact.includes("revenue")) return "freight_revenue";
  if (compact.includes("freightbrokerage") || compact.includes("brokerage")) return "freight_brokerage";
  if (compact.includes("queryreport") || compact.includes("packquery")) return "query_report";
  if (compact.includes("freighttracking") || compact.includes("trackingreport")) return "freight_tracking";
  if (compact.includes("dailyactivityreport") || compact.includes("dailyactivity")) return "daily_activity_report";
  if (compact.includes("etdreport")) return "etd_report";
  if (compact.includes("etareport")) return "eta_report";
  if (compact.includes("pettycashreport") || compact.includes("pettycashexpense")) return "petty_cash_report";
  if (compact.includes("freightsummaryreport") || compact.includes("summaryreport") || compact.includes("modewisesummary")) return "freight_summary";
  if (compact.includes("containerdeposit") || compact.includes("contrdeposit")) return "container_deposit";
  if (compact.includes("deposits") || compact.includes("deposit")) return "deposits";
  return null;
}
function getFreightReportKey(context: WorkspaceRouteContext): FreightReportKey | null {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  if (!compact.includes("freightreports")) return null;
  if (compact.includes("enquirylist") || compact.includes("equirylist")) return "enquiry_list";
  if (compact.includes("rfqlist")) return "rfq_list";
  if (compact.includes("quotationlist") || compact.includes("quotationtable")) return "quotation_list";
  if (compact.includes("freightjoblist") || compact.includes("joblist")) return "freight_job_list";
  if (compact.includes("freightprofit") || compact.includes("profit")) return "freight_profit";
  if (compact.includes("freightexpense") || compact.includes("expense")) return "freight_expense";
  if (compact.includes("freightrevenue") || compact.includes("revenue")) return "freight_revenue";
  if (compact.includes("freightbrokerage") || compact.includes("brokerage")) return "freight_brokerage";
  if (compact.includes("queryreport") || compact.includes("packquery")) return "query_report";
  if (compact.includes("freighttracking") || compact.includes("trackingreport")) return "freight_tracking";
  if (compact.includes("dailyactivityreport") || compact.includes("dailyactivity")) return "daily_activity_report";
  if (compact.includes("etdreport")) return "etd_report";
  if (compact.includes("etareport")) return "eta_report";
  if (compact.includes("pettycashreport") || compact.includes("pettycashexpense")) return "petty_cash_report";
  if (compact.includes("freightsummaryreport") || compact.includes("summaryreport") || compact.includes("modewisesummary")) return "freight_summary";
  if (compact.includes("containerdeposit") || compact.includes("contrdeposit")) return "container_deposit";
  if (compact.includes("deposits") || compact.includes("deposit")) return "deposits";
  return null;
}

function isFreightEnquiryRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("enquiryactivities") || compact.includes("enquirylist")) return false;
  return (
    compact.includes("freightenquirymainpage") ||
    compact.includes("freightfreightenquiryenquiry") ||
    compact.includes("freightfreightenquiryenquir") ||
    (compact.includes("freightenquiry") && !compact.includes("requestquote") && !compact.includes("quotation"))
  );
}
function isFreightEnquiryRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("enquiryactivities") || compact.includes("enquirylist")) return false;
  return (
    compact.includes("freightenquirymainpage") ||
    compact.includes("freightfreightenquiryenquiry") ||
    compact.includes("freightfreightenquiryenquir") ||
    (compact.includes("freightenquiry") && !compact.includes("requestquote") && !compact.includes("quotation"))
  );
}

function isFreightEnquiryActivitiesRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return compact.includes("freightfreightenquiryenquiryactivities") || compact.includes("freightenquiryactivities");
}
function isFreightEnquiryActivitiesRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return compact.includes("freightfreightenquiryenquiryactivities") || compact.includes("freightenquiryactivities");
}

function isFreightRfqRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("rfqactivities") || compact.includes("rfqlist")) return false;
  return compact.includes("freightrequestquoterfq") || compact.includes("requestquoterfq") || compact.includes("rfqtest");
}
function isFreightRfqRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("rfqactivities") || compact.includes("rfqlist")) return false;
  return compact.includes("freightrequestquoterfq") || compact.includes("requestquoterfq") || compact.includes("rfqtest");
}

function isFreightRfqActivitiesRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return compact.includes("freightrequestquoterfqactivities") || compact.includes("requestquoterfqactivities") || compact.includes("rfqactivities");
}
function isFreightRfqActivitiesRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return compact.includes("freightrequestquoterfqactivities") || compact.includes("requestquoterfqactivities") || compact.includes("rfqactivities");
}

function isFreightQuotationRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("airlinetarriff") || compact.includes("airlinetariff") || compact.includes("quotationlist")) return false;
  return compact.includes("freightfreightquotationquotation")
    || compact.includes("freightquotationquotation")
    || compact.includes("freightfreightquotationactivities")
    || compact.includes("freightquotationactivities")
    || compact.includes("freightfreightquotationtermscondition")
    || compact.includes("freightquotationtermscondition")
    || compact.includes("termscondition");
}
function isFreightQuotationRoute(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("airlinetarriff") || compact.includes("airlinetariff") || compact.includes("quotationlist")) return false;
  return compact.includes("freightfreightquotationquotation")
    || compact.includes("freightquotationquotation")
    || compact.includes("freightfreightquotationactivities")
    || compact.includes("freightquotationactivities")
    || compact.includes("freightfreightquotationtermscondition")
    || compact.includes("freightquotationtermscondition")
    || compact.includes("termscondition");
}

function isFreightAirlineTariffRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  if (compact.includes("report")) return false;
  return compact.includes("freightfreightquotationairlinetarriff")
    || compact.includes("freightfreightquotationairlinetariff")
    || compact.includes("airlinetarriff");
}
function isFreightAirlineTariffRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  if (compact.includes("report")) return false;
  return compact.includes("freightfreightquotationairlinetarriff")
    || compact.includes("freightfreightquotationairlinetariff")
    || compact.includes("airlinetarriff");
}

function isFreightAirlineTariffReportRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("airlinetarriffreport") || compact.includes("airlinetariffreport");
}
function isFreightAirlineTariffReportRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("airlinetarriffreport") || compact.includes("airlinetariffreport");
}

function isFreightPacklistRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  return (compact.includes("freightair") || compact.includes("freightsea") || compact.includes("freightroad"))
    && (compact.includes("packlist") || compact.includes("packinglist"))
    && !compact.includes("jobsheet");
}
function isFreightPacklistRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  return (compact.includes("freightair") || compact.includes("freightsea") || compact.includes("freightroad"))
    && (compact.includes("packlist") || compact.includes("packinglist"))
    && !compact.includes("jobsheet");
}

function isFreightJobSheetRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  return (compact.includes("freightair") || compact.includes("freightsea") || compact.includes("freightroad"))
    && compact.includes("jobsheet");
}
function isFreightJobSheetRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  return (compact.includes("freightair") || compact.includes("freightsea") || compact.includes("freightroad"))
    && compact.includes("jobsheet");
}

function isFreightJobFollowupRoute(context: WorkspaceRouteContext, kind: "alerts" | "instructions" | "documents" | "deposits") {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  if (!(compact.includes("freightair") || compact.includes("freightsea") || compact.includes("freightroad"))) return false;
  if (kind === "alerts") return compact.includes("alerts") || compact.includes("alert");
  if (kind === "instructions") return compact.includes("instructions") || compact.includes("instruction");
  if (kind === "documents") return compact.includes("documents") || compact.includes("document");
  return compact.includes("deposits") || compact.includes("deposit");
}
function isFreightJobFollowupRoute(context: WorkspaceRouteContext, kind: "alerts" | "instructions" | "documents" | "deposits") {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  if (!(compact.includes("freightair") || compact.includes("freightsea") || compact.includes("freightroad"))) return false;
  if (kind === "alerts") return compact.includes("alerts") || compact.includes("alert");
  if (kind === "instructions") return compact.includes("instructions") || compact.includes("instruction");
  if (kind === "documents") return compact.includes("documents") || compact.includes("document");
  return compact.includes("deposits") || compact.includes("deposit");
}

function isFreightServiceActivitiesRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("serviceactivities") || compact.includes("costsheet");
}
function isFreightServiceActivitiesRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  return compact.includes("serviceactivities") || compact.includes("costsheet");
}

function isFreightOperationalJobRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  if (
    compact.includes("packlist")
    || compact.includes("packinglist")
    || compact.includes("serviceactivities")
    || compact.includes("costsheet")
    || compact.includes("jobsheet")
    || compact.includes("alerts")
    || compact.includes("alert")
    || compact.includes("instructions")
    || compact.includes("instruction")
    || compact.includes("documents")
    || compact.includes("document")
    || compact.includes("deposits")
    || compact.includes("deposit")
  ) return false;
  return (compact.includes("freightair") || compact.includes("freightsea") || compact.includes("freightroad"))
    && (compact.includes("import") || compact.includes("export") || compact.includes("reexport"));
}
function isFreightOperationalJobRoute(context: WorkspaceRouteContext) {
  const compact = getGenericMatchText(context).replace(/[^a-z0-9]/g, "");
  if (
    compact.includes("packlist")
    || compact.includes("packinglist")
    || compact.includes("serviceactivities")
    || compact.includes("costsheet")
    || compact.includes("jobsheet")
    || compact.includes("alerts")
    || compact.includes("alert")
    || compact.includes("instructions")
    || compact.includes("instruction")
    || compact.includes("documents")
    || compact.includes("document")
    || compact.includes("deposits")
    || compact.includes("deposit")
  ) return false;
  return (compact.includes("freightair") || compact.includes("freightsea") || compact.includes("freightroad"))
    && (compact.includes("import") || compact.includes("export") || compact.includes("reexport"));
}

function getFreightQuotationInitialTab(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("activities")) return "charges" as const;
  if (compact.includes("termscondition") || compact.includes("terms")) return "terms" as const;
  return "cargo" as const;
}
function getFreightQuotationInitialTab(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  if (compact.includes("activities")) return "charges" as const;
  if (compact.includes("termscondition") || compact.includes("terms")) return "terms" as const;
  return "cargo" as const;
}

function getFreightWorkspaceTarget(context: WorkspaceRouteContext) {
  const matchText = getGenericMatchText(context);
  const compact = matchText.replace(/[^a-z0-9]/g, "");
  return {
    process: compact.includes("rfq") || compact.includes("requestquote") || compact.includes("requestforquote")
      ? "rfq" as const
      : compact.includes("quotation") || compact.includes("freightquotation") || compact.includes("airlinetarriff")
        ? "quotation" as const
        : "enquiry" as const,
    direction: compact.includes("reexport") || compact.includes("importforreexport")
      ? "reexport" as const
      : compact.includes("export")
        ? "export" as const
        : "import" as const,
    mode: compact.includes("sea")
      ? "sea" as const
      : compact.includes("road") || compact.includes("land")
        ? "land" as const
        : "air" as const,
    action: compact.includes("freightreports") || compact.includes("enquirylist") || compact.includes("rfqlist") || compact.includes("quotationlist")
      ? "reports"
      : compact.includes("costsheet")
        ? "cost-sheet"
        : compact.includes("jobsheet")
          ? "job-sheet"
          : compact.includes("document")
            ? "documents"
            : "job",
  };
}

/* ───────────────────────────── ALMS helpers ───────────────────────────── */

function getAlmsSimpleMasterConfig(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (!normalized.includes("/almswf/")) return null;
  const matches = Object.values(AlmsSimpleMasterConfigs)
    .flatMap((config) => (config.routeKeys || [config.master]).map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  return matches.find(({ key }) => normalized.includes(`/${key}`) || normalized.includes(`/${key.replace(/_/g, "-")}`))?.config || null;
}
function getAlmsSimpleMasterConfig(pathname: string) {
  const normalized = pathname.toLowerCase();
  if (!normalized.includes("/almswf/")) return null;
  const matches = Object.values(AlmsSimpleMasterConfigs)
    .flatMap((config) => (config.routeKeys || [config.master]).map((key) => ({ config, key: key.toLowerCase() })))
    .sort((a, b) => b.key.length - a.key.length);
  return matches.find(({ key }) => normalized.includes(`/${key}`) || normalized.includes(`/${key.replace(/_/g, "-")}`))?.config || null;
}

function isAlmsRoute(pathname: string) {
  return pathname.toLowerCase().includes("/almswf/");
}
function isAlmsRoute(pathname: string) {
  return pathname.toLowerCase().includes("/almswf/");
}

function isMyTaskRoute(context: WorkspaceRouteContext) {
  const normalized = getGenericMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    isAlmsRoute(context.pathname) &&
    (normalized.includes("/my_task") ||
      normalized.includes("/my-task") ||
      compact.includes("mytask")) &&
    !normalized.includes("/view/") &&
    !normalized.includes("/edit/")
  );
}
function isMyTaskRoute(context: WorkspaceRouteContext) {
  const normalized = getGenericMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    isAlmsRoute(context.pathname) &&
    (normalized.includes("/my_task") ||
      normalized.includes("/my-task") ||
      compact.includes("mytask")) &&
    !normalized.includes("/view/") &&
    !normalized.includes("/edit/")
  );
}

function isCreditRequestTaskRoute(context: WorkspaceRouteContext) {
  const normalized = getGenericMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    isAlmsRoute(context.pathname) &&
    (normalized.includes("/credit_request") ||
      normalized.includes("/credit-request") ||
      compact.includes("creditrequest")) &&
    !normalized.includes("/view/") &&
    !normalized.includes("/edit/")
  );
}
function isCreditRequestTaskRoute(context: WorkspaceRouteContext) {
  const normalized = getGenericMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    isAlmsRoute(context.pathname) &&
    (normalized.includes("/credit_request") ||
      normalized.includes("/credit-request") ||
      compact.includes("creditrequest")) &&
    !normalized.includes("/view/") &&
    !normalized.includes("/edit/")
  );
}

function isCapexRequestTaskRoute(context: WorkspaceRouteContext) {
  const normalized = getGenericMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    isAlmsRoute(context.pathname) &&
    (normalized.includes("/capex") ||
      normalized.includes("/capex-request") ||
      compact.includes("capexrequest")) &&
    !normalized.includes("/view/") &&
    !normalized.includes("/edit/")
  );
}
function isCapexRequestTaskRoute(context: WorkspaceRouteContext) {
  const normalized = getGenericMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    isAlmsRoute(context.pathname) &&
    (normalized.includes("/capex") ||
      normalized.includes("/capex-request") ||
      compact.includes("capexrequest")) &&
    !normalized.includes("/view/") &&
    !normalized.includes("/edit/")
  );
}

function isPurchaseRequestTaskRoute(context: WorkspaceRouteContext) {
  const normalized = getGenericMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    isAlmsRoute(context.pathname) &&
    (normalized.includes("/purchase_request") ||
      normalized.includes("/purchase-request") ||
      compact.includes("purchaserequest")) &&
    !normalized.includes("/view/") &&
    !normalized.includes("/edit/")
  );
}

function isCRListingReportRoute(context: WorkspaceRouteContext) {
function isCRListingReportRoute(context: WorkspaceRouteContext) {
  const normalized = getGenericMatchText(context);
  const compact = normalized.replace(/[^a-z0-9]/g, "");
  return (
    (normalized.includes("/credit_request_listing") ||
      normalized.includes("/credit-request-listing") ||
      compact.includes("creditrequestlisting")) &&
    !normalized.includes("/view/") &&
    !normalized.includes("/edit/")
  );
}

function isAlmsMyTaskTabRoute(context: WorkspaceRouteContext, tabKeys: string[]) {
  if (!isMyTaskRoute(context)) return false;
  const normalized = getGenericMatchText(context);
  return tabKeys.some((key) => normalized.includes(`/${key}`));
}
function isAlmsMyTaskTabRoute(context: WorkspaceRouteContext, tabKeys: string[]) {
  if (!isMyTaskRoute(context)) return false;
  const normalized = getGenericMatchText(context);
  return tabKeys.some((key) => normalized.includes(`/${key}`));
}

/* ───────────────────────────── Purchase & Sales helpers ───────────────────────────── */

function isExpenseMasterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/purchase_sales/masters/expense_master");
}

function isPurchaseSaleSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/purchase_sales/purchase_sales/utilities/purchase/sales_setup");
}

function isProductBrandRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/ims/purchase_sales/masters/product_brand");
}

function isProductRoute(pathname: string) {
  const normalized = pathname.toLowerCase().replace(/\/+$/, "");
  return /\/workspace\/ims\/purchase_sales\/masters\/product$/.test(normalized);
}
function isProductRoute(pathname: string) {
  const normalized = pathname.toLowerCase().replace(/\/+$/, "");
  return /\/workspace\/ims\/purchase_sales\/masters\/product$/.test(normalized);
}

function isProductTypeRoute(pathname: string) {
  const n = pathname.toLowerCase();
  return (
    n.includes("/ims/purchase_sales/masters/product_type") ||
    n.includes("/purchase_sales/masters/product-type")
  ) && !n.includes("/wms/");
}

function isProductCategoryRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/ims/purchase_sales/masters/product_category") ||
    normalized.includes("/ims/purchase_sales/masters/product%20category") ||
    normalized.includes("/ims/purchase_sales/masters/product-category")
  );
}

function isZoneMasterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/ims/purchase_sales/masters/zone%20master") ||
    normalized.includes("/ims/purchase_sales/masters/zone_master") ||
    normalized.includes("/ims/purchase_sales/masters/zone-master")
  );
}

function isProductBomRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return (
    normalized.includes("/ims/purchase_sales/masters/product_bom") ||
    normalized.includes("/ims/purchase_sales/masters/product%20bom") ||
    normalized.includes("/ims/purchase_sales/masters/product-bom")
  );
}

function isStockInquiryRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/purchase_sales/purchase_sales/inquiry/stock%20inquiry");
}

function isPnSRoute(pathname: string) {
  const normalized = pathname.toLowerCase().replace(/\/+$/, "");
  return normalized === "/workspace/ims/ims";
}

// ── Setup / transaction pages ──
function isPurchaseSalesSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/purchase/purchase_order");
}

function isPurchaseInvoiceSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/purchase/purchase_invoice");
}

function isPurchaseQuotationSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/purchase/purchase_quotation");
}

function isPurchaseGRNSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/ims/ims/purchase/goods_receipt_note");
}

function isPurchaseReturnSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/ims/ims/purchase/purchase_return");
}

function isPProductionJoborderSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/production/job_order");
}

function isMaterialReturnSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/production/material_return");
}

function isMaterialIssuesSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/production/material_issues");
}

function isJobProductionSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/production/job_production");
}

function isSalesInvoiceSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/ims/purchase_sales/sales/sales_invoice");
}

function isSalesReturnSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/ims/ims/sales/sales_return");
}

function isSalesorderSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/sales/sales_order");
}

function isSalesDNSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/ims/ims/sales/sales_delivery_note");
}

function isStocksTransferSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/inventory/stock_transfer");
}

function isStocksAdjectmentSetupRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("purchase_sales/inventory/stock_adjustment");
}

// ── Reports ──
function isPendingPurchaseOrderRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/purchase_sales/reports/pending_purchase_order");
}

function isStockReportsRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/ims/reports/stock_report");
}

function isPurchaseRequestRegisterOldRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/purchase_sales/reports/purchase_request_register");
}

function isProfitLossSummaryRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/ims/reports/sales_invoice_listing");
}

function isPoOrderRegisterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/purchase_sales/reports/po_order_register");
}

function isPqOrderRegisterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/ims/reports/purchase_quotation_listing");
}

function isSalesDNListingRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/ims/reports/sales_dn_listing");
}

function isSalesOrderListingRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/ims/reports/sales_order_listing");
}

function isPIRegisterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/ims/reports/purchase_invoice_listing");
}

function isPurchaseGrnRegisterRoute(pathname: string) {
  const normalized = pathname.toLowerCase();
  return normalized.includes("/workspace/ims/ims/reports/purchase_grn_listing");
}
