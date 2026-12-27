import { axiosInstance } from ".";

export const getExpenseCategories = async () => {
  const { data, status } = await axiosInstance.get("/expense-category/get-all");
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

// One outlet's categories, any status (the list above follows the active outlet).
export const getStoreExpenseCategories = async (store) => {
  const params = new URLSearchParams({ store });
  const { data, status } = await axiosInstance.get(`/expense-category/get-all?${params}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const addExpenseCategory = async (payload) => {
  const { data, status } = await axiosInstance.post("/expense-category/add", payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const editExpenseCategory = async (payload) => {
  const { data, status } = await axiosInstance.put(`/expense-category/edit/${payload.id}`, payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const deleteExpenseCategory = async (payload) => {
  const { data, status } = await axiosInstance.delete(`/expense-category/delete/${payload.id}`);
  if (status !== 200 && status !== 201 && status !== 204) throw Error(data?.error);
  return data;
};

export const getAllExpenses = async (payload) => {
  const params = new URLSearchParams();
  params.append("store", payload?.location || "");
  if (payload?.page) params.append("page", payload.page);
  if (payload?.limit) params.append("limit", payload.limit);
  if (payload?.search) params.append("search", payload.search);
  if (payload?.status) params.append("status", payload.status);
  if (payload?.categoryId) params.append("categoryId", payload.categoryId);
  if (payload?.isActive) params.append("isActive", payload.isActive);
  if (payload?.startDate) params.append("startDate", payload.startDate);
  if (payload?.endDate) params.append("endDate", payload.endDate);
  const { data, status } = await axiosInstance.get(`/expense/get-all?${params}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const addExpense = async (payload) => {
  const { data, status } = await axiosInstance.post("/expense/add", payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const bulkAddExpenses = async (items) => {
  const { data, status } = await axiosInstance.post("/expense/bulk-create", { items });
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const editExpense = async (payload) => {
  const { data, status } = await axiosInstance.put(`/expense/edit/${payload.id}`, payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const approveExpense = async (id) => {
  const { data, status } = await axiosInstance.put(`/expense/approve/${id}`);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const getExpenseById = async (id) => {
  const { data, status } = await axiosInstance.get(`/expense/get-by-id/${id}`);
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const getExpenseSummary = async (payload) => {
  const { data, status } = await axiosInstance.get(
    `/expense/get-summary?store=${payload?.location || ""}&startDate=${payload?.startDate || ""}&endDate=${payload?.endDate || ""}`
  );
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};

export const rejectExpense = async (id) => {
  const { data, status } = await axiosInstance.put(`/expense/reject/${id}`);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const generateSalaryExpenses = async (payload) => {
  const { data, status } = await axiosInstance.post("/expense/generate-salary", payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

// Daily-paid employees of one outlet on one day, with clock-in and payment.
export const getDailyWages = async (params) => {
  const { data } = await axiosInstance.get("/expense/daily-wages", { params });
  return data;
};

export const payDailyWages = async (payload) => {
  const { data } = await axiosInstance.post("/expense/daily-wages", payload);
  return data;
};

// The same people over the seven days up to payday.
export const getWeeklyWages = async (params) => {
  const { data } = await axiosInstance.get("/expense/weekly-wages", { params });
  return data;
};

export const payWeeklyWages = async (payload) => {
  const { data } = await axiosInstance.post("/expense/weekly-wages", payload);
  return data;
};

export const markExpensePaid = async (id, payload = {}) => {
  const { data, status } = await axiosInstance.put(`/expense/mark-paid/${id}`, payload);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const markExpenseUnpaid = async (id) => {
  const { data, status } = await axiosInstance.put(`/expense/mark-unpaid/${id}`);
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const setExpenseActive = async (id, isActive) => {
  const { data, status } = await axiosInstance.put(`/expense/set-active/${id}`, { isActive });
  if (status !== 200 && status !== 201) throw Error(`${data.message}`);
  return data;
};

export const getUpcomingPayments = async (payload = {}) => {
  const params = new URLSearchParams();
  if (payload?.location) params.append("store", payload.location);
  if (payload?.days) params.append("days", payload.days);
  const { data, status } = await axiosInstance.get(
    `/expense/upcoming-payments${params.toString() ? `?${params}` : ""}`
  );
  if (status !== 200) throw Error(`${data.message}`);
  return data;
};
