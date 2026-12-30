import { axiosInstance } from ".";

export const getAccounts = async (storeId) => {
  const params = new URLSearchParams();
  if (storeId) params.append("store", storeId);
  const { data, status } = await axiosInstance.get(`/accounting/accounts?${params}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const createAccount = async (payload) => {
  const { data, status } = await axiosInstance.post("/accounting/accounts", payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const updateAccount = async (id, payload) => {
  const { data, status } = await axiosInstance.put(`/accounting/accounts/${id}`, payload);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const deleteAccount = async (id) => {
  const { data, status } = await axiosInstance.delete(`/accounting/accounts/${id}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const getJournals = async (payload) => {
  const params = new URLSearchParams();
  if (payload?.store) params.append("store", payload.store);
  if (payload?.sourceType) params.append("sourceType", payload.sourceType);
  if (payload?.startDate) params.append("startDate", payload.startDate);
  if (payload?.endDate) params.append("endDate", payload.endDate);
  if (payload?.limit) params.append("limit", payload.limit);
  if (payload?.offset) params.append("offset", payload.offset);
  const { data, status } = await axiosInstance.get(`/accounting/journals?${params}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const createManualJournal = async (payload) => {
  const { data, status } = await axiosInstance.post("/accounting/journals", payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

// FG-ACC-03: the BE never removes a journal — it posts a reversing entry and
// marks the original "reversed".
export const deleteJournal = async (id, reason) => {
  const { data, status } = await axiosInstance.delete(`/accounting/journals/${id}`, {
    data: reason ? { reason } : undefined
  });
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const getAccountingOverview = async (payload) => {
  const params = new URLSearchParams();
  if (payload?.store) params.append("store", payload.store);
  if (payload?.startDate) params.append("startDate", payload.startDate);
  if (payload?.endDate) params.append("endDate", payload.endDate);
  const { data, status } = await axiosInstance.get(`/accounting/overview?${params}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const getTrialBalance = async (payload) => {
  const params = new URLSearchParams();
  if (payload?.store) params.append("store", payload.store);
  if (payload?.startDate) params.append("startDate", payload.startDate);
  if (payload?.endDate) params.append("endDate", payload.endDate);
  const { data, status } = await axiosInstance.get(`/accounting/trial-balance?${params}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const getIncomeStatement = async (payload) => {
  const params = new URLSearchParams();
  if (payload?.store) params.append("store", payload.store);
  if (payload?.startDate) params.append("startDate", payload.startDate);
  if (payload?.endDate) params.append("endDate", payload.endDate);
  const { data, status } = await axiosInstance.get(`/accounting/income-statement?${params}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const getBalanceSheet = async (payload) => {
  const params = new URLSearchParams();
  if (payload?.store) params.append("store", payload.store);
  if (payload?.asOf) params.append("asOf", payload.asOf);
  const { data, status } = await axiosInstance.get(`/accounting/balance-sheet?${params}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const getOpeningBalance = async ({ store, date }) => {
  const { data } = await axiosInstance.get("/accounting/opening-balance", {
    params: { store, date: date || undefined }
  });
  return data;
};

export const createOpeningBalance = async (payload) => {
  const { data } = await axiosInstance.post("/accounting/opening-balance", payload);
  return data;
};

export const cancelOpeningBalance = async (store) => {
  const { data } = await axiosInstance.delete("/accounting/opening-balance", { params: { store } });
  return data;
};

// BR-FIN-018: the owner's money outside sales and expenses.
export const getOwnerMoney = async (params) => {
  const { data } = await axiosInstance.get("/accounting/owner-money", { params });
  return data;
};

export const recordOwnerMoney = async (payload) => {
  const { data } = await axiosInstance.post("/accounting/owner-money", payload);
  return data;
};

export const cancelOwnerMoney = async (store, id) => {
  const { data } = await axiosInstance.delete(`/accounting/owner-money/${id}`, {
    params: { store }
  });
  return data;
};

// BR-FIN-016, 019–021: what an outlet has and owes. `path`: assets, assets/:id/dispose,
// loans, loans/:id/payments; to cancel: assets/:id, loans/:id, loan-payments/:id.
export const getWealth = async (store) => {
  const { data } = await axiosInstance.get("/accounting/wealth", { params: { store } });
  return data;
};

export const saveWealth = async (path, payload) => {
  const { data } = await axiosInstance.post(`/accounting/${path}`, payload);
  return data;
};

export const cancelWealth = async (store, path) => {
  const { data } = await axiosInstance.delete(`/accounting/${path}`, { params: { store } });
  return data;
};
