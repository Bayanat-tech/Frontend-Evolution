import React from "react";
import { tmsApi } from "../../api/tms";
import type { WmsSimpleMasterConfig } from "../wms/WmsSimpleMasterPage";
import { getDynamicLookup } from "../../api/lookups";


const loadTms = async (user: unknown, parameter: string) => {
  const u = user as { loginid: string; company_code: string };
  const rows = await getDynamicLookup({
    parameter,
    loginid: u.loginid,
    code1: u.company_code,
  });
  return { tableData: rows as Record<string, unknown>[], count: rows.length };
};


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
        section: "Driver Identity & Status",
      },
      {
        name: "emp_name",
        label: "Driver Full Name",
        required: true,
        width: 250,
        maxLength: 60,
        section: "Driver Identity & Status",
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
        section: "Driver Identity & Status",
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
        table: false,
      },
      {
        name: "e_mail",
        label: "Email Address",
        type: "email",
        width: 220,
        maxLength: 50,
        section: "Contact Information",
        table: false,
      },
      {
        name: "driving_lic_no",
        label: "Driving License No",
        width: 160,
        maxLength: 30,
        section: "License & Travel Identification",
      },
      {
        name: "issue_place",
        label: "License Issue Place",
        width: 160,
        maxLength: 30,
        section: "License & Travel Identification",
        table: false,
      },
      {
        name: "issue_date",
        label: "License Issue Date",
        type: "date",
        width: 150,
        section: "License & Travel Identification",
        table: false,
      },
      {
        name: "valid_upto",
        label: "License Expiry Date",
        type: "date",
        width: 150,
        section: "License & Travel Identification",
      },
      {
        name: "passport_no",
        label: "Passport No",
        width: 160,
        maxLength: 30,
        section: "License & Travel Identification",
        table: false,
      },
      {
        name: "passport_expdt",
        label: "Passport Expiry Date",
        type: "date",
        width: 150,
        section: "License & Travel Identification",
        table: false,
      },
      {
        name: "join_date",
        label: "Joining Date",
        type: "date",
        width: 150,
        section: "Employment & Address Details",
        table: false,
      },
      {
        name: "permanent_address",
        label: "Permanent Address",
        type: "textarea",
        colSpan: 2,
        section: "Employment & Address Details",
        table: false,
      },
    ],
    defaults: {
      empstatus_code: "ACTIVE",
    },
    mapAfterLoad: (row: any) => ({
      ...row,
      issue_date: row.issue_date || row.ISSUE_DATE ? String(row.issue_date || row.ISSUE_DATE).slice(0, 10) : "",
      valid_upto: row.valid_upto || row.VALID_UPTO ? String(row.valid_upto || row.VALID_UPTO).slice(0, 10) : "",
      passport_expdt: row.passport_expdt || row.PASSPORT_EXPDT ? String(row.passport_expdt || row.PASSPORT_EXPDT).slice(0, 10) : "",
      join_date: row.join_date || row.JOIN_DATE ? String(row.join_date || row.JOIN_DATE).slice(0, 10) : "",
    }),
    // customLoad: async () => {
    //   const res = await tmsApi.getDrivers();
    //   const list = (res?.data || []).map((d: any) => ({
    //     ...d,
    //     emp_id: d.EMP_ID || d.emp_id,
    //     emp_name: d.EMP_NAME || d.emp_name,
    //     driving_lic_no: d.DRIVING_LIC_NO || d.driving_lic_no,
    //     issue_place: d.ISSUE_PLACE || d.issue_place,
    //     issue_date: d.ISSUE_DATE || d.issue_date ? String(d.ISSUE_DATE || d.issue_date).slice(0, 10) : "",
    //     valid_upto: d.VALID_UPTO || d.valid_upto ? String(d.VALID_UPTO || d.valid_upto).slice(0, 10) : "",
    //     passport_no: d.PASSPORT_NO || d.passport_no,
    //     passport_expdt: d.PASSPORT_EXPDT || d.passport_expdt ? String(d.PASSPORT_EXPDT || d.passport_expdt).slice(0, 10) : "",
    //     join_date: d.JOIN_DATE || d.join_date ? String(d.JOIN_DATE || d.join_date).slice(0, 10) : "",
    //     mobile_no: d.MOBILE_NO || d.mobile_no,
    //     phone_no: d.PHONE_NO || d.phone_no,
    //     e_mail: d.E_MAIL || d.e_mail,
    //     permanent_address: d.PERMANENT_ADDRESS || d.permanent_address,
    //     empstatus_code: d.EMPSTATUS_CODE || d.empstatus_code || "ACTIVE",
    //   }));
    //   return { tableData: list, count: list.length };
    // },


    customLoad: (user) => loadTms(user, "TMS_DRIVER_MST"),

    customSave: async (form) => {
      const payload = {
        emp_id: form.emp_id,
        emp_name: form.emp_name,
        mobile_no: form.mobile_no || "",
        phone_no: form.phone_no || "",
        e_mail: form.e_mail || "",
        driving_lic_no: form.driving_lic_no || "",
        issue_place: form.issue_place || "",
        issue_date: form.issue_date ? String(form.issue_date).slice(0, 10) : "",
        valid_upto: form.valid_upto ? String(form.valid_upto).slice(0, 10) : "",
        passport_no: form.passport_no || "",
        passport_expdt: form.passport_expdt ? String(form.passport_expdt).slice(0, 10) : "",
        join_date: form.join_date ? String(form.join_date).slice(0, 10) : "",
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
        name: "asset_code",
        label: "Fixed Asset Code",
        width: 140,
        disabledOnEdit: true,
        section: "Asset Register Link",
        helperText: "Linked to Fixed Asset Register (MS_AC_ASSET)",
      },
      {
        name: "chassis_no",
        label: "Chassis No",
        width: 160,
        section: "Asset Register Link",
      },
      {
        name: "engine_no",
        label: "Engine No",
        width: 160,
        section: "Asset Register Link",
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
    // customLoad: async () => {
    //   const res = await tmsApi.getVehicles();
    //   const list = (res?.data || []).map((v: any) => ({
    //     ...v,
    //     vehicle_no: v.VEHICLE_NO || v.vehicle_no,
    //     vehicle_regno: v.VEHICLE_REGNO || v.vehicle_regno,
    //     vehicle_type: v.VEHICLE_TYPE || v.vehicle_type,
    //     vehicle_weight: v.VEHICLE_WEIGHT ?? v.vehicle_weight,
    //     vehicle_volume: v.VEHICLE_VOLUME ?? v.vehicle_volume,
    //     transporter_code: v.TRANSPORTER_CODE || v.transporter_code,
    //     vehicle_desc: v.VEHICLE_DESC || v.vehicle_desc,
    //     asset_code: v.ASSET_CODE || v.asset_code,
    //     is_asset: v.IS_ASSET || v.is_asset || (v.ASSET_CODE ? "Y" : "N"),
    //     chassis_no: v.CHASSIS_NO || v.chassis_no,
    //     engine_no: v.ENGINE_NO || v.engine_no,
    //   }));
    //   return { tableData: list, count: list.length };

    // },
    customLoad: (user) => loadTms(user, "TMS_VEHICLE_MST"),
    customRowActions: (row: any, reload: () => Promise<void>) => {
      const isRegistered = Boolean(row.is_asset === "Y" || row.IS_ASSET === "Y" || row.asset_code || row.ASSET_CODE);
      const vehNo = String(row.vehicle_no || row.VEHICLE_NO || "");
      return React.createElement(
        "button",
        {
          type: "button",
          disabled: isRegistered,
          onClick: async (e: React.MouseEvent) => {
            e.stopPropagation();
            if (isRegistered || !vehNo) return;
            try {
              const res = await tmsApi.registerVehicleAsset(vehNo);
              if (res.success) {
                alert(`Vehicle ${vehNo} successfully registered in Fixed Asset Register!`);
                await reload();
              } else {
                alert(res.message || "Failed to register in Asset");
              }
            } catch (err: any) {
              alert(err.message || "Error registering asset");
            }
          },
          className: `inline-flex items-center px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
            isRegistered
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
              : "bg-blue-50 text-[#00378C] hover:bg-blue-100 border border-blue-200 cursor-pointer shadow-sm"
          }`,
          title: isRegistered ? "Already registered in Fixed Asset Register" : "Register vehicle in Fixed Asset Register",
        },
        isRegistered ? "✓ In Asset" : "+ Register in Asset"
      );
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
        section: "Vehicle Type Identity & Specifications",
      },
      {
        name: "vtype_name",
        label: "Type Name",
        required: true,
        width: 250,
        maxLength: 60,
        section: "Vehicle Type Identity & Specifications",
      },
      {
        name: "vehicle",
        label: "Moving Vehicle",
        type: "select",
        options: [
          { label: "Yes", value: "Y" },
          { label: "No", value: "N" },
        ],
        width: 140,
        section: "Vehicle Type Identity & Specifications",
      },
      {
        name: "vehicle_volume",
        label: "Volume (CBM)",
        type: "number",
        width: 130,
        section: "Vehicle Type Identity & Specifications",
      },
      {
        name: "vehicle_weight",
        label: "Max Weight (KG)",
        type: "number",
        width: 130,
        section: "Vehicle Type Identity & Specifications",
      },
    ],
    defaults: {
      vehicle: "Y",
    },
    // customLoad: async () => {
    //   const res = await tmsApi.getVehicleTypes();
    //   const list = (res?.data || []).map((item: any) => ({
    //     ...item,
    //     vtype_code: item.VTYPE_CODE || item.vtype_code,
    //     vtype_name: item.VTYPE_NAME || item.vtype_name,
    //     vehicle_weight: item.VEHICLE_WEIGHT ?? item.vehicle_weight,
    //     vehicle_volume: item.VEHICLE_VOLUME ?? item.vehicle_volume,
    //     vehicle: item.VEHICLE === "N" ? "N" : "Y",
    //   }));
    //   return { tableData: list, count: list.length };

    // },
  customLoad: (user) => loadTms(user, "TMS_VEHICLETYPE_MST"),


    customSave: async (form) => {
      const payload = {
        vtype_code: form.vtype_code,
        vtype_name: form.vtype_name,
        vehicle: form.vehicle === "N" ? "N" : "Y",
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
    fieldsPerRow: 4,
    fields: [
      {
        name: "point_code",
        label: "Point / Location Code",
        required: true,
        disabledOnEdit: true,
        width: 160,
        maxLength: 20,
        section: "Location & Destination Details",
      },
      {
        name: "point_name",
        label: "Location / Destination Name",
        required: true,
        width: 300,
        maxLength: 80,
        section: "Location & Destination Details",
      },
      {
        name: "city_code",
        label: "City / Territory",
        width: 160,
        maxLength: 30,
        section: "Location & Destination Details",
      },
      {
        name: "region_code",
        label: "Region / Zone Code",
        width: 160,
        maxLength: 30,
        section: "Location & Destination Details",
      },
    ],
    // customLoad: async () => {
    //   const res = await tmsApi.getLocations();
    //   const list = res?.data || [];
    //   return { tableData: list, count: list.length };
    // },
    customLoad: (user) => loadTms(user, "TMS_Source_Destination_location_mst"),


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

  fuelType: {
    title: "Fuel Type Master",
    subtitle: "Maintain transport fuel types, standard UOM, currencies and unit rates.",
    master: "tms-fuel-type",
    gmEndpoint: "tms/fuel-types",
    keyField: "fueltype_code",
    routeKeys: ["fuel-types", "fuel-type", "tms/masters/fuel-types"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "fueltype_code",
        label: "Fuel Type Code",
        required: true,
        disabledOnEdit: true,
        width: 140,
        maxLength: 10,
        section: "Fuel Type Details & Rates",
      },
      {
        name: "fueltype_name",
        label: "Fuel Type Name",
        required: true,
        width: 250,
        maxLength: 50,
        section: "Fuel Type Details & Rates",
      },
      {
        name: "uom_code",
        label: "Unit of Measure (UOM)",
        type: "select",
        options: [
          { label: "Liters (LTR)", value: "LTR" },
          { label: "Gallons (GAL)", value: "GAL" },
        ],
        width: 150,
        section: "Fuel Type Details & Rates",
      },
      {
        name: "fuel_rate",
        label: "Standard Fuel Rate",
        type: "number",
        width: 150,
        section: "Fuel Type Details & Rates",
      },
      {
        name: "curr_code",
        label: "Currency",
        type: "select",
        options: [
          { label: "OMR", value: "OMR" },
          { label: "AED", value: "AED" },
          { label: "SAR", value: "SAR" },
          { label: "USD", value: "USD" },
        ],
        width: 120,
        section: "Fuel Type Details & Rates",
      },
    ],
    defaults: {
      uom_code: "LTR",
      curr_code: "OMR",
      fuel_rate: 0,
    },
    // customLoad: async () => {
    //   const res = await tmsApi.getFuelTypes();
    //   const list = (res?.data || []).map((item: any) => ({
    //     ...item,
    //     fueltype_code: item.FUELTYPE_CODE || item.fueltype_code,
    //     fueltype_name: item.FUELTYPE_NAME || item.fueltype_name,
    //     uom_code: item.UOM_CODE || item.uom_code || "LTR",
    //     fuel_rate: item.FUEL_RATE ?? item.fuel_rate ?? 0,
    //     curr_code: item.CURR_CODE || item.curr_code || "OMR",
    //   }));
    //   return { tableData: list, count: list.length };
    // },

    customLoad: (user) => loadTms(user, "TMS_FUEL_TYPE_MST"),
    customSave: async (form) => {
      const payload = {
        fueltype_code: form.fueltype_code,
        fueltype_name: form.fueltype_name,
        uom_code: form.uom_code || "LTR",
        fuel_rate: form.fuel_rate ? Number(form.fuel_rate) : 0,
        curr_code: form.curr_code || "OMR",
      };
      const res = await tmsApi.saveFuelType(payload);
      if (!res.success) throw new Error(res.message || "Failed to save fuel type");
    },
    customDelete: async (row) => {
      const code = String(row.fueltype_code || row.FUELTYPE_CODE);
      const res = await tmsApi.deleteFuelType(code);
      if (!res.success) throw new Error(res.message || "Failed to delete fuel type");
    },
  },

  route: {
    title: "Route & Distance Master",
    subtitle: "Maintain transit routes, sequential origin-destination stages and distances in kilometers.",
    master: "tms-route",
    gmEndpoint: "tms/routes",
    keyField: "route_no",
    routeKeys: ["routes", "route", "tms/masters/routes"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "route_no",
        label: "Route No",
        type: "number",
        required: true,
        disabledOnEdit: true,
        width: 120,
        section: "Route Definition & Stages",
      },
      {
        name: "seq_no",
        label: "Sequence No",
        type: "number",
        required: true,
        disabledOnEdit: true,
        width: 120,
        section: "Route Definition & Stages",
      },
      {
        name: "route_name",
        label: "Route Name / Description",
        required: true,
        width: 280,
        maxLength: 80,
        section: "Route Definition & Stages",
      },
      {
        name: "from_point",
        label: "From Point",
        required: true,
        width: 160,
        maxLength: 30,
        section: "Route Definition & Stages",
      },
      {
        name: "to_point",
        label: "To Point",
        required: true,
        width: 160,
        maxLength: 30,
        section: "Route Definition & Stages",
      },
      {
        name: "kilometer",
        label: "Distance (KM)",
        type: "number",
        required: true,
        width: 140,
        section: "Route Definition & Stages",
      },
    ],
    // customLoad: async () => {
    //   const res = await tmsApi.getRoutes();
    //   const list = (res?.data || []).map((item: any) => ({
    //     ...item,
    //     route_no: item.ROUTE_NO ?? item.route_no,
    //     seq_no: item.SEQ_NO ?? item.seq_no,
    //     route_name: item.ROUTE_NAME || item.route_name,
    //     from_point: item.FROM_POINT || item.from_point,
    //     to_point: item.TO_POINT || item.to_point,
    //     kilometer: item.KILOMETER ?? item.kilometer ?? 0,
    //   }));
    //   return { tableData: list, count: list.length };
    // },
    customLoad: (user) => loadTms(user, "TMS_ROUTES_MST"),
    customSave: async (form) => {
      const payload = {
        route_no: Number(form.route_no || 1),
        seq_no: Number(form.seq_no || 1),
        route_name: form.route_name,
        from_point: form.from_point,
        to_point: form.to_point,
        kilometer: Number(form.kilometer || 0),
      };
      const res = await tmsApi.saveRoute(payload);
      if (!res.success) throw new Error(res.message || "Failed to save route");
    },
    customDelete: async (row) => {
      const rno = Number(row.route_no || row.ROUTE_NO);
      const sno = Number(row.seq_no || row.SEQ_NO);
      const res = await tmsApi.deleteRoute(rno, sno);
      if (!res.success) throw new Error(res.message || "Failed to delete route");
    },
  },

  policyType: {
    title: "Insurance Policy Types",
    subtitle: "Maintain vehicle fleet insurance policy coverage types.",
    master: "tms-policy-type",
    gmEndpoint: "tms/policy-types",
    keyField: "policy_type",
    routeKeys: ["policy-types", "policy-type", "tms/masters/policy-types"],
    fieldsPerRow: 2,
    fields: [
      {
        name: "policy_type",
        label: "Policy Type Code",
        required: true,
        disabledOnEdit: true,
        width: 150,
        maxLength: 10,
        section: "Policy Details",
      },
      {
        name: "policy_type_name",
        label: "Policy Type Name",
        required: true,
        width: 320,
        maxLength: 70,
        section: "Policy Details",
      },
    ],
    // customLoad: async () => {
    //   const res = await tmsApi.getPolicyTypes();
    //   const list = (res?.data || []).map((item: any) => ({
    //     ...item,
    //     policy_type: item.POLICY_TYPE || item.policy_type,
    //     policy_type_name: item.POLICY_TYPE_NAME || item.policy_type_name,
    //   }));
    //   return { tableData: list, count: list.length };
    // },
    customLoad: (user) => loadTms(user, "TMS_POLICY_TYPES_MST"),
    customSave: async (form) => {
      const payload = {
        policy_type: form.policy_type,
        policy_type_name: form.policy_type_name,
      };
      const res = await tmsApi.savePolicyType(payload);
      if (!res.success) throw new Error(res.message || "Failed to save policy type");
    },
    customDelete: async (row) => {
      const code = String(row.policy_type || row.POLICY_TYPE);
      const res = await tmsApi.deletePolicyType(code);
      if (!res.success) throw new Error(res.message || "Failed to delete policy type");
    },
  },

  fineType: {
    title: "Traffic Fine Types",
    subtitle: "Maintain violation codes, penalty categories and traffic fine rules.",
    master: "tms-fine-type",
    gmEndpoint: "tms/fine-types",
    keyField: "fine_code",
    routeKeys: ["fine-types", "fine-type", "tms/masters/fine-types"],
    fieldsPerRow: 2,
    fields: [
      {
        name: "fine_code",
        label: "Fine / Violation Code",
        required: true,
        disabledOnEdit: true,
        width: 150,
        maxLength: 10,
        section: "Violation Definition",
      },
      {
        name: "fine_name",
        label: "Fine Description",
        required: true,
        width: 320,
        maxLength: 70,
        section: "Violation Definition",
      },
    ],
    // customLoad: async () => {
    //   const res = await tmsApi.getFineTypes();
    //   const list = (res?.data || []).map((item: any) => ({
    //     ...item,
    //     fine_code: item.FINE_CODE || item.fine_code,
    //     fine_name: item.FINE_NAME || item.fine_name,
    //   }));
    //   return { tableData: list, count: list.length };
    // },
    customLoad: (user) => loadTms(user, "TMS_FINE_TYPES_MST"),
    customSave: async (form) => {
      const payload = {
        fine_code: form.fine_code,
        fine_name: form.fine_name,
      };
      const res = await tmsApi.saveFineType(payload);
      if (!res.success) throw new Error(res.message || "Failed to save fine type");
    },
    customDelete: async (row) => {
      const code = String(row.fine_code || row.FINE_CODE);
      const res = await tmsApi.deleteFineType(code);
      if (!res.success) throw new Error(res.message || "Failed to delete fine type");
    },
  },

  transport_activity: {
    title: "Transport Activities",
    subtitle: "Maintain operational and billing activities for fleet services, repairs and job cards.",
    master: "tms-activity",
    gmEndpoint: "tms/activities",
    keyField: "activity_code",
      routeKeys: ["transport_activity", "activities", "tms/masters/transport_activity"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "activity_code",
        label: "Activity Code",
        required: true,
        disabledOnEdit: true,
        width: 140,
        maxLength: 10,
        section: "Activity Identity",
      },
      {
        name: "activity",
        label: "Activity Description",
        required: true,
        width: 300,
        maxLength: 100,
        section: "Activity Identity",
      },
      {
        name: "activity_group_code",
        label: "Activity Group",
        width: 160,
        maxLength: 20,
        section: "Classification",
      },
      {
        name: "cost",
        label: "Standard Cost",
        type: "number",
        width: 130,
        section: "Billing & Accounts",
      },
      {
        name: "bill",
        label: "Standard Bill Rate",
        type: "number",
        width: 130,
        section: "Billing & Accounts",
      },
      {
        name: "exp_sub_type",
        label: "Expense Sub Type",
        width: 150,
        maxLength: 20,
        section: "Billing & Accounts",
      },
    ],
    // customLoad: async () => {
    //   const res = await tmsApi.getActivities();
    //   const list = (res?.data || []).map((item: any) => ({
    //     ...item,
    //     activity_code: item.ACTIVITY_CODE || item.activity_code,
    //     activity: item.ACTIVITY || item.activity,
    //     activity_group_code: item.ACTIVITY_GROUP_CODE || item.activity_group_code,
    //     cost: item.COST ?? item.cost ?? 0,
    //     bill: item.BILL ?? item.bill ?? 0,
    //     exp_sub_type: item.EXP_SUB_TYPE || item.exp_sub_type,
    //   }));
    //   return { tableData: list, count: list.length };
    // },
    customLoad: (user) => loadTms(user, "TMS_TRANS_ACTIVITIES_MST"),

  },

  asset: {
    title: "Fleet Asset Register",
    subtitle: "Fixed asset register for trucks, chassis numbers, engine numbers and depreciation linkage.",
    master: "tms-asset",
    gmEndpoint: "tms/assets",
    keyField: "asset_id",
    routeKeys: ["assets", "asset", "tms/masters/assets"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "asset_id",
        label: "Asset ID",
        required: true,
        disabledOnEdit: true,
        width: 140,
        maxLength: 20,
        section: "Asset Identity",
      },
      {
        name: "asset_name",
        label: "Asset Name",
        required: true,
        width: 260,
        maxLength: 80,
        section: "Asset Identity",
      },
      {
        name: "reg_no",
        label: "Plate / Regn No",
        width: 160,
        maxLength: 30,
        section: "Asset Identity",
      },
      {
        name: "chassis_no",
        label: "Chassis No",
        width: 180,
        maxLength: 30,
        section: "Technical Specs",
      },
      {
        name: "engine_no",
        label: "Engine No",
        width: 180,
        maxLength: 30,
        section: "Technical Specs",
      },
      {
        name: "price",
        label: "Asset Cost / Price",
        type: "number",
        width: 140,
        section: "Accounting",
      },
    ],
    // customLoad: async () => {
    //   const res = await tmsApi.getAssets();
    //   const list = (res?.data || []).map((item: any) => ({
    //     ...item,
    //     asset_id: item.ASSET_ID || item.asset_id,
    //     asset_name: item.ASSET_NAME || item.asset_name,
    //     reg_no: item.REG_NO || item.reg_no,
    //     chassis_no: item.CHASSIS_NO || item.chassis_no,
    //     engine_no: item.ENGINE_NO || item.engine_no,
    //     price: item.PRICE ?? item.price ?? 0,
    //   }));
    //   return { tableData: list, count: list.length };
    // },
    customLoad: (user) => loadTms(user, "TMS_ASSETS_Register_MST")
  },

 paymentType: {
    title: "Payment Type Master",
    subtitle: "Maintain payment modes used in transport billing and receipts.",
    master: "tms-payment-type",
    gmEndpoint: "tms/payment-types",
    keyField: "payment_mode",
    routeKeys: ["payment_type", "payment-type", "paymenttype", "tms/masters/payment_type"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "payment_mode",
        label: "Payment Mode",
        required: true,
        disabledOnEdit: true,
        width: 220,
        maxLength: 20,
        section: "Payment Type Details",
      },
      {
        name: "user_id",
        label: "Last Updated By",
        width: 160,
        disabledWhen: () => true,
        section: "Payment Type Details",
      },
      {
        name: "user_dt",
        label: "Last Updated On",
        width: 180,
        disabledWhen: () => true,
        section: "Payment Type Details",
      },
    ],
    customLoad: (user) => loadTms(user, "TMS_PAYMENT_TYPE_MST"),

    // customSave: async (form, context) => {
    //   const u = context.user as { loginid: string; company_code: string };
    //   const mode = String(
    //     context.editMode
    //       ? context.original?.payment_mode ?? form.payment_mode
    //       : form.payment_mode ?? ""
    //   ).trim();

    //   if (!mode) throw new Error("Payment Mode is required.");

    //   const existing = await executeWmsInboundSql(`
    //     SELECT PAYMENT_MODE AS "payment_mode"
    //     FROM MS_PAYMENTMODE
    //     WHERE COMPANY_CODE = ${sqlStr(u.company_code)}
    //     AND PAYMENT_MODE = ${sqlStr(mode)}
    //   `);
    //   const exists = Array.isArray(existing) && existing.length > 0;

    //   if (exists && !context.editMode) {
    //     throw new Error(`Payment Mode "${mode}" already exists.`);
    //   }

    //   if (exists) {
    //     await executeWmsInboundSql(`
    //       UPDATE MS_PAYMENTMODE
    //       SET USER_ID = ${sqlStr(u.loginid)}, USER_DT = SYSDATE
    //       WHERE COMPANY_CODE = ${sqlStr(u.company_code)}
    //       AND PAYMENT_MODE = ${sqlStr(mode)}
    //     `);
    //   } else {
    //     await executeWmsInboundSql(`
    //       INSERT INTO MS_PAYMENTMODE (COMPANY_CODE, PAYMENT_MODE, USER_ID, USER_DT)
    //       VALUES (${sqlStr(u.company_code)}, ${sqlStr(mode)}, ${sqlStr(u.loginid)}, SYSDATE)
    //     `);
    //   }
    // },

    // customDelete: async (row, user) => {
    //   const u = user as { loginid: string; company_code: string };
    //   await executeWmsInboundSql(`
    //     DELETE FROM MS_PAYMENTMODE
    //     WHERE COMPANY_CODE = ${sqlStr(u.company_code)}
    //     AND PAYMENT_MODE = ${sqlStr(row.payment_mode)}
    //   `);
    // },
  },

    fuelCard: {
    title: "Fuel Card Master",
    subtitle: "Maintain fuel cards, validity dates, supplier and linked asset.",
    master: "tms-fuel-card",
    gmEndpoint: "tms/fuel_card",
    keyField: "card_no",
    routeKeys: ["fuel_card", "fuel-card", "fuelcard", "tms/masters/fuel_card"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "card_no",
        label: "Card No",
        required: true,
        disabledOnEdit: true,
        width: 180,
        maxLength: 30,
        section: "Fuel Card Details",
      },
      {
        name: "supplier_code",
        label: "Supplier Code",
        width: 180,
        maxLength: 20,
        section: "Fuel Card Details",
      },
      {
        name: "asset_id",
        label: "Asset ID",
        width: 160,
        maxLength: 20,
        section: "Fuel Card Details",
      },
      {
        name: "issue_date",
        label: "Issue Date",
        type: "date",
        width: 150,
        section: "Validity",
      },
      {
        name: "exp_date",
        label: "Expiry Date",
        type: "date",
        width: 150,
        section: "Validity",
      },
      {
        name: "remarks",
        label: "Remarks",
        type: "textarea",
        colSpan: 3,
        width: 260,
        maxLength: 200,
        section: "Validity",
      },
    ],
    customLoad: (user) => loadTms(user, "TMS_FUEL_CARD_MST"),
  },

    fillingStation: {
    title: "Filling Station Master",
    subtitle: "Maintain fuel filling stations used in transport fuel entries.",
    master: "tms-filling-station",
    gmEndpoint: "tms/filling-stations",
    keyField: "station_code",
    routeKeys: ["filling_station", "filling-station", "fillingstation", "tms/masters/filling_station"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "station_code",
        label: "Station Code",
        required: true,
        disabledOnEdit: true,
        width: 160,
        maxLength: 10,
        section: "Filling Station Details",
      },
      {
        name: "station_name",
        label: "Station Name",
        required: true,
        width: 300,
        maxLength: 60,
        section: "Filling Station Details",
      },
      {
        name: "user_id",
        label: "Last Updated By",
        width: 160,
        disabledWhen: () => true,
        section: "Filling Station Details",
      },
      {
        name: "user_dt",
        label: "Last Updated On",
        width: 180,
        disabledWhen: () => true,
        section: "Filling Station Details",
      },
    ],
    customLoad: (user) => loadTms(user, "TMS_FILLING_STATION_MST"),
  },
    axleType: {
    title: "Axle Type Master",
    subtitle: "Maintain vehicle axle type codes and names.",
    master: "tms-axle-type",
    gmEndpoint: "tms/axle-types",
    keyField: "axle_type_code",
    routeKeys: ["axle_type", "axle-type", "axletype", "tms/masters/axle_type"],
    fieldsPerRow: 2,
    fields: [
      {
        name: "axle_type_code",
        label: "Axle Type Code",
        required: true,
        disabledOnEdit: true,
        width: 160,
        maxLength: 10,
        section: "Axle Type Details",
      },
      {
        name: "axle_type_name",
        label: "Axle Type Name",
        required: true,
        width: 300,
        maxLength: 60,
        section: "Axle Type Details",
      },
    ],
    customLoad: (user) => loadTms(user, "TMS_AXLE_TYPE_MST"),
  },

    employeeGrade: {
    title: "Employee Grade Master",
    subtitle: "Maintain employee grade codes and names.",
    master: "tms-employee-grade",
    gmEndpoint: "tms/employee-grades",
    keyField: "grade_code",
    routeKeys: ["employee_grade", "employee-grade", "employeegrade", "emp_grade", "tms/masters/employee_grade"],
    fieldsPerRow: 2,
    fields: [
      {
        name: "grade_code",
        label: "Grade Code",
        required: true,
        disabledOnEdit: true,
        width: 160,
        maxLength: 10,
        section: "Grade Details",
      },
      {
        name: "grade_name",
        label: "Grade Name",
        required: true,
        width: 300,
        maxLength: 60,
        section: "Grade Details",
      },
    ],
    customLoad: (user) => loadTms(user, "TMS_EMP_GRADE_MST"),
  },
    employee: {
    title: "Employee Master",
    subtitle: "Maintain employee details, passport and visa information.",
    master: "tms-employee",
    gmEndpoint: "tms/employees",
    keyField: "emp_id",
    routeKeys: ["employee", "employees", "tms/masters/employee"],
    fieldsPerRow: 3,
    fields: [
      // General
      { name: "emp_id", label: "Emp Id", required: true, disabledOnEdit: true, width: 140, maxLength: 20, section: "General" },
      { name: "emp_name", label: "Emp Name", required: true, width: 280, maxLength: 60, colSpan: 2, section: "General" },
      { name: "empstatus_code", label: "Emp Status", width: 110, maxLength: 10, section: "General" },
      { name: "service_start_date", label: "Service Start Date", type: "date", width: 150, section: "General" },
      { name: "service_end_date", label: "Service End Date", type: "date", width: 150, table: false, section: "General" },

      // Contact
      { name: "mobile_no", label: "Mobile No", width: 150, maxLength: 20, section: "Contact" },
      { name: "e_mail", label: "E Mail", type: "email", width: 220, maxLength: 50, section: "Contact" },
      { name: "present_address", label: "Address", type: "textarea", colSpan: 3, table: false, section: "Contact" },

      // Passport
      { name: "passport_no", label: "Passport No", width: 160, maxLength: 30, section: "Passport Details" },
      { name: "passport_valid_to", label: "Passport Valid To", type: "date", width: 150, section: "Passport Details" },

      // Visa
      { name: "visa_type", label: "Visa Type", width: 150, maxLength: 20, section: "Visa Details" },
      { name: "visa_valid_from", label: "Visa Valid From", type: "date", width: 150, table: false, section: "Visa Details" },
      { name: "visa_valid_to", label: "Visa Valid To", type: "date", width: 150, section: "Visa Details" },
    ],
    defaults: { empstatus_code: "A" },
    customLoad: (user) => loadTms(user, "TMS_EMPLOYEE_MST"),
  },

    point: {
    title: "Point Master",
    subtitle: "Maintain points (origin and destination codes) used in routes.",
    master: "tms-point",
    gmEndpoint: "tms/points",
    keyField: "point_code",
    routeKeys: ["point", "points", "tms/masters/point"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "point_code",
        label: "Point Code",
        required: true,
        disabledOnEdit: true,
        width: 160,
        maxLength: 10,
        section: "Point Details",
      },
      {
        name: "point_name",
        label: "Point Name",
        required: true,
        width: 300,
        maxLength: 60,
        section: "Point Details",
      },
      {
        name: "user_id",
        label: "Last Updated By",
        width: 160,
        disabledWhen: () => true,
        section: "Point Details",
      },
      {
        name: "user_dt",
        label: "Last Updated On",
        width: 180,
        disabledWhen: () => true,
        section: "Point Details",
      },
    ],
    customLoad: (user) => loadTms(user, "TMS_POINT_MST"),
  },

    pointDistance: {
    title: "Point Distance Master",
    subtitle: "Maintain distance in kilometers between two points.",
    master: "tms-point-distance",
    gmEndpoint: "tms/point-distances",
    keyField: "serial_no",
    routeKeys: ["point_distance", "point-distance", "pointdistance", "tms/masters/point_distance"],
    fieldsPerRow: 3,
    fields: [
      {
        name: "serial_no",
        label: "Serial No",
        type: "number",
        required: true,
        disabledOnEdit: true,
        width: 120,
        section: "Distance Details",
      },
      {
        name: "from_point",
        label: "From Point",
        required: true,
        width: 180,
        maxLength: 10,
        section: "Distance Details",
      },
      {
        name: "to_point",
        label: "To Point",
        required: true,
        width: 180,
        maxLength: 10,
        section: "Distance Details",
      },
      {
        name: "kilometer",
        label: "Kilometer",
        type: "number",
        required: true,
        width: 140,
        section: "Distance Details",
      },
      {
        name: "user_id",
        label: "Last Updated By",
        width: 160,
        disabledWhen: () => true,
        section: "Distance Details",
      },
      {
        name: "user_dt",
        label: "Last Updated On",
        width: 180,
        disabledWhen: () => true,
        section: "Distance Details",
      },
    ],
    customLoad: (user) => loadTms(user, "TMS_POINT_KM_MST"),
  },
};
