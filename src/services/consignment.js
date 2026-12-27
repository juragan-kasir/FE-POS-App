import { axiosInstance } from ".";

export const getConsignments = async (params = {}) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
  );
  const { data } = await axiosInstance.get(`/consignment?${query}`);
  return data;
};

export const receiveConsignment = async (payload) => {
  const { data } = await axiosInstance.post("/consignment", payload);
  return data;
};

export const settleConsignment = async ({ id, ...payload }) => {
  const { data } = await axiosInstance.post(`/consignment/${id}/settle`, payload);
  return data;
};

export const cancelConsignment = async (id) => {
  const { data } = await axiosInstance.post(`/consignment/${id}/cancel`, {});
  return data;
};
