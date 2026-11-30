import { useCallback, useEffect, useState } from "react";
import {
  variantService,
  type VariantPayload,
  type VariantRecord,
  type ProductType,
} from "../services/variantService";
import type { MasterStatus } from "../../SizeMaster/hooks/useSizes";
const messageOf = (e: unknown) => {
  const x = e as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  return x.response?.data?.message || x.message || "Unable to load variants.";
};
export function useVariants(
  search: string,
  status: MasterStatus,
  productType: ProductType | "ALL",
) {
  const [records, setRecords] = useState<VariantRecord[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRecords(
        await variantService.list({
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
  const create = async (p: VariantPayload) => {
    const r = await variantService.create(p);
    await refresh();
    return r;
  };
  const update = async (id: number, p: VariantPayload) => {
    const r = await variantService.update(id, p);
    await refresh();
    return r;
  };
  const setStatusForVariant = async (id: number, a: boolean) => {
    const r = await variantService.setStatus(id, a);
    await refresh();
    return r;
  };
  const deleteVariant = async (id: number) => {
    const r = await variantService.remove(id);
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
    setStatusForVariant,
    deleteVariant,
  };
}
