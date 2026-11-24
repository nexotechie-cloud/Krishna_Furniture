import { useCallback, useEffect, useState } from 'react';
import { colorService, type ColorPayload, type ColorRecord } from '../services/colorService';

const readError = (error: unknown) => {
  const candidate = error as { response?: { data?: { message?: string } }; message?: string };
  return candidate?.response?.data?.message || candidate?.message || 'Unable to load colors.';
};

export type ColorStatusFilter = 'all' | 'active' | 'inactive';

export const useColors = (search: string, status: ColorStatusFilter) => {
  const [colors, setColors] = useState<ColorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await colorService.list({ search: search.trim() || undefined, status });
      setColors(result);
    } catch (err) {
      setError(readError(err));
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load remote records when filters change.
  useEffect(() => { void refresh(); }, [refresh]);

  const create = async (payload: ColorPayload) => {
    const record = await colorService.create(payload);
    await refresh();
    return record;
  };

  const update = async (id: number, payload: ColorPayload) => {
    const record = await colorService.update(id, payload);
    await refresh();
    return record;
  };

  const setStatusForColor = async (id: number, is_active: boolean) => {
    const record = await colorService.setStatus(id, is_active);
    await refresh();
    return record;
  };
  const deleteColorById = async (id: number) => {
  await colorService.remove(id);
  await refresh();
  
};

  return { colors, loading, error, refresh, create, update, setStatusForColor,deleteColorById  };
};
