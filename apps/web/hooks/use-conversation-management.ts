"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useDashboardSession } from "../app/dashboard/providers";
import { changeConversation, ConversationActionError, getConversationDetail, getConversationStats, getCustomerIssues, type IssueFilter } from "../lib/conversation-management-api";

function useScopedQuery<T>(kind: string, merchantId: string | null, parts: (string | number)[], loader: (signal: AbortSignal) => Promise<T>) {
  const session = useDashboardSession();
  const enabled = Boolean(session?.active && merchantId);
  const query = useQuery({ queryKey: [kind, session?.userId, merchantId, ...parts], queryFn: ({ signal }) => loader(signal), enabled,
    gcTime: 0, refetchInterval: 5000, retry: (count, error) => !(error instanceof ConversationActionError && [400, 401, 403, 404].includes(error.status)) && count < 1 });
  useEffect(() => { if (query.error instanceof ConversationActionError && query.error.status === 401) session?.suspend(); }, [query.error, session?.suspend]);
  return { ...query, data: enabled && !query.error ? query.data : undefined,
    error: session && !session.active ? new ConversationActionError(401) : query.error };
}
export const useManagedConversation = (merchantId: string | null, id: string, issueId?: string) => useScopedQuery("conversation-management", merchantId, [id, issueId ?? ""], signal => getConversationDetail(merchantId!, id, signal, issueId));
export const useConversationStats = (merchantId: string | null) => useScopedQuery("conversation-stats", merchantId, [], signal => getConversationStats(merchantId!, signal));
export const useCustomerIssues = (merchantId: string | null, filter: IssueFilter, page: number, size: number) => useScopedQuery("customer-issues", merchantId, [filter, page, size], signal => getCustomerIssues(merchantId!, filter, page, size, signal));
export function useConversationActions(merchantId: string, id: string) {
  const client = useQueryClient(), session = useDashboardSession();
  const [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null);
  const refresh = () => client.invalidateQueries({ predicate: query => query.queryKey[1] === session?.userId && query.queryKey[2] === merchantId &&
    ["inbox-rooms", "inbox-history", "conversation-management", "conversation-stats", "customer-issues", "dashboard-readiness"].includes(String(query.queryKey[0])) });
  async function change<T = unknown>(action: Parameters<typeof changeConversation>[2], body: Record<string, unknown>): Promise<T | null> {
    if (pending) return null;
    setPending(true); setError(null);
    try { const result = await changeConversation<T>(merchantId, id, action, body); await refresh(); return result; }
    catch (error) { if (error instanceof ConversationActionError && error.status === 401) session?.suspend(); setError(error instanceof ConversationActionError ? error.message : "เครือข่ายขัดข้อง กรุณาลองใหม่"); await refresh(); return null; }
    finally { setPending(false); }
  }
  return { change, pending, error, refresh };
}
