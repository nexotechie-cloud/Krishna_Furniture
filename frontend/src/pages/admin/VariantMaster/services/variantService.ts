import api from "../../../../api/axios";
export type ProductType = "SOFA" | "MATTRESS";
export interface VariantRecord {
  id: number;
  product_type: ProductType;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
export interface VariantPayload {
  product_type: ProductType;
  name: string;
  is_active?: boolean;
}
type ApiResponse<T> = { success: boolean; data: T; message?: string };
export const variantService = {
  async list(
    params: {
      search?: string;
      status?: "all" | "active" | "inactive";
      product_type?: ProductType;
    } = {},
  ) {
    const r = await api.get<ApiResponse<VariantRecord[]>>("/variants", {
      params,
    });
    return r.data.data;
  },
  async getById(id: number) {
    const r = await api.get<ApiResponse<VariantRecord>>(`/variants/${id}`);
    return r.data.data;
  },
  async create(payload: VariantPayload) {
    const r = await api.post<ApiResponse<VariantRecord>>("/variants", payload);
    return r.data.data;
  },
  async update(id: number, payload: VariantPayload) {
    const r = await api.put<ApiResponse<VariantRecord>>(
      `/variants/${id}`,
      payload,
    );
    return r.data.data;
  },
  async setStatus(id: number, is_active: boolean) {
    const r = await api.patch<ApiResponse<VariantRecord>>(
      `/variants/${id}/status`,
      { is_active },
    );
    return r.data.data;
  },
  async remove(id: number) {
    const r = await api.delete(`/variants/${id}`);
    return r.data;
  },
};
