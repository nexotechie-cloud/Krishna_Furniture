import api from "../../../../api/axios";

export interface MattressRecord {
  id: number;
  product_code: string;
  name: string;
  category_id: number;
  size_id: number;
  variant_id: number;
  color_id?: number | null;
  price: string | number;
  stock_status: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | "MADE_TO_ORDER";
  status: "ACTIVE" | "INACTIVE";
  slug: string;
  warranty_months: number;
  image_url: string | null;
  meta_description?: string | null;
  created_at: string;
  updated_at: string;
  CategoryId?: { id: number; name: string };
  SizeId?: { id: number; name: string; dimensions?: string | null };
  VariantId?: { id: number; name: string };
  ColorId?: { id: number; name: string; hex_code: string } | null;
}
export interface MasterOption {
  id: number;
  name: string;
  dimensions?: string | null;
}
export interface ColorOption {
  id: number;
  name: string;
  hex_code: string;
}
export interface MattressPayload {
  product_code: string;
  name: string;
  category_id?: number;
  category_name?: string;
  size_id: number;
  variant_id: number;
  color_id?: number | null;
  price: number;
  stock_status: MattressRecord["stock_status"];
  status: MattressRecord["status"];
  warranty_months: number;
  image_url?: string | null;
  meta_description?: string | null;
}
type Response<T> = { success: boolean; data: T; message?: string };

export const mattressService = {
  async list(params: Record<string, string | number> = {}) {
    const { data } = await api.get<Response<MattressRecord[]>>("/mattresses", {
      params,
    });
    return data.data;
  },
  async sizes() {
    const { data } = await api.get<Response<MasterOption[]>>("/sizes", {
      params: { product_type: "MATTRESS", status: "active" },
    });
    return data.data;
  },
  async variants() {
    const { data } = await api.get<Response<MasterOption[]>>("/variants", {
      params: { product_type: "MATTRESS", status: "active" },
    });
    return data.data;
  },
  async colors() {
    const { data } = await api.get<Response<ColorOption[]>>("/colors", {
      params: { status: "active" },
    });
    return data.data;
  },
  async nextProductCode() {
    const { data } = await api.get<Response<{ product_code: string }>>(
      "/mattresses/next-product-code",
    );
    return data.data.product_code;
  },
    async uploadImage(file: File) {
    const { data } = await api.post<Response<{ image_url: string }>>(
      "/mattresses/upload-image",
      file,
      { headers: { "Content-Type": file.type } },
    );
    return data.data.image_url;
  },
  async create(payload: MattressPayload) {
    const { data } = await api.post<Response<MattressRecord>>(
      "/mattresses",
      payload,
    );
    return data.data;
  },
  async update(id: number, payload: Partial<MattressPayload>) {
    const { data } = await api.put<Response<MattressRecord>>(
      `/mattresses/${id}`,
      payload,
    );
    return data.data;
  },
  async setStatus(id: number, status: MattressRecord["status"]) {
    const { data } = await api.patch<Response<MattressRecord>>(
      `/mattresses/${id}/status`,
      { status },
    );
    return data.data;
  },
  async remove(id: number) {
    const { data } = await api.delete<Response<null>>(`/mattresses/${id}`);
    return data;
  },
};
