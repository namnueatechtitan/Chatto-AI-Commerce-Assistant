"use client";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useDashboardSession } from "../app/dashboard/providers";
import { ApiError, getInbox, getInboxHistory } from "../lib/api";
import type { InboxConversation, InboxMessage } from "../types/inbox";

function useInboxContext(merchantId: string | null, kind: string, conversationId?: string) {
  const session = useDashboardSession(), client = useQueryClient();
  const userId = session?.userId;
  useEffect(() => () => {
    const queryKey = [kind, userId, merchantId, ...(conversationId ? [conversationId] : [])];
    void client.cancelQueries({ queryKey });
    client.removeQueries({ queryKey });
  }, [client, kind, userId, merchantId, conversationId]);
  return { session, enabled: Boolean(session?.active && merchantId), userId };
}
function useInboxError(error: Error | null, session: ReturnType<typeof useDashboardSession>) {
  const unauthorized = error instanceof ApiError && error.status === 401;
  useEffect(() => { if (unauthorized) session?.suspend(); }, [unauthorized, session?.suspend]);
  const requiresLogin = unauthorized || Boolean(session && !session.active);
  return { error: requiresLogin ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง" : error?.message ?? null, requiresLogin };
}
const retry = (count: number, error: Error) => !(error instanceof ApiError && [400, 401, 404].includes(error.status)) && count < 1;

export function useConversationInbox(merchantId: string | null, search: string, filter = "all") {
  const { session, enabled, userId } = useInboxContext(merchantId, "inbox-rooms");
  const [term, setTerm] = useState(search);
  useEffect(() => { const timer = setTimeout(() => setTerm(search.trim()), 300); return () => clearTimeout(timer); }, [search]);
  const query = useInfiniteQuery({
    queryKey: ["inbox-rooms", userId, merchantId, term, filter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => getInbox(merchantId!, term, pageParam, signal, filter),
    getNextPageParam: page => page.nextCursor ?? undefined,
    enabled, gcTime: 0, retry, refetchInterval: 5000,
  });
  const state = useInboxError(query.error, session);
  const rooms = new Map<string, InboxConversation>();
  if (enabled && !state.error) for (const page of query.data?.pages ?? []) for (const room of page.items)
    if (!rooms.has(room.conversationId)) rooms.set(room.conversationId, room);
  return { ...state, items: [...rooms.values()].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt) || b.conversationId.localeCompare(a.conversationId)),
    isLoading: enabled && query.isLoading, searching: term !== search.trim(),
    hasNextPage: query.hasNextPage, isFetchingNextPage: query.isFetchingNextPage,
    loadMore: () => { if (enabled && !query.isFetching) void query.fetchNextPage(); },
    refresh: () => { if (enabled) void query.refetch(); } };
}

export function useConversationHistory(merchantId: string, conversationId: string) {
  const { session, enabled, userId } = useInboxContext(merchantId, "inbox-history", conversationId);
  const query = useInfiniteQuery({
    queryKey: ["inbox-history", userId, merchantId, conversationId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => getInboxHistory(merchantId, conversationId, pageParam, signal),
    getNextPageParam: page => page.nextCursor ?? undefined,
    enabled, gcTime: 0, retry, refetchInterval: 5000,
  });
  const state = useInboxError(query.error, session);
  const messages = new Map<string, InboxMessage>();
  if (enabled && !state.error) for (const page of query.data?.pages ?? []) for (const message of page.items)
    if (!messages.has(message.id)) messages.set(message.id, message);
  return { ...state, messages: [...messages.values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id)),
    customer: enabled && !state.error ? query.data?.pages[0]?.customer : undefined,
    status: enabled && !state.error ? query.data?.pages[0]?.status : undefined,
    isLoading: enabled && query.isLoading, hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage, loadMore: () => query.fetchNextPage(),
    refresh: () => { if (enabled) void query.refetch(); } };
}
