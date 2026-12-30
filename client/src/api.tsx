import { create } from "zustand";
import { QueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
export const cache = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
});
type User = {
  name: string;
  email: string;
  role: string;
  id: string;
  sid: string;
};
export const session = create<{ user?: User; ready: boolean; dark: boolean }>(
  () => ({ ready: false, dark: localStorage.theme === "dark" }),
);
let token = "",
  pending: Promise<void> | undefined;
const root = import.meta.env.VITE_API || "/api/v1";
export function reset() {
  token = "";
  cache.clear();
  session.setState({ user: undefined, ready: true });
}
function accept(data: any) {
  token = data.token;
  session.setState({ ready: true, user: data.user });
}
export function renew() {
  return (pending ??= (async () => {
    try {
      const run = async () => {
        const previous = session.getState().user;
        const data = await api("/auth/refresh", "POST", {}, false);
        if (previous && previous.sid !== data.user.sid) {
          reset();
          return;
        }
        accept(data);
      };
      if (navigator.locks)
        await navigator.locks.request("session-refresh", run);
      else await run();
    } catch {
      reset();
    }
  })().finally(() => (pending = undefined)));
}
export async function api(
  path: string,
  method = "GET",
  body?: any,
  retry = true,
  key = crypto.randomUUID(),
): Promise<any> {
  const res = await fetch(root + path, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-SpendWise": "1",
      "Idempotency-Key": key,
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: JSON.stringify(body),
  });
  if (res.status === 401 && retry && token) {
    await renew();
    if (token) return api(path, method, body, false, key);
  }
  if (path.startsWith("/export") && res.ok) return res.blob();
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Request failed");
  if (path === "/auth/login") accept(data);
  return data;
}
export function useData(path: string) {
  return useQuery({
    queryKey: [path],
    queryFn: () => api(path),
    enabled: !!path,
  });
}
export async function save(path: string, method: string, body?: any) {
  try {
    await api(path, method, body);
    await cache.invalidateQueries();
    toast.success("Changes saved");
    return true;
  } catch (e: any) {
    toast.error(e.message);
    return false;
  }
}
export const today = () => new Date().toISOString().slice(0, 10);
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export function paise(v: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(v))
    throw Error("Enter rupees with up to two decimal places");
  const [a, b = ""] = v.split(".");
  return Number(a + b.padEnd(2, "0"));
}
export function State({ q }: { q: any }) {
  return q.isError ? (
    <article role="alert">
      {q.error.message} <button onClick={() => q.refetch()}>Retry</button>
    </article>
  ) : (
    <div className="skeleton animate-pulse">Loading…</div>
  );
}
