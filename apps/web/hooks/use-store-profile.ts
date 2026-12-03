"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useDashboardSession } from "../app/dashboard/providers";
import { LineApiError, readLineStoreProfile } from "../lib/merchant-line-api";

export function useStoreProfile(merchantId: string | null) {
  const session = useDashboardSession();
  const enabled = Boolean(merchantId && session?.active);
  const query = useQuery({
    queryKey: ["line-store-profile", session?.userId, merchantId],
    queryFn: async ({ signal }) => {
      const profile = await readLineStoreProfile(merchantId!, signal);
      if (profile.merchantId !== merchantId) throw new LineApiError(404);
      return profile;
    },
    enabled, staleTime: 5 * 60 * 1000, gcTime: 0,
    retry: (count, error) => !(error instanceof LineApiError && [401, 403, 404].includes(error.status)) && count < 1,
  });
  const denied = query.error instanceof LineApiError && [401, 403, 404].includes(query.error.status);
  useEffect(() => { if (query.error instanceof LineApiError && query.error.status === 401) session?.suspend(); }, [query.error, session?.suspend]);
  return { profile: enabled && !denied ? query.data : undefined, loading: enabled && query.isLoading };
}
