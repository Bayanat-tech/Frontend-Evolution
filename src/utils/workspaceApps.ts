import type { MenuNode } from "../types/auth";

export function buildWorkspaceApps(menuTree: MenuNode[]): MenuNode[] {
  const mastersApp = buildBtMastersApp(menuTree);
  const normalizedApps = menuTree.map(normalizeApplicationRoutes);
  if (!mastersApp) return normalizedApps;

  // APP_CODE=MASTERS is represented by the BT Masters utility only. Do not
  // expose it again as a standalone core application.
  const visibleApps = normalizedApps.filter(
    (item) => !isDedicatedMastersApp(item) && !isBtMastersApp(item) && !containsOnlyDefaultWmsMasters(item),
  );
  return [...visibleApps, mastersApp];
}
function containsOnlyDefaultWmsMasters(app:MenuNode) {
  if(normalizeTitle(app.title)!=='wms')return false;
  let defaults=0,other=0;
  const visit=(nodes:MenuNode[])=>nodes.forEach(node=>{
    if(node.children?.length)visit(node.children);
    else if(/^\/?wms\/masters?\/gm\/(uom|division|department|country|currency|port|harmonize)\/?$/i.test(node.url_path||''))defaults++;
    else if(node.url_path)other++;
  });
  visit(app.children||[]);return defaults>0&&other===0;
}

export function cleanAppCode(value: string) {
  return value.toLowerCase().trim().replace(/\s+/g, "-");
}

export function isUtilitiesApp(node?: MenuNode | null) {
  const title = normalizeTitle(node?.title || "");
  return title === "bt masters" || title === "utilities";
}

export function isBtMastersApp(node?: MenuNode | null) {
  return normalizeTitle(node?.title || "") === "bt masters";
}

export function isBtSupportApp(node?: MenuNode | null) {
  const title = normalizeTitle(node?.title || "");
  return title === "bt support" || title === "support";
}

const securityRoutes: Record<string, string> = {
  "masters/general master/company": "security/masters/gm/company",
  "masters/general_master/company": "security/masters/gm/company",
  "masters/general master/flow assignment": "security/masters/gm/flow_assignment",
  "masters/general_master/flow_assignment": "security/masters/gm/flow_assignment",
  "users/sec login": "security/masters/gm/sec_login",
  "roles/role master": "security/masters/gm/role_master",
  "user access/company": "security/masters/gm/sec_company",
  "user access/modules": "security/masters/gm/sec_module_data",
  "user access/project": "security/masters/gm/project_access",
  "user access/roles": "security/masters/gm/access_assign_role",
  "user access/division": "security/masters/gm/user_division_access",
  "user access/screens": "security/masters/gm/access_assign_user",
  "tenants/users": "security/masters/tenant_masters/tenant_user",
  "tenants/registry": "security/masters/tenant_masters/tenant_registry",
  "tenants/mapping": "security/masters/tenant_masters/tenant_mapping",
};

function normalizeApplicationRoutes(app: MenuNode): MenuNode {
  if (normalizeTitle(app.title) === "security") {
    const walk = (nodes: MenuNode[], trail: string[]): MenuNode[] => nodes.map((node) => {
      const nextTrail = [...trail, normalizeTitle(node.title)];
      const children = walk(node.children || [], nextTrail);
      const route = children.length === 0 ? securityRoutes[nextTrail.join("/")] : undefined;
      return {
        ...node,
        ...(route ? { url_path: route, type: "item" as const } : {}),
        ...(children.length > 0 ? { children } : { children: undefined }),
      };
    });

    return { ...app, children: walk(app.children || [], []) };
  }

  const titleLower = normalizeTitle(app.title);
  if (titleLower === "tms" || titleLower.includes("transport")) {
    const defaultTmsMasters = [
      { id: "tms-masters-drivers", title: "Driver Master", url_path: "tms/masters/drivers", type: "item" as const },
      { id: "tms-masters-vehicles", title: "Vehicle Master", url_path: "tms/masters/vehicles", type: "item" as const },
      { id: "tms-masters-vehicle-types", title: "Vehicle Types & Specs", url_path: "tms/masters/vehicle-types", type: "item" as const },
      { id: "tms-masters-locations", title: "Source & Destination", url_path: "tms/masters/locations", type: "item" as const },
      { id: "tms-masters-fuel-types", title: "Fuel Type Master", url_path: "tms/masters/fuel-types", type: "item" as const },
      { id: "tms-masters-routes", title: "Route Master", url_path: "tms/masters/routes", type: "item" as const },
      { id: "tms-masters-policy-types", title: "Insurance Policy Types", url_path: "tms/masters/policy-types", type: "item" as const },
      { id: "tms-masters-fine-types", title: "Traffic Fine Types", url_path: "tms/masters/fine-types", type: "item" as const },
      { id: "tms-masters-activities", title: "Transport Activities", url_path: "tms/masters/activities", type: "item" as const },
      { id: "tms-masters-assets", title: "Fleet Asset Register", url_path: "tms/masters/assets", type: "item" as const },
    ];

    const children = (app.children || []).map((grp) => {
      if (normalizeTitle(grp.title).includes("master")) {
        const subItems = [...(grp.children || [])];
        for (const defMaster of defaultTmsMasters) {
          const exists = subItems.some((item) =>
            (item.url_path && item.url_path.toLowerCase() === defMaster.url_path.toLowerCase()) ||
            normalizeTitle(item.title) === normalizeTitle(defMaster.title)
          );
          if (!exists) {
            subItems.push(defMaster);
          }
        }
        return { ...grp, children: subItems };
      }
      return grp;
    });
    return { ...app, children };
  }

  return app;
}

export function buildBtMastersApp(menuTree: MenuNode[]): MenuNode | null {
  const sourceApp = menuTree.find((app) => isDedicatedMastersApp(app));
  const existingBtMasters = menuTree.find((app) => isBtMastersApp(app));

  const extra:MenuNode[]=[];
  const collect=(nodes:MenuNode[])=>nodes.forEach(node=>{
    if(node.children?.length)collect(node.children);
    else if(/^\/?wms\/masters?\/gm\/(uom|division|department|country|currency|port|harmonize|principal)\/?$/i.test(node.url_path||''))extra.push({...node,children:undefined});
  });
  menuTree.filter(app=>!isDedicatedMastersApp(app)&&!isBtMastersApp(app)).forEach(app=>collect(app.children||[]));
  if (!sourceApp && !existingBtMasters && !extra.length) return null;
  const children=normalizeBtMasterRoutes(sourceApp?.children || existingBtMasters?.children || []);
  const routes=new Set<string>();
  const remember=(nodes:MenuNode[])=>nodes.forEach(node=>{if(node.children?.length)remember(node.children);else if(node.url_path)routes.add(node.url_path.toLowerCase());});
  remember(children);
  if (!routes.has("wms/masters/gm/principal")) {
    const principalNode: MenuNode = {
      id: "bt-masters-principal",
      title: "Principal",
      url_path: "wms/masters/gm/principal",
      type: "item",
    };
    const companyGrp = children.find((node) => normalizeTitle(node.title) === "company masters");
    if (companyGrp) {
      companyGrp.children = [...(companyGrp.children || []), principalNode];
      routes.add("wms/masters/gm/principal");
    } else {
      extra.push(principalNode);
    }
  }
  const additional=extra.filter(node=>{const key=(node.url_path||'').toLowerCase();if(routes.has(key))return false;routes.add(key);return true;});
  if(additional.length)children.push({id:'default-company-masters',title:'Company masters',type:'group',children:additional});

  return {
    id: "virtual-bt-masters",
    title: "BT MASTERS",
    type: "group",
    children,
  };
}

const btMasterRoutes: Record<string, string> = {
  uom: "wms/masters/gm/uom",
  "unit of measure": "wms/masters/gm/uom",
  "unit of charge uoc": "wms/masters/gm/uom",
  company: "security/masters/gm/company",
  division: "wms/masters/gm/division",
  department: "wms/masters/gm/department",
  salesman: "wms/masters/gm/salesman",
  supplier: "wms/masters/gm/supplier",
  partner: "wms/masters/gm/partner",
  country: "wms/masters/gm/country",
  ports: "wms/masters/gm/port",
  port: "wms/masters/gm/port",
  currency: "wms/masters/gm/currency",
  airline: "wms/masters/gm/airline",
  vessels: "wms/masters/gm/vessel",
  vessel: "wms/masters/gm/vessel",
  line: "wms/masters/gm/line",
  "hs codes": "wms/masters/gm/harmonize",
  "hs code": "wms/masters/gm/harmonize",
  transporter: "wms/masters/gm/transporter",
  transporters: "wms/masters/gm/transporter",
  customer: "wms/masters/gm/customer",
  customers: "wms/masters/gm/customer",
  principal: "wms/masters/gm/principal",
  principals: "wms/masters/gm/principal",
  forwarder: "wms/masters/gm/forwarder",
  forwarders: "wms/masters/gm/forwarder",
  container: "wms/masters/gm/container",
  containers: "wms/masters/gm/container",
};

function normalizeBtMasterRoutes(nodes: MenuNode[]): MenuNode[] {
  return nodes.map((node) => {
    const children = normalizeBtMasterRoutes(node.children || []);
    const route = children.length === 0 ? btMasterRoutes[normalizeTitle(node.title)] : undefined;
    return {
      ...node,
      ...(route ? { url_path: route, type: "item" as const } : {}),
      ...(children.length > 0 ? { children } : { children: undefined }),
    };
  });
}

function isDedicatedMastersApp(node?: MenuNode | null) {
  return normalizeTitle(node?.title || "") === "masters";
}

function normalizeTitle(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
