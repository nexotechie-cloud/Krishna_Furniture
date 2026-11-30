import api from '../../../../api/axios';
export interface ColorRecord {
  id: number;
  name: string;
  hex_code: string;
  is_active: boolean;
  color_group_id: number;
  created_at: string;
  updated_at: string;
}

export interface ColorPayload {
  name: string;
  hex_code: string;
  is_active?: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const colorService = {
  async list(params: { search?: string; status?: 'active' | 'inactive' | 'all' } = {}) {
    const response = await api.get<ApiResponse<ColorRecord[]>>('/colors', { params });
    return response.data.data;
  },
  async getById(id: number) {
    const response = await api.get<ApiResponse<ColorRecord>>(`/colors/${id}`);
    return response.data.data;
  },
  async create(payload: ColorPayload) {
    const response = await api.post<ApiResponse<ColorRecord>>('/colors', payload);
    return response.data.data;
  },
  async update(id: number, payload: ColorPayload) {
    const response = await api.put<ApiResponse<ColorRecord>>(`/colors/${id}`, payload);
    return response.data.data;
  },
  async setStatus(id: number, is_active: boolean) {
    const response = await api.patch<ApiResponse<ColorRecord>>(`/colors/${id}/status`, { is_active });
    return response.data.data;
  }, async remove(id: number) {
    await api.delete(`/colors/${id}`);
  },
};
