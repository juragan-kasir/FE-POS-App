import { axiosInstance } from ".";

export const login = async (payload) => {
  const { data, status } = await axiosInstance.post("/auth/login", payload);

  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const register = async (payload) => {
  const { data, status } = await axiosInstance.post("/auth/register", payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message || data?.error}`);
  return data;
};

export const requestResetPassword = async (payload) => {
  const { data, status } = await axiosInstance.post("/auth/reset-password/request", payload);
  if (status !== 200 && status !== 201) throw Error(data?.error);
  return data;
};

export const resetPassword = async (payload) => {
  const { data, status } = await axiosInstance.post("/auth/reset-password", payload);
  if (status !== 200 && status !== 201) throw Error(data?.error);
  return data;
};

// CON-9A: redeem the one-time link the console sent to an owner.
export const consumePasswordLink = async (payload) => {
  const { data } = await axiosInstance.post("/auth/password-link/consume", payload);
  return data;
};

export const changePassword = async (payload) => {
  const { data, status } = await axiosInstance.post("/auth/change-password", payload);
  if (status !== 200 && status !== 201) throw Error(data?.message || data?.error);
  return data;
};

export const logOut = async (payload, config) => {
  const { data, status } = await axiosInstance.post("/auth/logout", payload, config);
  if (status !== 200 && status !== 201) throw Error(data?.error);
  return data;
};

export const editProfile = async (payload) => {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      formData.append(key, value instanceof Blob ? value : String(value));
    }
  });
  const { data, status } = await axiosInstance.put("/auth/edit-user", formData);
  if (status !== 200 && status !== 201) throw Error(data?.error || data?.message);
  return data;
};

// Canonical authorization context of the current session. Returns the
// response body: { message, data: { session, context: { permissions, ... } } }.
export const getAuthContext = async () => {
  const { data, status } = await axiosInstance.get("/auth/context");
  if (status !== 200) throw Error(data?.message || data?.error);
  return data;
};

// "Ganti usaha": moves this login to another business of the same owner.
// Returns { activeTenantId, storeId, storeName, ... }.
export const openBusiness = async (tenantId) => {
  const { data } = await axiosInstance.post(
    "/auth/context/tenant",
    { tenantId },
    { skipStoreInjection: true }
  );
  return data?.data;
};
