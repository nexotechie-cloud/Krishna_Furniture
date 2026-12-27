import api from "../../../../api/axios";
export type ProductType =  "MATTRESS";
export interface SizeRecord {
  id: number;
  product_type: ProductType;
  name: string;
  dimensions: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
export interface SizePayload {
  product_type: ProductType;
  name: string;
  dimensions?: string | null;
  is_active?: boolean;
}
type ApiResponse<T> = { success: boolean; data: T; message?: string };
export const sizeService = {
  async list(
    params: {
      search?: string;
      status?: "all" | "active" | "inactive";
      product_type?: ProductType;
    } = {},
  ) {
    const r = await api.get<ApiResponse<SizeRecord[]>>("/sizes", { params });
    return r.data.data;
  },
  async getById(id: number) {
    const r = await api.get<ApiResponse<SizeRecord>>(`/sizes/${id}`);
    return r.data.data;
  },
  async create(payload: SizePayload) {
    const r = await api.post<ApiResponse<SizeRecord>>("/sizes", payload);
    return r.data.data;
  },
  async update(id: number, payload: SizePayload) {
    const r = await api.put<ApiResponse<SizeRecord>>(`/sizes/${id}`, payload);
    return r.data.data;
  },
  async setStatus(id: number, is_active: boolean) {
    const r = await api.patch<ApiResponse<SizeRecord>>(`/sizes/${id}/status`, {
      is_active,
    });
    return r.data.data;
  },
  async remove(id: number) {
    const r = await api.delete(`/sizes/${id}`);
    return r.data;
  },
};
