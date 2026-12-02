import { redirect } from "next/navigation";

// The dashboard owns the authenticated inbox and merchant selector.
export default async function ConversationsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (typeof params.merchantId === "string") query.set("merchantId", params.merchantId);
  redirect(`/dashboard${query.size ? `?${query}` : ""}`);
}
