import { useCallback, useEffect, useState } from "react";
import {
  mattressService,
  type MattressRecord,
  type MasterOption,
  type ColorOption,
  type MattressPayload,
} from "../services/mattressService";

export function useMattresses(search: string, status: string) {
  const [records, setRecords] = useState<MattressRecord[]>([]);
  const [sizes, setSizes] = useState<MasterOption[]>([]);
  const [variants, setVariants] = useState<MasterOption[]>([]);
  const [colors, setColors] = useState<ColorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [rows, sizeRows, variantRows, colorRows] = await Promise.all([
        mattressService.list({ search: search.trim(), status }),
        mattressService.sizes(),
        mattressService.variants(),
        mattressService.colors(),
      ]);
      setRecords(rows);
      setSizes(sizeRows);
      setVariants(variantRows);
      setColors(colorRows);
    } catch (e) {
      const x = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      setError(
        x.response?.data?.message ||
          x.message ||
          "Unable to load mattress records.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, status]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const create = async (payload: MattressPayload) => {
    const result = await mattressService.create(payload);
    await refresh();
    return result;
  };
  const update = async (id: number, payload: Partial<MattressPayload>) => {
    const result = await mattressService.update(id, payload);
    await refresh();
    return result;
  };
  const setStatusFor = async (id: number, value: MattressRecord["status"]) => {
    const result = await mattressService.setStatus(id, value);
    await refresh();
    return result;
  };
  const remove = async (id: number) => {
    await mattressService.remove(id);
    await refresh();
  };
  return {
    records,
    sizes,
    variants,
    colors,
    loading,
    error,
    refresh,
    create,
    update,
    setStatusFor,
    remove,
  };
}
