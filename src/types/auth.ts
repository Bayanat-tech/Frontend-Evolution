export type MenuNode = {
  id?: string;
  title: string;
  type: "collapse" | "group" | "item";
  icon?: string;
  serial_no?: string | number;
  serial_number?: string | number;
  SERIAL_NO?: string | number;
  url_path?: string;
  component_name?: string;
  componentName?: string;
  position?: number;
  children?: MenuNode[];
};

export type UserProfile = {
  user_type?: "INTERNAL" | "CUSTOMER";
  USER_TYPE?: "INTERNAL" | "CUSTOMER";
  prin_code?: string;
  cust_code?: string;
  isPlatformAdmin?: boolean;
  platformAccess?: { loginid:string;scope:"ALL"|"SCOPED";tenants:string[] };
  platformPolicyVersion?: number;
  username?: string;
  USERNAME?: string;
  email_id?: string;
  EMAIL_ID?: string;
  loginid?: string;
  LOGINID?: string;
  loginid1?: string;
  LOGINID1?: string;
  company_code?: string;
  COMPANY_CODE?: string;
  user_secret?: string;
  USER_SECRET?: string;
  company_name?: string;
  COMPANY_NAME?: string;
  company_logo?: string;
  COMPANY_LOGO?: string;
  tenantId?: string;
  tenant_name?: string;
  TENANT_NAME?: string;
  tenantName?: string;
  decimals?: number;
  DECIMALS?: number;
  amount_decimal_nos?: number;
  AMOUNT_DECIMAL_NOS?: number;
  price_decimal_nos?: number;
  PRICE_DECIMAL_NOS?: number;
  lcur_decimal_nos?: number;
  LCUR_DECIMAL_NOS?: number;
  base_curr_code?: string;
  BASE_CURR_CODE?: string;
  currency?: string;
  CURRENCY?: string;
  TENANTNAME?: string;
};

export type LoginResponse = {
  success: boolean;
  data: {
    token: string;
    tenantId?: string;
    user: UserProfile;
  };
  message?: string;
};

export type AuthMeResponse = {
  success: boolean;
  data: {
    user: UserProfile;
    tenantId?: string;
    permissionBasedMenuTree: MenuNode[];
    permissions: Record<string, unknown>;
    user_permission: Record<string, unknown>;
    userAccessibleModules?: Record<string, Record<string, boolean>>;
  };
  message?: string;
};
