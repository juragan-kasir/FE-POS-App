import { axiosInstance } from ".";

export const getIngredientProcessings = async (params = {}) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
  );
  const { data } = await axiosInstance.get(`/ingredient-processing?${query}`);
  return data;
};

export const getIngredientProcessing = async (id) => {
  const { data } = await axiosInstance.get(`/ingredient-processing/${id}`);
  return data;
};

export const createIngredientProcessing = async (payload) => {
  const { data } = await axiosInstance.post("/ingredient-processing", payload);
  return data;
};

export const cancelIngredientProcessing = async ({ id, reason }) => {
  const { data } = await axiosInstance.post(`/ingredient-processing/${id}/cancel`, { reason });
  return data;
};
