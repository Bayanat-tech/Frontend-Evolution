import { tmsApi } from "../../api/tms";
import type { WmsSimpleMasterConfig } from "../wms/WmsSimpleMasterPage";

export const tmsMasterConfigs: Record<string, WmsSimpleMasterConfig> = {
  driver: {
    title: "Driver Master",
    subtitle: "Maintain transport fleet drivers, contact information, license, and status.",
    master: "tms-driver",
    gmEndpoint: "tms/drivers",
    keyField: "emp_id",
    routeKeys: ["drivers", "driver", "tms/masters/drivers", "tms-driver"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "emp_id",
        label: "Driver / Emp ID",
        required: true,
        disabledOnEdit: true,
        width: 140,
        maxLength: 20,
        section: "Driver Identity",
      },
      {
        name: "emp_name",
        label: "Driver Full Name",
        required: true,
        width: 250,
        maxLength: 60,
        section: "Driver Identity",
      },
      {
        name: "empstatus_code",
        label: "Status",
        type: "select",
        options: [
          { label: "Active", value: "ACTIVE" },
          { label: "Inactive", value: "INACTIVE" },
        ],
        width: 120,
        section: "Driver Identity",
      },
      {
        name: "mobile_no",
        label: "Mobile No",
        width: 150,
        maxLength: 20,
        section: "Contact Information",
      },
      {
        name: "phone_no",
        label: "Alt Phone / Tel",
        width: 150,
        maxLength: 20,
        section: "Contact Information",
      },
      {
        name: "e_mail",
        label: "Email Address",
        type: "email",
        width: 220,
        maxLength: 50,
        section: "Contact Information",
      },
      {
        name: "driving_lic_no",
        label: "Driving License No",
        width: 160,
        maxLength: 30,
        section: "License & Certification",
      },
      {
        name: "issue_place",
        label: "License Issue Place",
        width: 160,
        maxLength: 30,
        section: "License & Certification",
      },
      {
        name: "issue_date",
        label: "License Issue Date",
        type: "date",
        width: 150,
        section: "License & Certification",
      },
      {
        name: "valid_upto",
        label: "License Expiry Date",
        type: "date",
        width: 150,
        section: "License & Certification",
      },
      {
        name: "permanent_address",
        label: "Permanent Address",
        type: "textarea",
        colSpan: 3,
        section: "Address Details",
        table: false,
      },
    ],
    defaults: {
      empstatus_code: "ACTIVE",
    },
    customLoad: async () => {
      const res = await tmsApi.getDrivers();
      const list = res?.data || [];
      return { tableData: list, count: list.length };
    },
    customSave: async (form) => {
      const payload = {
        emp_id: form.emp_id,
        emp_name: form.emp_name,
        mobile_no: form.mobile_no || "",
        phone_no: form.phone_no || "",
        e_mail: form.e_mail || "",
        driving_lic_no: form.driving_lic_no || "",
        issue_place: form.issue_place || "",
        issue_date: form.issue_date ? String(form.issue_date).substring(0, 10) : "",
        valid_upto: form.valid_upto ? String(form.valid_upto).substring(0, 10) : "",
        permanent_address: form.permanent_address || "",
        empstatus_code: form.empstatus_code || "ACTIVE",
      };
      const res = await tmsApi.saveDriver(payload);
      if (!res.success) throw new Error(res.message || "Failed to save driver");
    },
    customDelete: async (row) => {
      const id = String(row.emp_id || row.EMP_ID);
      const res = await tmsApi.deleteDriver(id);
      if (!res.success) throw new Error(res.message || "Failed to delete driver");
    },
  },

  vehicle: {
    title: "Vehicle Master",
    subtitle: "Maintain fleet vehicles, plate numbers, capacities, and transporter linkage.",
    master: "tms-vehicle",
    gmEndpoint: "tms/vehicles",
    keyField: "vehicle_no",
    routeKeys: ["vehicles", "vehicle", "tms/masters/vehicles", "tms-vehicle"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "vehicle_no",
        label: "Vehicle No / Code",
        required: true,
        disabledOnEdit: true,
        width: 140,
        maxLength: 20,
        section: "Vehicle Identification",
      },
      {
        name: "vehicle_regno",
        label: "Plate / Registration No",
        required: true,
        width: 180,
        maxLength: 30,
        section: "Vehicle Identification",
      },
      {
        name: "vehicle_type",
        label: "Vehicle Type",
        width: 160,
        maxLength: 30,
        section: "Vehicle Identification",
      },
      {
        name: "vehicle_weight",
        label: "Max Payload (KG)",
        type: "number",
        width: 140,
        section: "Capacities & Limits",
      },
      {
        name: "vehicle_volume",
        label: "Volume (CBM)",
        type: "number",
        width: 140,
        section: "Capacities & Limits",
      },
      {
        name: "transporter_code",
        label: "Transporter / Owner",
        width: 220,
        maxLength: 50,
        section: "Ownership & Allocation",
      },
      {
        name: "vehicle_desc",
        label: "Vehicle Description",
        type: "textarea",
        colSpan: 3,
        section: "Notes & Remarks",
        table: false,
      },
    ],
    customLoad: async () => {
      const res = await tmsApi.getVehicles();
      const list = res?.data || [];
      return { tableData: list, count: list.length };
    },
    customSave: async (form) => {
      const payload = {
        vehicle_no: form.vehicle_no,
        vehicle_regno: form.vehicle_regno || "",
        vehicle_type: form.vehicle_type || "",
        vehicle_weight: form.vehicle_weight ? Number(form.vehicle_weight) : 0,
        vehicle_volume: form.vehicle_volume ? Number(form.vehicle_volume) : 0,
        transporter_code: form.transporter_code || "",
        vehicle_desc: form.vehicle_desc || "",
      };
      const res = await tmsApi.saveVehicle(payload);
      if (!res.success) throw new Error(res.message || "Failed to save vehicle");
    },
    customDelete: async (row) => {
      const no = String(row.vehicle_no || row.VEHICLE_NO);
      const res = await tmsApi.deleteVehicle(no);
      if (!res.success) throw new Error(res.message || "Failed to delete vehicle");
    },
  },

  vehicleType: {
    title: "Vehicle Types Master",
    subtitle: "Maintain vehicle type categories, volume, weight capacities and vehicle specifications.",
    master: "tms-vehicle-type",
    gmEndpoint: "tms/vehicle-types",
    keyField: "vtype_code",
    routeKeys: ["vehicle-types", "vehicle-type", "tms/masters/vehicle-types", "tms-vehicle-type"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "vtype_code",
        label: "Type Code",
        required: true,
        disabledOnEdit: true,
        width: 140,
        maxLength: 20,
        section: "Type Identity",
      },
      {
        name: "vtype_name",
        label: "Type Name",
        required: true,
        width: 250,
        maxLength: 60,
        section: "Type Identity",
      },
      {
        name: "vehicle",
        label: "Vehicle Category",
        type: "select",
        options: [
          { label: "Heavy Vehicle / Trailer", value: "HEAVY" },
          { label: "Medium / Canter / Pickup", value: "MEDIUM" },
          { label: "Light / Van / Car", value: "LIGHT" },
        ],
        width: 180,
        section: "Configuration",
      },
      {
        name: "vehicle_volume",
        label: "Volume (CBM)",
        type: "number",
        width: 130,
        section: "Capacities",
      },
      {
        name: "vehicle_weight",
        label: "Max Weight (KG)",
        type: "number",
        width: 130,
        section: "Capacities",
      },
    ],
    customLoad: async () => {
      const res = await tmsApi.getVehicleTypes();
      const list = (res?.data || []).map((item: any) => ({
        ...item,
        vtype_code: item.VTYPE_CODE || item.vtype_code,
        vtype_name: item.VTYPE_NAME || item.vtype_name,
        vehicle_weight: item.VEHICLE_WEIGHT ?? item.vehicle_weight,
        vehicle_volume: item.VEHICLE_VOLUME ?? item.vehicle_volume,
        vehicle: item.VEHICLE || item.vehicle || "HEAVY",
      }));
      return { tableData: list, count: list.length };
    },
    customSave: async (form) => {
      const payload = {
        vtype_code: form.vtype_code,
        vtype_name: form.vtype_name,
        vehicle: form.vehicle || "HEAVY",
        vehicle_volume: form.vehicle_volume ? Number(form.vehicle_volume) : 0,
        vehicle_weight: form.vehicle_weight ? Number(form.vehicle_weight) : 0,
      };
      const res = await tmsApi.saveVehicleType(payload);
      if (!res.success) throw new Error(res.message || "Failed to save vehicle type");
    },
    customDelete: async (row) => {
      const code = String(row.vtype_code || row.VTYPE_CODE);
      const res = await tmsApi.deleteVehicleType(code);
      if (!res.success) throw new Error(res.message || "Failed to delete vehicle type");
    },
  },

  location: {
    title: "Source & Destination Master",
    subtitle: "Maintain origin points, delivery destinations, and regional dispatch hubs.",
    master: "tms-location",
    gmEndpoint: "tms/locations",
    keyField: "point_code",
    routeKeys: ["locations", "points", "source-destination", "tms/masters/locations", "tms-location"],
    fieldsPerRow: 2,
    fields: [
      {
        name: "point_code",
        label: "Point / Location Code",
        required: true,
        disabledOnEdit: true,
        width: 160,
        maxLength: 20,
        section: "Location Identity",
      },
      {
        name: "point_name",
        label: "Location / Destination Name",
        required: true,
        width: 300,
        maxLength: 80,
        section: "Location Identity",
      },
      {
        name: "region_code",
        label: "Region / Zone Code",
        width: 160,
        maxLength: 30,
        section: "Geographic Details",
      },
      {
        name: "city_code",
        label: "City / Territory",
        width: 160,
        maxLength: 30,
        section: "Geographic Details",
      },
    ],
    customLoad: async () => {
      const res = await tmsApi.getLocations();
      const list = res?.data || [];
      return { tableData: list, count: list.length };
    },
    customSave: async (form) => {
      const payload = {
        point_code: form.point_code,
        point_name: form.point_name,
        region_code: form.region_code || form.city_code || "DXB",
      };
      const res = await tmsApi.savePoint(payload);
      if (!res.success) throw new Error(res.message || "Failed to save location point");
    },
    customDelete: async (row) => {
      const code = String(row.point_code || row.POINT_CODE);
      const res = await tmsApi.deletePoint(code);
      if (!res.success) throw new Error(res.message || "Failed to delete location point");
    },
  },
};
