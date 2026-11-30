import { useCallback, useEffect, useState } from "react";
import {
  sizeService,
  type SizePayload,
  type SizeRecord,
  type ProductType,
} from "../services/sizeService";
export type MasterStatus = "all" | "active" | "inactive";
const messageOf = (e: unknown) => {
  const x = e as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  return x.response?.data?.message || x.message || "Unable to load sizes.";
};
export function useSizes(
  search: string,
  status: MasterStatus,
  productType: ProductType | "ALL",
) {
  const [records, setRecords] = useState<SizeRecord[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRecords(
        await sizeService.list({
          search: search.trim() || undefined,
          status,
          product_type: productType === "ALL" ? undefined : productType,
        }),
      );
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  }, [search, status, productType]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const create = async (p: SizePayload) => {
    const r = await sizeService.create(p);
    await refresh();
    return r;
  };
  const update = async (id: number, p: SizePayload) => {
    const r = await sizeService.update(id, p);
    await refresh();
    return r;
  };
  const setStatusForSize = async (id: number, a: boolean) => {
    const r = await sizeService.setStatus(id, a);
    await refresh();
    return r;
  };
  const deleteSize = async (id: number) => {
    const r = await sizeService.remove(id);
    await refresh();
    return r;
  };
  return {
    records,
    loading,
    error,
    refresh,
    create,
    update,
    setStatusForSize,
    deleteSize,
  };
}
