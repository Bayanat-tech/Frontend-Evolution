import { executeDynamicMutation } from "../../api/lookups";
import { executeWmsInboundSql } from "../../api/wms";
import { yesNo } from "../wms/wmsMasterConfigs";
import type { FreightMasterConfig } from "./FreightMasterPage";
import { freightDelete, freightSave, freightSelect, type FreightProcedureParams } from "../../api/freight";

const activeStatus = [
  { label: "Active", value: "A" },
  { label: "Inactive", value: "I" },
];

const transportMode = [
  { label: "Air", value: "A" },
  { label: "Sea", value: "S" },
  { label: "Road", value: "R" },
];

const vatType = [
  { label: "Standard VAT", value: "S" },
  { label: "Zero-rated", value: "Z" },
  { label: "Exempt", value: "E" },
  { label: "No VAT", value: "N" },
];

const partyType = [
  { label: "Customer", value: "C" },
  { label: "Broker", value: "B" },
  { label: "Forwarder", value: "F" },
  { label: "Carrier", value: "L" },
];

const disableDelete = {
  mode: "disabled" as const,
  payload: () => null,
  reason: "Delete must be routed through the registered freight database procedure.",
};

type FreightUser = {
  loginid?: string;
  LOGINID?: string;
  loginid1?: string;
  LOGINID1?: string;
  company_code?: string;
  COMPANY_CODE?: string;
};

const stringSlotLimit = 30;
const numberSlotLimit = 10;
const dateSlotLimit = 10;

function getLoginId(user: unknown) {
  const typed = (user || {}) as FreightUser;
  return typed.loginid || typed.LOGINID || typed.loginid1 || typed.LOGINID1 || "";
}

function getCompanyCode(user: unknown, form?: Record<string, unknown>) {
  const typed = (user || {}) as FreightUser;
  return String(form?.company_code || typed.company_code || typed.COMPANY_CODE || "");
}

function toSnake(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function buildProcedureParameter(configKey: string) {
  return `freight_${toSnake(configKey)}`;
}

function numberValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function buildSaveParams(
  config: FreightMasterConfig,
  parameter: string,
  form: Record<string, unknown>,
  context: { editMode: boolean; original: Record<string, unknown> | null; user: unknown }
): FreightProcedureParams {
  const params: FreightProcedureParams = {
    parameter,
    loginid: getLoginId(context.user),
    code1: getCompanyCode(context.user, form),
    code2: context.editMode ? "UPDATE" : "INSERT",
  };
  let stringIndex = 1;
  let numberIndex = 1;
  let dateIndex = 1;

  config.fields.forEach((field) => {
    const value = form[field.name];
    if (field.type === "number" && numberIndex <= numberSlotLimit) {
      params[`val1n${numberIndex}`] = numberValue(value);
      numberIndex += 1;
      return;
    }
    if (field.type === "date" && dateIndex <= dateSlotLimit) {
      params[`val1d${dateIndex}`] = value ? String(value) : null;
      dateIndex += 1;
      return;
    }
    if (stringIndex <= stringSlotLimit) {
      params[`val1s${stringIndex}`] = value == null ? "" : String(value);
      stringIndex += 1;
    }
  });

  const keyFields = config.keyFields?.length ? config.keyFields : config.keyField ? [config.keyField] : [];
  keyFields.slice(0, 10).forEach((fieldName, index) => {
    const value = context.original?.[fieldName] ?? form[fieldName];
    params[`wval1s${index + 1}`] = value == null ? "" : String(value);
  });

  return params;
}

function buildDeleteParams(config: FreightMasterConfig, parameter: string, row: Record<string, unknown>, user: unknown): FreightProcedureParams {
  const params: FreightProcedureParams = {
    parameter,
    loginid: getLoginId(user),
    code1: getCompanyCode(user, row),
  };
  const keyFields = config.keyFields?.length ? config.keyFields : config.keyField ? [config.keyField] : [];
  keyFields.slice(0, 10).forEach((fieldName, index) => {
    const value = row[fieldName] ?? row[fieldName.toUpperCase()];
    params[`code${index + 2}`] = value == null ? "" : String(value);
  });
  return params;
}

function withFreightProcedures(configKey: string, config: FreightMasterConfig): FreightMasterConfig {
  if (config.customLoad && config.customSave) {
    return config;
  }
  const parameter = buildProcedureParameter(configKey);
  return {
    ...config,
    customLoad: config.customLoad ?? (async (user) => {
      const tableData = await freightSelect<Record<string, unknown>>({
        parameter,
        loginid: getLoginId(user),
        code1: getCompanyCode(user),
      });
      return { tableData, count: tableData.length };
    }),
    customSave: config.customSave ?? (async (form, context) => {
      await freightSave(buildSaveParams(config, parameter, form, context));
    }),
    customDelete: config.customDelete ?? (async (row, user) => {
      await freightDelete(buildDeleteParams(config, parameter, row, user));
    }),
  };
}

const vatDefaultPerc: Record<string, number> = { S: 5, Z: 0, E: 0, N: 0 };
const freightMasterDefinitions: Record<string, FreightMasterConfig> = {
  customer: {
    title: "Freight Customer Master",
    subtitle: "Maintain freight customer identity, contacts, credit terms, and communication details.",
    master: "freight-customer",
    gmEndpoint: "freight/customer",
    routeKeys: ["customer", "customers", "freight_customer", "freight-customer", "ms_customer", "ff_customer"],
    keyField: "customer_code",
    fieldsPerRow: 3,
    fields: [
      { name: "customer_code", label: "Customer Code", required: true, disabledOnEdit: true, width: 150, tab: "basic", section: "Identity" },
      { name: "customer_name", label: "Customer Name", required: true, width: 280, tab: "basic", section: "Identity" },
      { name: "prin_code", label: "Principal (Optional)", dropdownParam: "DROP_DOWN_PRINCIPAL", dropdownValueKey: "prin_code", dropdownDisplayFields: ["prin_code", "prin_name"], dropdownDisplaySeparator: " - ", width: 200, tab: "basic", section: "Identity" },
      { name: "partner_type", label: "Party Type", type: "select", options: partyType, width: 150, tab: "basic", section: "Identity" },
      { name: "status", label: "Status", type: "select", options: activeStatus, width: 120, tab: "basic", section: "Identity" },
      { name: "curr_code", label: "Currency", dropdownParam: "DROP_DOWN_CURRENCY", dropdownValueKey: "curr_code", dropdownDisplayFields: ["curr_code", "curr_name"], dropdownDisplaySeparator: " - ", width: 130, tab: "basic", section: "Finance" },
      { name: "payment_terms", label: "Payment Terms", width: 150, tab: "basic", section: "Finance" },
      { name: "credit_limit", label: "Credit Limit", type: "number", width: 140, tab: "basic", section: "Finance" },
      { name: "contact_person", label: "Contact Person", width: 180, tab: "contact", section: "Primary Contact" },
      { name: "tel_no", label: "Telephone", width: 150, tab: "contact", section: "Primary Contact" },
      { name: "fax_no", label: "Fax", width: 150, tab: "contact", section: "Primary Contact", table: false },
      { name: "email", label: "Email", type: "email", width: 220, tab: "contact", section: "Primary Contact" },
      { name: "addr1", label: "Address 1", width: 260, tab: "address", section: "Address", table: false },
      { name: "addr2", label: "Address 2", width: 260, tab: "address", section: "Address", table: false },
      { name: "addr3", label: "Address 3", width: 260, tab: "address", section: "Address", table: false },
      { name: "addr4", label: "Address 4", width: 260, tab: "address", section: "Address", table: false },
      { name: "city", label: "City", dropdownParam: "DROP_DOWN_CITY", dropdownCodeMap: { country_code: "code1" }, dropdownDisplayFields: ["label"], dropdownValueKey: "value", placeholder: "Search or select city...", width: 160, tab: "address", section: "Address" },
      { name: "country_code", label: "Country", dropdownParam: "DROP_DOWN_COUNTRY", dropdownValueKey: "country_code", dropdownDisplayFields: ["country_code", "country_name"], dropdownDisplaySeparator: " - ", width: 150, tab: "address", section: "Address" },
    ],
    defaults: { status: "A", partner_type: "C" },
    // formTabs removed for single-page layout
    deleteConfig: disableDelete,
  },

  forwarder: {
    title: "Forwarder Master",
    subtitle: "Maintain forwarding agents with address, contact, currency, and payment details.",
    master: "freight-forwarder",
    gmEndpoint: "freight/forwarder",
    routeKeys: ["forwarder", "forwarders", "freight_forwarder", "freight-forwarder", "ms_forwarder"],
    keyField: "forwarder_code",
    fieldsPerRow: 3,
    fields: [
      { name: "forwarder_code", label: "Forwarder Code", autoGenerated: true, disabledOnEdit: true, width: 160, tab: "basic", section: "Identity" },
      { name: "forwarder_name", label: "Forwarder Name", required: true, width: 280, tab: "basic", section: "Identity" },
      { name: "partner_type", label: "Party Type", type: "select", options: partyType, width: 150, tab: "basic", section: "Identity" },
      { name: "status", label: "Status", type: "select", options: activeStatus, width: 120, tab: "basic", section: "Identity" },
      { name: "curr_code", label: "Currency", dropdownParam: "DROP_DOWN_CURRENCY", dropdownValueKey: "curr_code", dropdownDisplayFields: ["curr_code", "curr_name"], dropdownDisplaySeparator: " - ", width: 130, tab: "basic", section: "Finance" },
      { name: "payment_terms", label: "Payment Terms", width: 150, tab: "basic", section: "Finance" },
      { name: "forwarder_contact1", label: "Contact 1", width: 180, tab: "contact", section: "Contacts" },
      { name: "forwarder_telno1", label: "Telephone 1", width: 150, tab: "contact", section: "Contacts" },
      { name: "forwarder_email1", label: "Email 1", type: "email", width: 220, tab: "contact", section: "Contacts" },
      { name: "forwarder_contact2", label: "Contact 2", width: 180, tab: "contact", section: "Contacts", table: false },
      { name: "forwarder_telno2", label: "Telephone 2", width: 150, tab: "contact", section: "Contacts", table: false },
      { name: "forwarder_email2", label: "Email 2", type: "email", width: 220, tab: "contact", section: "Contacts", table: false },
      { name: "forwarder_addr1", label: "Address 1", width: 260, tab: "address", section: "Address", table: false },
      { name: "forwarder_addr2", label: "Address 2", width: 260, tab: "address", section: "Address", table: false },
      { name: "forwarder_addr3", label: "Address 3", width: 260, tab: "address", section: "Address", table: false },
      { name: "forwarder_addr4", label: "Address 4", width: 260, tab: "address", section: "Address", table: false },
      { name: "forwarder_city", label: "City", dropdownParam: "DROP_DOWN_CITY", dropdownCodeMap: { country_code: "code1" }, dropdownDisplayFields: ["label"], dropdownValueKey: "value", placeholder: "Search or select city...", width: 160, tab: "address", section: "Address" },
      { name: "country_code", label: "Country", dropdownParam: "DROP_DOWN_COUNTRY", dropdownValueKey: "country_code", dropdownDisplayFields: ["country_code", "country_name"], dropdownDisplaySeparator: " - ", width: 150, tab: "address", section: "Address" },
    ],
    defaults: { status: "A", partner_type: "F" },
    // formTabs removed for single-page layout
    deleteConfig: disableDelete,
  },

  broker: {
    title: "Broker Master",
    subtitle: "Maintain broker and partner contact, address, tax TRN, and GL account details.",
    master: "freight-broker",
    gmEndpoint: "freight/broker",
    routeKeys: ["broker", "brokers", "partner", "freight_broker", "freight-broker", "ms_broker"],
    keyField: "broker_code",
    fieldsPerRow: 3,
    fields: [
      // Identity
      { name: "broker_code", label: "Broker Code", autoGenerated: true, disabledOnEdit: true, width: 140, maxLength: 5, colSpan: 1, tab: "basic", section: "Identity" },
      { name: "broker_name", label: "Broker Name", required: true, width: 260, maxLength: 110, colSpan: 2, tab: "basic", section: "Identity" },
      { name: "partner_type", label: "Partner Type", type: "select", options: [
        { label: "Broker", value: "B" },
        { label: "Partner", value: "P" },
        { label: "Agent", value: "A" },
        { label: "Forwarder", value: "F" },
        { label: "Customer", value: "C" },
      ], width: 130, colSpan: 1, tab: "basic", section: "Identity" },
      { name: "broker_stat", label: "Status", type: "select", options: [
        { label: "Active", value: "Y" },
        { label: "Inactive", value: "N" },
      ], width: 110, colSpan: 1, tab: "basic", section: "Identity" },
      { name: "price_check", label: "Price Check", type: "select", options: [
        { label: "Yes", value: "Y" },
        { label: "No", value: "N" },
      ], width: 110, colSpan: 1, tab: "basic", section: "Identity" },
      { name: "country_code", label: "Country", dropdownParam: "DROP_DOWN_COUNTRY", dropdownValueKey: "country_code", dropdownDisplayFields: ["country_code", "country_name"], dropdownDisplaySeparator: " - ", width: 150, maxLength: 5, colSpan: 2, tab: "basic", section: "Identity" },
      { name: "broker_city", label: "City", dropdownParam: "DROP_DOWN_CITY", dropdownCodeMap: { country_code: "code1" }, dropdownDisplayFields: ["label"], dropdownValueKey: "value", placeholder: "Search or select city...", width: 150, maxLength: 50, colSpan: 2, tab: "basic", section: "Identity" },
      { name: "territory_code", label: "Territory", dropdownParam: "DROP_DOWN_TERRITORY", dropdownValueKey: "territory_code", dropdownDisplayFields: ["territory_code", "territory_name"], dropdownDisplaySeparator: " - ", width: 150, maxLength: 10, colSpan: 2, tab: "basic", section: "Identity" },

      // Finance & Tax Information (Row 1: Currency[1], GL Account[2], Payment Terms[1], Credit Limit[2] = 6 cols; Row 2: Tax TRN[2], Tax Reg[1], Tax Country[2], In Zone[1] = 6 cols)
      { name: "curr_code", label: "Currency", dropdownParam: "DROP_DOWN_CURRENCY", dropdownValueKey: "curr_code", dropdownDisplayFields: ["curr_code", "curr_name"], dropdownDisplaySeparator: " - ", width: 130, maxLength: 3, colSpan: 1, tab: "finance", section: "Finance & Tax Details" },
      { name: "broker_acref", label: "GL Account", dropdownParam: "DROP_DOWN_AC_CODES", dropdownValueKey: "ac_code", dropdownDisplayFields: ["ac_code", "ac_name"], dropdownDisplaySeparator: " - ", width: 260, maxLength: 10, colSpan: 2, tab: "finance", section: "Finance & Tax Details" },
      { name: "payment_terms", label: "Payment Terms (Days)", type: "number", width: 140, colSpan: 1, tab: "finance", section: "Finance & Tax Details" },
      { name: "broker_credit", label: "Credit Limit", type: "number", width: 140, colSpan: 2, tab: "finance", section: "Finance & Tax Details" },
      { name: "trn_no", label: "Tax TRN", width: 150, maxLength: 30, colSpan: 2, tab: "finance", section: "Finance & Tax Details" },
      { name: "tax_registrd", label: "Tax Registered", type: "select", options: [
        { label: "Yes", value: "Y" },
        { label: "No", value: "N" },
      ], width: 120, colSpan: 1, tab: "finance", section: "Finance & Tax Details" },
      { name: "tax_country_code", label: "Tax Country", dropdownParam: "DROP_DOWN_COUNTRY", dropdownValueKey: "country_code", dropdownDisplayFields: ["country_code", "country_name"], dropdownDisplaySeparator: " - ", width: 150, maxLength: 5, colSpan: 2, tab: "finance", section: "Finance & Tax Details" },
      { name: "prin_infze", label: "In Designated Zone", type: "select", options: [
        { label: "Yes", value: "Y" },
        { label: "No", value: "N" },
      ], width: 130, colSpan: 1, tab: "finance", section: "Finance & Tax Details" },

      // Address Details
      { name: "broker_addr1", label: "Address 1", width: 250, maxLength: 50, tab: "address", section: "Address Details", table: false },
      { name: "broker_addr2", label: "Address 2", width: 250, maxLength: 50, tab: "address", section: "Address Details", table: false },
      { name: "broker_addr3", label: "Address 3", width: 250, maxLength: 50, tab: "address", section: "Address Details", table: false },
      { name: "broker_addr4", label: "Address 4", width: 250, maxLength: 50, tab: "address", section: "Address Details", table: false },

      // Contact Details (Clean Primary Contact)
      { name: "broker_contact1", label: "Contact Person", width: 180, maxLength: 50, tab: "contact", section: "Contact Details" },
      { name: "broker_telno1", label: "Telephone", width: 150, maxLength: 50, tab: "contact", section: "Contact Details" },
      { name: "broker_faxno1", label: "Fax", width: 140, maxLength: 50, tab: "contact", section: "Contact Details", table: false },
      { name: "broker_email1", label: "Email", type: "email", width: 220, maxLength: 50, tab: "contact", section: "Contact Details" },

      // Customs & License
      { name: "broker_imp_code", label: "Customs Broker Code", width: 160, maxLength: 25, tab: "customs", section: "Customs & License" },
      { name: "broker_lic_no", label: "License No", width: 150, maxLength: 25, tab: "customs", section: "Customs & License" },
      { name: "broker_lic_type", label: "License Type", width: 150, maxLength: 25, tab: "customs", section: "Customs & License" },
      { name: "importer_code", label: "Importer Code", width: 150, maxLength: 40, tab: "customs", section: "Customs & License" },
    ],
    // formTabs removed for single-page layout
    deleteConfig: disableDelete,
  },

  transporter: {
    title: "Transporter Master",
    subtitle: "Maintain transporter contact, address, tax TRN, and GL account details.",
    master: "freight-transporter",
    gmEndpoint: "freight/transporter",
    routeKeys: ["transporter", "transporters", "freight_transporter", "freight-transporter", "ms_transporter", "tp_transporter", "transport_transporter"],
    keyField: "transporter_code",
    fieldsPerRow: 3,
    fields: [
      // Identity (Row 1: Code[1], Name[2], Type[1], Country[2] = 6 cols; Row 2: City[3], Territory[3] = 6 cols)
      { name: "transporter_code", label: "Transporter Code", autoGenerated: true, disabledOnEdit: true, width: 140, maxLength: 10, colSpan: 1, tab: "basic", section: "Identity" },
      { name: "transporter_name", label: "Transporter Name", required: true, width: 260, maxLength: 50, colSpan: 2, tab: "basic", section: "Identity" },
      { name: "transporter_type", label: "Transporter Type", type: "select", options: [
        { label: "Subcontractor", value: "SUBCON" },
        { label: "Own Fleet", value: "OWN" },
      ], width: 140, colSpan: 1, tab: "basic", section: "Identity" },
      { name: "country_code", label: "Country", dropdownParam: "DROP_DOWN_COUNTRY", dropdownValueKey: "country_code", dropdownDisplayFields: ["country_code", "country_name"], dropdownDisplaySeparator: " - ", width: 150, maxLength: 5, colSpan: 2, tab: "basic", section: "Identity" },
      { name: "trns_city", label: "City", dropdownParam: "DROP_DOWN_CITY", dropdownCodeMap: { country_code: "code1" }, dropdownDisplayFields: ["label"], dropdownValueKey: "value", placeholder: "Search or select city...", width: 150, maxLength: 30, colSpan: 3, tab: "basic", section: "Identity" },
      { name: "territory_code", label: "Territory", dropdownParam: "DROP_DOWN_TERRITORY", dropdownValueKey: "territory_code", dropdownDisplayFields: ["territory_code", "territory_name"], dropdownDisplaySeparator: " - ", width: 150, maxLength: 10, colSpan: 3, tab: "basic", section: "Identity" },

      // Finance & Tax Information (Row 1: GL Account[3], Tax TRN[2], Tax Reg[1] = 6 cols; Row 2: Tax Country[3], In Zone[3] = 6 cols)
      { name: "ac_code", label: "GL Account", dropdownParam: "DROP_DOWN_AC_CODES", dropdownValueKey: "ac_code", dropdownDisplayFields: ["ac_code", "ac_name"], dropdownDisplaySeparator: " - ", width: 260, maxLength: 15, colSpan: 3, tab: "finance", section: "Finance & Tax Details" },
      { name: "trn_no", label: "Tax TRN", width: 150, maxLength: 30, colSpan: 2, tab: "finance", section: "Finance & Tax Details" },
      { name: "tax_registrd", label: "Tax Registered", type: "select", options: [
        { label: "Yes", value: "Y" },
        { label: "No", value: "N" },
      ], width: 120, colSpan: 1, tab: "finance", section: "Finance & Tax Details" },
      { name: "tax_country_code", label: "Tax Country", dropdownParam: "DROP_DOWN_COUNTRY", dropdownValueKey: "country_code", dropdownDisplayFields: ["country_code", "country_name"], dropdownDisplaySeparator: " - ", width: 150, maxLength: 5, colSpan: 3, tab: "finance", section: "Finance & Tax Details" },
      { name: "prin_infze", label: "In Designated Zone", type: "select", options: [
        { label: "Yes", value: "Y" },
        { label: "No", value: "N" },
      ], width: 130, colSpan: 3, tab: "finance", section: "Finance & Tax Details" },

      // Address Details
      { name: "trns_addr1", label: "Address 1", width: 250, maxLength: 50, tab: "address", section: "Address Details", table: false },
      { name: "trns_addr2", label: "Address 2", width: 250, maxLength: 50, tab: "address", section: "Address Details", table: false },
      { name: "trns_addr3", label: "Address 3", width: 250, maxLength: 50, tab: "address", section: "Address Details", table: false },
      { name: "trns_addr4", label: "Address 4", width: 250, maxLength: 50, tab: "address", section: "Address Details", table: false },

      // Contact Details
      { name: "trns_contact1", label: "Contact Person", width: 180, maxLength: 50, tab: "contact", section: "Contact Details" },
      { name: "trns_telno1", label: "Telephone", width: 150, maxLength: 20, tab: "contact", section: "Contact Details" },
      { name: "trns_faxno1", label: "Fax", width: 140, maxLength: 20, tab: "contact", section: "Contact Details", table: false },
      { name: "trns_email1", label: "Email", type: "email", width: 220, maxLength: 50, tab: "contact", section: "Contact Details" },
    ],
    // formTabs removed for single-page layout
    deleteConfig: disableDelete,
  },

  port: {
    title: "Freight Port Master",
    subtitle: "Maintain sea, air, and road port codes used in freight routing.",
    master: "freight-port",
    gmEndpoint: "freight/port",
    routeKeys: ["port", "ports", "freight_port", "freight-port", "ms_port"],
    keyField: "port_code",
    fieldsPerRow: 3,
    fields: [
      { name: "port_code", label: "Port Code", required: true, disabledOnEdit: true, width: 140 },
      { name: "port_name", label: "Port Name", required: true, width: 260 },
      { name: "country_code", label: "Country", dropdownParam: "DROP_DOWN_COUNTRY", dropdownValueKey: "country_code", dropdownDisplayFields: ["country_code", "country_name"], dropdownDisplaySeparator: " - ", width: 150 },
      { name: "trp_mode", label: "Transport Mode", type: "select", options: transportMode, width: 150 },
    ],
    deleteConfig: disableDelete,
  },

  airline: {
    title: "Airline Master",
    subtitle: "Maintain airline identity, contact, and airway communication details.",
    master: "freight-airline",
    gmEndpoint: "freight/airline",
    routeKeys: ["airline", "airlines", "freight_airline", "freight-airline", "ms_airline"],
    keyField: "airline_code",
    fieldsPerRow: 3,
    fields: [
      { name: "airline_code", maxLength: 5, label: "Airline Code", required: true, disabledOnEdit: true, width: 150 },
      { name: "airline_name", maxLength: 50, label: "Airline Name", required: true, width: 280 },
      { name: "airline_no", maxLength: 25, label: "Airline No", width: 140 },
      { name: "contact_person", maxLength: 50, label: "Contact Person", width: 180 },
      { name: "tel_no", maxLength: 20, label: "Telephone", width: 150 },
      { name: "email", maxLength: 25, label: "Email", type: "email", width: 220 },
      { name: "address", maxLength: 200, label: "Address", table: false },
      { name: "fax_no", maxLength: 20, label: "Fax", table: false },
    ],
    deleteConfig: disableDelete,
  },

  line: {
    title: "Shipping Line Master",
    subtitle: "Maintain shipping line codes used by vessel and sea freight jobs.",
    master: "freight-line",
    gmEndpoint: "freight/line",
    routeKeys: ["line", "lines", "shipping_line", "shipping-line", "freight_line", "freight-line", "ms_line"],
    keyField: "line_code",
    fields: [
      { name: "line_code", label: "Line Code", required: true, disabledOnEdit: true, width: 140 },
      { name: "line_name", label: "Line Name", required: true, width: 280 },
      { name: "status", label: "Status", type: "select", options: activeStatus, width: 120 },
    ],
    defaults: { status: "A" },
    deleteConfig: disableDelete,
  },

  vessel: {
    title: "Vessel Master",
    subtitle: "Maintain vessel identity, shipping line, and contact details.",
    master: "freight-vessel",
    gmEndpoint: "freight/vessel",
    routeKeys: ["vessel", "vessels", "freight_vessel", "freight-vessel", "ms_vessel"],
    keyField: "vessel_code",
    fieldsPerRow: 3,
    fields: [
      { name: "vessel_code", label: "Vessel Code", required: true, disabledOnEdit: true, width: 150 },
      { name: "vessel_name", label: "Vessel Name", required: true, width: 260 },
      { name: "line_code", label: "Line", dropdownParam: "DROP_DOWN_LINE", dropdownValueKey: "line_code", dropdownDisplayFields: ["line_code", "line_name"], dropdownDisplaySeparator: " - ", width: 150 },
      { name: "contact_person", label: "Contact Person", width: 180 },
      { name: "tel_no", label: "Telephone", width: 150 },
      { name: "email", label: "Email", type: "email", width: 220 },
      { name: "address", label: "Address", table: false },
      { name: "fax_no", label: "Fax", table: false },
    ],
    deleteConfig: disableDelete,
  },

  activity: {
    title: "Freight Activity Master",
    subtitle: "Maintain freight activity codes, groups, charge linkage, and transport mode.",
    master: "freight-activity",
    gmEndpoint: "freight/activity",
    routeKeys: ["activity", "activities", "freight_activity", "freight-activity", "ms_activity", "ff_activity"],
    keyField: "activity_code",
    fieldsPerRow: 3,
    // fields: [
    //   { name: "activity_code", label: "Activity Code", required: true, disabledOnEdit: true, width: 150, maxLength: 5, tab: "basic", section: "Identity" },
    //   { name: "activity", label: "Activity Name", required: true, width: 280, tab: "basic", section: "Identity" },
    //   { name: "activity_group_code", label: "Activity Group", dropdownParam: "DROP_DOWN_ACTIVITY_GROUP", dropdownValueKey: "activity_group_code", dropdownDisplayFields: ["activity_group_code", "act_group_name"], dropdownDisplaySeparator: " - ", width: 170, tab: "basic", section: "Identity", required: true },
    //   // { name: "activity_subgroup_code", label: "Activity Subgroup", dropdownParam: "DROP_DOWN_ACTIVITY_SUBGROUP", dropdownValueKey: "activity_subgroup_code", dropdownDisplayFields: ["activity_subgroup_code", "act_subgroup_name"], dropdownDisplaySeparator: " - ", width: 180, tab: "basic", section: "Classification" },
    //   { name: "charge_code", label: "Income Account (Sales GL)", dropdownParam: "Account_AC_CODE_Serach", dropdownValueKey: "ac_code", dropdownDisplayFields: ["ac_code", "ac_name"], dropdownDisplaySeparator: " - ", width: 280, tab: "billing", section: "Billing", required: true },
    //   // { name: "exp_code", label: "Expense Account (Cost GL)", dropdownParam: "Account_AC_CODE_Serach", dropdownValueKey: "ac_code", dropdownDisplayFields: ["ac_code", "ac_name"], dropdownDisplaySeparator: " - ", width: 190, tab: "billing", section: "Billing", required: true },
    //   { name: "bill", label: "Bill Rate", type: "number", min: 0, width: 140, tab: "billing", section: "Billing" },
    //   { name: "cost", label: "Cost Rate", type: "number", min: 0, width: 140, tab: "billing", section: "Billing" },
    //   // { name: "uom_code", label: "UOM", dropdownParam: "DROP_DOWN_UOM", dropdownValueKey: "uom_code", dropdownDisplayFields: ["uom_code", "uom_name"], dropdownDisplaySeparator: " - ", width: 130, tab: "billing", section: "Billing" },
    //   { name: "status", label: "Status", type: "select", options: activeStatus, width: 120, tab: "billing", section: "Billing" },
    // ],
    // defaults: { status: "A" },

    fields: [
  { name: "activity_code", label: "Activity Code", required: true, disabledOnEdit: true, width: 150, maxLength: 5, tab: "basic", section: "Identity" },
  { name: "activity", label: "Activity Name", required: true, width: 280, tab: "basic", section: "Identity" },
  { name: "activity_group_code", label: "Activity Group", dropdownParam: "DROP_DOWN_ACTIVITY_GROUP", dropdownValueKey: "activity_group_code", dropdownDisplayFields: ["activity_group_code", "act_group_name"], dropdownDisplaySeparator: " - ", width: 270, tab: "basic", section: "Identity", required: true },
  { name: "mandatory_flag", label: "Mandatory", type: "select", options: yesNo, width: 10, tab: "basic", section: "Identity" },
  { name: "charge_code", label: "Income Account (Sales GL)", dropdownParam: "Account_AC_CODE_Serach", dropdownValueKey: "ac_code", dropdownDisplayFields: ["ac_code", "ac_name"], dropdownDisplaySeparator: " - ", width: 250, colSpan: 2, tab: "billing", section: "Billing", required: true },
  // { name: "wip_code", label: "WIP Code", dropdownParam: "Account_AC_CODE_Serach", dropdownValueKey: "ac_code", dropdownDisplayFields: ["ac_code", "ac_name"], dropdownDisplaySeparator: " - ", width: 420, colSpan: 3, tab: "billing", section: "Billing" },
  { name: "wip_code", label: "WIP Code", width: 150, tab: "billing", section: "Billing" },
  { name: "cost", label: "Cost Rate", type: "number", min: 0, width: 140, tab: "billing", section: "Billing" },
  { name: "bill", label: "Bill Rate", type: "number", min: 0, width: 140, tab: "billing", section: "Billing" },
  // { name: "uom_code", label: "UOM", dropdownParam: "DROP_DOWN_UOM", dropdownValueKey: "uom_code", dropdownDisplayFields: ["uom_code", "uom_name"], dropdownDisplaySeparator: " - ", width: 130, tab: "billing", section: "Billing" },
  { name: "tax_type", label: "VAT", type: "select", options: vatType, width: 160, tab: "billing", section: "Billing",
    onValueChange: (v) => ({ tax_perc: vatDefaultPerc[String(v)] ?? 0 }) },
  { name: "tax_perc", label: "VAT %", type: "number", width: 80, tab: "billing", section: "Billing", disabledWhen: (f) => String(f.tax_type || "N") !== "S" },
  { name: "status", label: "Status", type: "select", options: activeStatus, width: 80, tab: "billing", section: "Billing" },
],
defaults: { status: "A", mandatory_flag: "N", tax_type: "N", tax_perc: 0 },
    customLoad: async (user) => {
      const typedUser = user as { loginid: string; company_code: string };
      const data = await executeWmsInboundSql(`
        SELECT a.company_code, a.activity_code, a.activity, a.activity_group_code, g.act_group_name,
               a.activity_subgroup_code, s.act_subgroup_name, a.uom AS uom_code,
               a.income_code AS charge_code, a.exp_code, a.wip_code, a.mandatory_flag,
               a.tx_compnt_1_expmt AS tax_type, NVL(a.tx_compnt_1_perc, 0) AS tax_perc,
               NVL(a.bill, 0) AS bill, NVL(a.cost, 0) AS cost,
               CASE WHEN NVL(a.freeze_flag, 'N') = 'Y' THEN 'I' ELSE 'A' END AS status
        FROM ms_activity a
        LEFT JOIN ms_activity_group g ON g.company_code = a.company_code AND g.activity_group_code = a.activity_group_code
        LEFT JOIN ms_activity_subgroup s ON s.company_code = a.company_code AND s.activity_subgroup_code = a.activity_subgroup_code
        WHERE a.company_code = '${typedUser.company_code}'
        ORDER BY a.user_dt DESC NULLS LAST, a.activity_code ASC
      `);
      return {
        tableData: data as Record<string, unknown>[],
        count: data.length,
      };
    },
    customSave: async (form, context) => {
      const { editMode, original, user } = context;
      const typedUser = user as { loginid: string; company_code: string };
      const code = (editMode ? (original?.activity_code ?? form.activity_code) : form.activity_code) as string;
      const name = (form.activity || form.activity_name) as string;
      const groupCode = (form.activity_group_code || form.act_group_code) as string;
      const subGroupCode = (form.activity_subgroup_code || form.act_subgroup_code || "") as string;
      const chargeCode = (form.charge_code || form.income_code || "") as string;
      const uom = (form.uom_code || form.uom || "") as string;
      const expCode = (form.exp_code || form.exp_account_code || "") as string;
      const isFrozen = form.status === "I" ? "Y" : "N";
      const cost = Number(form.cost || 0);
      const bill = Number(form.bill || 0);
      if (cost < 0) throw new Error("Default Cost Rate cannot be negative.");
      if (bill < 0) throw new Error("Default Bill Rate cannot be negative.");
      if (!chargeCode || !chargeCode.trim()) throw new Error("Income Account (Sales GL) is compulsory. Please select an account.");
     
      const taxType = String(form.tax_type || "N");
      const taxPerc = taxType === "S" ? Number(form.tax_perc || 0) : 0;
      if (taxPerc < 0 || taxPerc > 100) throw new Error("VAT % must be between 0 and 100.");

      await freightSave({
        parameter: "freight_activity",
        loginid: typedUser.loginid,
        code1: typedUser.company_code,
        val1s1: code,
        val1s2: name,
        val1s3: groupCode,
        val1s4: subGroupCode,
        val1s5: uom,
        val1s6: chargeCode,
        val1s7: expCode,
        val1s8: isFrozen,
        val1s9: String(form.mandatory_flag || "N"),
        val1s10: String(form.wip_code || ""),
        val1s11: taxType,
        val1n1: cost,
        val1n2: bill,
        val1n3: taxPerc,
        wval1s1: code,
      });
    },
    customDelete: async (row, user) => {
      const typedUser = user as { loginid: string; company_code: string };
      await freightDelete({
        parameter: "freight_activity",
        loginid: typedUser.loginid,
        code1: typedUser.company_code,
        code2: (row.activity_code || row.ACTIVITY_CODE) as string,
      });
    },
    deleteConfig: { mode: "registered", payload: (row) => [row.activity_code] },
  },

  activityGroup: {
    fieldsPerRow: 4,
    title: "Activity Group Master",
    subtitle: "Maintain freight activity groups, validation behavior, accounting links, and reporting group.",
    master: "activitygroup",
    gmEndpoint: "activitygroup",
    routeKeys: ["activitygroup", "activity_group", "activity-group", "freight_activity_group", "freight-activity-group"],
    keyField: "activity_group_code",
    fields: [
      { name: "activity_group_code", label: "Activity Group Code", required: true, disabledOnEdit: true, width: 180, maxLength: 5 },
      { name: "act_group_name", label: "Activity Group Name", required: true, width: 260 },
      { name: "mandatory_flag", label: "Mandatory", type: "select", options: yesNo, width: 120 },
      { name: "validate_flag", label: "Validate", type: "select", options: yesNo, width: 120 },
      { name: "act_group_type", label: "Group Type", width: 140, maxLength: 2 },
      { name: "account_code", label: "Account Code", dropdownParam: "Account_AC_CODE_Serach", dropdownDisplayFields: ["ac_code", "ac_name"], dropdownValueKey: "ac_code", width: 150, required: true },
      { name: "alternate_accode", label: "Alternate Account", width: 160 },
      { name: "exp_account_code", label: "Expense Account", dropdownParam: "Account_AC_CODE_Serach", dropdownDisplayFields: ["ac_code", "ac_name"], dropdownValueKey: "ac_code", width: 160, required: true },
      { name: "freight_flag", label: "Freight", type: "select", options: yesNo, width: 110 },
      { name: "sw_flag", label: "SW Flag", type: "select", options: yesNo, width: 110 },
      { name: "rpt_group_name", label: "Report Group", width: 180 },
      { name: "sort_order", label: "Sort Order", type: "number", width: 120 },
      { name: "cost_group", label: "Cost Group", width: 140, maxLength: 1 },
      { name: "sac_code", label: "SAC Code", width: 140 },
    ],
    defaults: { mandatory_flag: "N", validate_flag: "N", freight_flag: "Y", sw_flag: "N" },
    customLoad: async (user) => {
      const typedUser = user as { loginid: string; company_code: string };
      const data = await executeWmsInboundSql(`
        SELECT *
        FROM MS_ACTIVITY_GROUP
        WHERE COMPANY_CODE = '${typedUser.company_code}'
        ORDER BY SORT_ORDER NULLS LAST, ACTIVITY_GROUP_CODE
      `);
      return {
        tableData: data as Record<string, unknown>[],
        count: data.length,
      };
    },
    customSave: async (form, context) => {
      const { editMode, original, user } = context;
      const typedUser = user as { loginid: string; company_code: string };

      await executeDynamicMutation({
        loginid: typedUser.loginid,
        parameter: "ACTIVITY_GROUP_INS_UPD",

        val1s1: (editMode
          ? (original?.activity_group_code ?? form.activity_group_code)
          : undefined) as string | undefined,

        val1s2: form.act_group_name as string,
        val1s3: form.mandatory_flag as string,
        val1s4: form.validate_flag as string,
        val1s5: form.account_code as string,
        val1s6: form.act_group_type as string,
        val1s7: form.alternate_accode as string,
        val1s8: form.exp_account_code as string,
        val1s9: form.freight_flag as string,
        val1s10: form.rpt_group_name as string,

        val1n1: form.sort_order as number,

        wval1s1: typedUser.company_code,
        wval1s2: (editMode
          ? original?.activity_group_code
          : form.activity_group_code) as string,

        wval1s3: form.sw_flag as string,
        wval1s4: form.cost_group as string,
        wval1s5: (form.sac_code as string) ?? null,
      });
    },
    deleteConfig: { mode: "registered", payload: (row) => [row.activity_group_code] },
  },

  activitySubgroup: {
    title: "Activity Sub Group Master",
    subtitle: "Maintain activity sub groups linked with activity groups.",
    master: "activitysubgroup",
    gmEndpoint: "activitysubgroup",
    routeKeys: ["activitysubgroup", "activity_subgroup", "activity-subgroup", "freight_activity_subgroup", "freight-activity-subgroup", "ms_activity_subgroup"],
    keyField: "activity_subgroup_code",
    fields: [
      { name: "activity_subgroup_code", label: "Sub Group Code", required: true, disabledOnEdit: true, width: 170, maxLength: 5 },
      { name: "act_subgroup_name", label: "Sub Group Name", required: true, width: 260 },
      { name: "act_group_code", label: "Activity Group Code", required: true, width: 180, maxLength: 5, dropdownParam: "DROP_DOWN_ACTIVITY_GROUP", dropdownDisplayFields: ["activity_group_code", "act_group_name"], dropdownLabelKey: "act_group_name", dropdownValueKey: "activity_group_code" },
    ],
    customLoad: async (user) => {
      const typedUser = user as { loginid: string; company_code: string };
      const data = await executeWmsInboundSql(`
        SELECT s.company_code, s.activity_subgroup_code, s.act_subgroup_name, s.act_group_code, g.act_group_name
        FROM MS_ACTIVITY_SUBGROUP s
        LEFT JOIN MS_ACTIVITY_GROUP g ON g.company_code = s.company_code AND g.activity_group_code = s.act_group_code
        WHERE s.COMPANY_CODE = '${typedUser.company_code}'
        ORDER BY s.ACTIVITY_SUBGROUP_CODE
      `);
      return {
        tableData: data as Record<string, unknown>[],
        count: data.length,
      };
    },
    customSave: async (form, context) => {
      const { editMode, original, user } = context;
      const typedUser = user as { loginid: string; company_code: string };
      const code = (editMode ? (original?.activity_subgroup_code ?? form.activity_subgroup_code) : form.activity_subgroup_code) as string;
      const name = (form.act_subgroup_name || form.activity_subgroup) as string;
      const groupCode = (form.act_group_code || form.activity_group_code) as string;

      await freightSave({
        parameter: "freight_activity_subgroup",
        loginid: typedUser.loginid,
        code1: typedUser.company_code,
        val1s1: code,
        val1s2: name,
        val1s3: groupCode,
        wval1s1: code,
      });
    },
    customDelete: async (row, user) => {
      const typedUser = user as { loginid: string; company_code: string };
      await freightDelete({
        parameter: "freight_activity_subgroup",
        loginid: typedUser.loginid,
        code1: typedUser.company_code,
        code2: (row.activity_subgroup_code || row.ACTIVITY_SUBGROUP_CODE) as string,
      });
    },
    deleteConfig: { mode: "registered", payload: (row) => [row.activity_subgroup_code] },
  },

  container: {
    title: "Container Master",
    subtitle: "Maintain container size/type, ISO code, capacity, and tare weight.",
    master: "freight-container",
    gmEndpoint: "freight/container",
    routeKeys: ["container", "containers", "freight_container", "freight-container", "ms_container"],
    keyField: "container_code",
    fieldsPerRow: 3,
    fields: [
      { name: "container_code", label: "Container Code", required: true, disabledOnEdit: true, width: 160 },
      { name: "container_name", label: "Container Name", required: true, width: 240 },
      { name: "container_type", label: "Type", width: 150 },
      { name: "iso_code", label: "ISO Code", width: 130 },
      { name: "teu", label: "TEU", type: "number", width: 110 },
      { name: "tare_weight", label: "Tare Weight", type: "number", width: 140 },
      { name: "max_weight", label: "Max Weight", type: "number", width: 140 },
      { name: "status", label: "Status", type: "select", options: activeStatus, width: 120 },
    ],
    defaults: { status: "A" },
    deleteConfig: disableDelete,
  },
};

export const freightMasterConfigs = Object.fromEntries(
  Object.entries(freightMasterDefinitions).map(([key, config]) => [key, withFreightProcedures(key, config)])
) as Record<string, FreightMasterConfig>;
