import {localizeStatusEnvelope} from "../localization/runtime";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3500";

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export function setAuthToken(token: string | null) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

export function setApiLanguage(language:'en'|'ar') {
  api.defaults.headers.common['Accept-Language']=language;
}

api.interceptors.response.use(
  (response) => {response.data=localizeStatusEnvelope(response.data);return response;},
  (error) => {
    if(error?.response)error.response.data=localizeStatusEnvelope(error.response.data);
    if (error?.response?.status === 401) {
      localStorage.removeItem("bayanat_service_token");
      setAuthToken(null);
      window.dispatchEvent(new Event("auth:expired")); // new line
    }
    return Promise.reject(error);
  },
);
