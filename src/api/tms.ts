import { api } from "./client";

export interface TMSDriver {
  EMP_ID: string;
  EMP_NAME: string;
  DEPT_CODE?: string;
  GRADE_CODE?: string;
  CATEGORY_CODE?: string;
  MOBILE_NO?: string;
  PHONE_NO?: string;
  E_MAIL?: string;
  PERMANENT_ADDRESS?: string;
  DRIVING_LIC_NO?: string;
  ISSUE_PLACE?: string;
  ISSUE_DATE?: string;
  VALID_UPTO?: string;
  EMPSTATUS_CODE?: string;
}

export interface TMSVehicle {
  VEHICLE_NO: string;
  VEHICLE_REGNO?: string;
  VEHICLE_TYPE?: string;
  VTYPE_NAME?: string;
  VEHICLE_WEIGHT?: number;
  VEHICLE_VOLUME?: number;
  TRANSPORTER_CODE?: string;
  VEHICLE_DESC?: string;
}

export interface TMSLocation {
  POINT_CODE: string;
  POINT_NAME: string;
  CITY_CODE?: string;
  COUNTRY_CODE?: string;
}

export interface TMSTransporter {
  TRANSPORTER_CODE: string;
  TRANSPORTER_NAME: string;
  TRANSPORTER_TYPE?: string;
  CONTACT_PERSON?: string;
  TEL_NO?: string;
}

export interface TMSTrailer {
  TRAILER_CODE: string;
  TRAILER_REGNO?: string;
  TRAILER_DESC?: string;
}

export interface TMSCustomer {
  CUST_CODE: string;
  CUST_NAME: string;
}

export interface TMSJob {
  JOB_NO: string | number;
  DOC_DATE?: string;
  REQUESTED_BY?: string;
  REMARKS?: string;
}

export interface TMSTripTicketDetail {
  SERIAL_NO?: number;
  serial_no?: number;

  CONTAINER_NO?: string;
  container_no?: string;

  CONTAINER_SIZE?: string | number;
  container_size?: string | number;

  CONTAINER_TYPE?: string;
  container_type?: string;

  SEAL_NO?: string;
  seal_no?: string;

  START_POINT?: string;
  start_point?: string;

  END_POINT?: string;
  end_point?: string;

  CUST_CODE?: string;
  cust_code?: string;

  ORDER_NO?: string;
  order_no?: string;

  ORDER_DATE?: string;
  order_date?: string;

  MARK_NUMBERS?: string;
  mark_numbers?: string;

  TOTAL_VOLUME?: number | string;
  total_volume?: number | string;

  TOTAL_TONNAGE?: number | string;
  total_tonnage?: number | string;

  VESSEL_NAME?: string;
  vessel_name?: string;

  VOYAGE_NO?: string;
  voyage_no?: string;

  TIME_IN?: string;
  time_in?: string;

  TIME_OUT?: string;
  time_out?: string;

  CONTROL_CODE?: string;
  control_code?: string;

  DELIVERY_POINT?: string;
  delivery_point?: string;

  UOC?: string;
  uoc?: string;

  MOC1?: string;
  moc1?: string;

  MOC2?: string;
  moc2?: string;

  ACT_CODE?: string;
  act_code?: string;

  QUANTITY?: number | string;
  quantity?: number | string;

  JOB_NO?: string;
  job_no?: string;

  REMARKS?: string;
  remarks?: string;
}

export interface TMSTripTicket {
  DOC_TYPE: string;
  DOC_NO: number;
  PARENT_DOC_NO?: string;
  DOC_DATE: string;
  TO_SUPPLIER_INVOICE_NO?: string;
  TX_CAT_CODE?: string;
  SALESMAN_CODE?: string;
  SALESMAN_NAME?: string;
  SECTOR_CODE?: string;
  SECTOR_NAME?: string;
  CLASSIFICATION?: string;
  START_POINT?: string;
  END_POINT?: string;
  TO_LOADING_POINT?: string;
  TO_UNLOADING_POINT?: string;
  DESTINATION?: string;
  LOAD_NO?: string;
  TRUCK_SIZE?: string;
  PRE_YARD_TIMEOUT?: string;
  YARD_TIMEIN?: string;
  
  //CONTROL_CODE?: string;
  START_DATE?: string;
  CONFIRM_DATE?: string;
  START_METER_READING?: number;
  END_METER_READING?: number;
  TOTAL_KM?: number;
  BUDGET_KM?: number;
  EMP_ID?: string;
  DRIVER_NAME?: string;
  VEHICLE_CODE?: string;
  TRAILER_CODE?: string;
  TRANSPORTER?: string;
  JOB_NO?: string;
  CUST_CODE?: string;
  BASE_AMOUNT?: number;
  ADVANCE_AMOUNT?: number;
  CONTAINER_NO?: string;
  CONFIRMED?: string;
  CANCELLED?: string;
  REMARKS?: string;
  items?: TMSTripTicketDetail[];
}

export interface TMSRequest {
  DOC_TYPE: string;
  DOC_NO: number;
  DOC_DATE: string;
  REQUESTED_BY?: string;
  REQUESTED_DATE?: string;
  JOB_TYPE?: string;
  DEPT_CODE?: string;
  PRIORITY?: string;
  REMARKS?: string;
  NO_OF_CONTAINER?: number;
  CONTAINER_TYPE?: string;
}

export interface TMSFuelFilling {
  DOC_NO: string;
  DOC_DATE: string;
  VEHICLE_CODE?: string;
  EMP_ID?: string;
  DRIVER_NAME?: string;
  METER_READING?: number;
  FUEL_TYPE?: string;
  QTY_GALLON?: number;
  UNIT_PRICE?: number;
  AMOUNT?: number;
  STATION_NAME?: string;
  LOCATION?: string;
  PAYMENT_MODE?: string;
  FUEL_CARD_NO?: string;
}

export interface TMSMaintenance {
  DOC_TYPE: string;
  DOC_NO: string;
  DOC_DATE: string;
  SERVICE_STATION_NAME?: string;
  VEHICLE_CODE?: string;
  CONTACT_PERSON?: string;
  PAYMENT_MODE?: string;
  SERVICE_TYPE?: string;
  EMP_ID?: string;
  DRIVER_NAME?: string;
  START_METER_READING?: number;
  END_METER_READING?: number;
  REMARKS?: string;
}

export interface TMSAccidentFine {
  DOC_TYPE: string;
  DOC_NO: string;
  DOC_DATE: string;
  VEHICLE_CODE?: string;
  EMP_ID?: string;
  DRIVER_NAME?: string;
  CLASSIFICATION?: string;
  FINE_CODE?: string;
  AMOUNT?: number;
  LOCATION?: string;
  ACCIDENT_STATUS?: string;
  ACCIDENT_DATE?: string;
  POLICE_REP_NO?: string;
  INSURANCE_CLAIM_NO?: string;
  REMARKS?: string;
}

export const tmsApi = {
  // Dashboard stats
  getDashboardStats: async () => {
    const res = await api.get("/api/tms/dashboard/stats");
    return res.data;
  },

  // Drivers
  getDrivers: async () => {
    const res = await api.get("/api/tms/drivers");
    return res.data;
  },
  saveDriver: async (data: any) => {
    const res = await api.post("/api/tms/drivers", data);
    return res.data;
  },
  deleteDriver: async (empId: string) => {
    const res = await api.delete(`/api/tms/drivers/${empId}`);
    return res.data;
  },

  // Vehicles
  getVehicles: async () => {
    const res = await api.get("/api/tms/vehicles");
    return res.data;
  },
  saveVehicle: async (data: any) => {
    const res = await api.post("/api/tms/vehicles", data);
    return res.data;
  },
  deleteVehicle: async (vehicleNo: string) => {
    const res = await api.delete(`/api/tms/vehicles/${vehicleNo}`);
    return res.data;
  },
  registerVehicleAsset: async (vehicleNo: string) => {
    const res = await api.post(`/api/tms/vehicles/${vehicleNo}/register-asset`);
    return res.data;
  },
  getVehicleTypes: async () => {
    const res = await api.get("/api/tms/vehicle-types");
    return res.data;
  },
  saveVehicleType: async (data: any) => {
    const res = await api.post("/api/tms/vehicle-types", data);
    return res.data;
  },
  deleteVehicleType: async (vtypeCode: string) => {
    const res = await api.delete(`/api/tms/vehicle-types/${vtypeCode}`);
    return res.data;
  },
  getLocations: async () => {
    const res = await api.get("/api/tms/locations");
    return res.data;
  },
  savePoint: async (data: any) => {
    const res = await api.post("/api/tms/locations", data);
    return res.data;
  },
  deletePoint: async (pointCode: string) => {
    const res = await api.delete(`/api/tms/locations/${pointCode}`);
    return res.data;
  },
  getTransporters: async () => {
    const res = await api.get("/api/tms/transporters");
    return res.data;
  },
  getTrailers: async () => {
    const res = await api.get("/api/tms/trailers");
    return res.data;
  },
  getCustomers: async () => {
    const res = await api.get("/api/tms/customers");
    return res.data;
  },
  getJobs: async () => {
    const res = await api.get("/api/tms/jobs");
    return res.data;
  },

  // Requests
  getRequests: async () => {
    const res = await api.get("/api/tms/requests");
    return res.data;
  },
  saveRequest: async (data: any) => {
    const res = await api.post("/api/tms/requests", data);
    return res.data;
  },
  deleteRequest: async (docNo: number, docType = "TR") => {
    const res = await api.delete(`/api/tms/requests/${docNo}?doc_type=${docType}`);
    return res.data;
  },

  // Trip Tickets
  getTripTickets: async () => {
    const res = await api.get("/api/tms/trip-tickets");
    return res.data;
  },
  getTripTicketById: async (docNo: number, docType = "TT") => {
    const res = await api.get(`/api/tms/trip-tickets/${docNo}?doc_type=${docType}`);
    return res.data;
  },
  saveTripTicket: async (data: any) => {
    const res = await api.post("/api/tms/trip-tickets", data);
    return res.data;
  },
  confirmTripTicket: async (docNo: number, data: any) => {
    const res = await api.put(`/api/tms/trip-tickets/${docNo}/confirm`, data);
    return res.data;
  },
  cancelTripTicket: async (docNo: number, data: any) => {
    const res = await api.put(`/api/tms/trip-tickets/${docNo}/cancel`, data);
    return res.data;
  },

  // Fuel Filling
  getFuelFilling: async () => {
    const res = await api.get("/api/tms/fuel-filling");
    return res.data;
  },
  saveFuelFilling: async (data: any) => {
    const res = await api.post("/api/tms/fuel-filling", data);
    return res.data;
  },
  deleteFuelFilling: async (docNo: string) => {
    const res = await api.delete(`/api/tms/fuel-filling/${docNo}`);
    return res.data;
  },

  // Maintenance
  getMaintenance: async () => {
    const res = await api.get("/api/tms/maintenance");
    return res.data;
  },
  saveMaintenance: async (data: any) => {
    const res = await api.post("/api/tms/maintenance", data);
    return res.data;
  },
  deleteMaintenance: async (docNo: string) => {
    const res = await api.delete(`/api/tms/maintenance/${docNo}`);
    return res.data;
  },

  // Accidents & Fines
  getAccidentsFines: async () => {
    const res = await api.get("/api/tms/accidents-fines");
    return res.data;
  },
  saveAccidentFine: async (data: any) => {
    const res = await api.post("/api/tms/accidents-fines", data);
    return res.data;
  },
  deleteAccidentFine: async (docNo: string) => {
    const res = await api.delete(`/api/tms/accidents-fines/${docNo}`);
    return res.data;
  },

  // Reports
  getReport: async (reportType: string, fromDate?: string, toDate?: string) => {
    const params = new URLSearchParams();
    if (fromDate) params.append("fromDate", fromDate);
    if (toDate) params.append("toDate", toDate);
    const res = await api.get(`/api/tms/reports/${reportType}?${params.toString()}`);
    return res.data;
  },

  // PowerBuilder Master APIs
  getFuelTypes: async () => {
    const res = await api.get("/api/tms/fuel-types");
    return res.data;
  },
  saveFuelType: async (data: any) => {
    const res = await api.post("/api/tms/fuel-types", data);
    return res.data;
  },
  deleteFuelType: async (code: string) => {
    const res = await api.delete(`/api/tms/fuel-types/${code}`);
    return res.data;
  },

  getRoutes: async () => {
    const res = await api.get("/api/tms/routes");
    return res.data;
  },
  saveRoute: async (data: any) => {
    const res = await api.post("/api/tms/routes", data);
    return res.data;
  },
  deleteRoute: async (rno: number, sno: number) => {
    const res = await api.delete(`/api/tms/routes/${rno}/${sno}`);
    return res.data;
  },

  getPolicyTypes: async () => {
    const res = await api.get("/api/tms/policy-types");
    return res.data;
  },
  savePolicyType: async (data: any) => {
    const res = await api.post("/api/tms/policy-types", data);
    return res.data;
  },
  deletePolicyType: async (code: string) => {
    const res = await api.delete(`/api/tms/policy-types/${code}`);
    return res.data;
  },

  getFineTypes: async () => {
    const res = await api.get("/api/tms/fine-types");
    return res.data;
  },
  saveFineType: async (data: any) => {
    const res = await api.post("/api/tms/fine-types", data);
    return res.data;
  },
  deleteFineType: async (code: string) => {
    const res = await api.delete(`/api/tms/fine-types/${code}`);
    return res.data;
  },

  getActivities: async () => {
    const res = await api.get("/api/tms/activities");
    return res.data;
  },

  getAssets: async () => {
    const res = await api.get("/api/tms/assets");
    return res.data;
  }
};
