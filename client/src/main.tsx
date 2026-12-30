import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { cache, renew, session, api, reset } from "./api";
import { lazy, Suspense, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  Navigate,
  useLocation,
} from "react-router-dom";
import { Toaster, toast } from "sonner";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Shapes,
  Wallet,
  Target,
  Repeat,
  ChartSpline,
  FileText,
  Settings2,
  Shield,
  Menu,
  Moon,
  Sun,
  LogOut,
  Plus,
  ArrowUpRight,
  Layers,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plans, Editor } from "./Forms";
import { Transactions } from "./Transactions";
import { Settings, Admin, Insights } from "./Pages";
import { Button } from "./components/ui/button";
import "./style.css";
const Dashboard = lazy(() =>
  import("./Dashboard").then((m) => ({ default: m.Dashboard })),
);
void renew();
function Brand() {
  return (
    <Link className="brand" to="/">
      <Layers />
      SpendWise
    </Link>
  );
}
function Landing() {
  return (
    <div className="landing">
      <header>
        <Brand />
        <Link to="/login">Sign in ↗</Link>
      </header>
      <div className="hero">
        <div>
          <b className="eyebrow">PERSONAL FINANCE · INR</b>
          <h1>
            Know where
            <br />
            your money <em>goes.</em>
          </h1>
          <p>
            Follow every rupee, set monthly limits and see how close you are to
            your next goal.
          </p>
          <Button asChild>
            <Link to="/register">
              Create your account <ArrowUpRight />
            </Link>
          </Button>
        </div>
        <div className="art" aria-hidden>
          <div className="orbit" />
          <div className="bank back" />
          <div className="bank">
            <Layers size={40} />
            SpendWise<span>₹</span>
            <i>PERSONAL</i>
          </div>
        </div>
      </div>
      <div className="features">
        {[
          [Wallet, "Track expenses", "Search and organize your transactions."],
          [Target, "Plan ahead", "Set budgets and savings goals."],
          [ChartSpline, "See patterns", "Review trends and unusual activity."],
        ].map(([Icon, title, body]: any) => (
          <section key={title}>
            <Icon />
            <h2>{title}</h2>
            {body}
          </section>
        ))}
      </div>
    </div>
  );
}
const schema = z.object({
  email: z.email(),
  password: z.string().min(10).max(72),
  name: z.string().trim().min(1).max(60).optional(),
});
function Auth({ signup = false }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });
  return (
    <div className="auth">
      <article>
        <Brand />
        <h1>{signup ? "Create account" : "Welcome back"}</h1>
        <form
          onSubmit={handleSubmit(async ({ email, password, name }) => {
            try {
              if (signup)
                await api("/auth/register", "POST", { email, password, name });
              await api("/auth/login", "POST", { email, password });
            } catch (e: any) {
              toast.error(e.message);
            }
          })}
        >
          {signup && (
            <label>
              Name
              <input autoComplete="name" {...register("name")} />
            </label>
          )}
          <label>
            Email
            <input autoComplete="email" type="email" {...register("email")} />
          </label>
          <label>
            Password
            <input
              autoComplete={signup ? "new-password" : "current-password"}
              type="password"
              {...register("password")}
            />
          </label>
          <small>10–72 bytes</small>
          {Object.values(errors).map((e) => (
            <p role="alert" key={e.message}>
              {e.message}
            </p>
          ))}
          <Button disabled={isSubmitting}>
            {signup ? "Create account" : "Sign in"}
          </Button>
        </form>
        <Link to={signup ? "/login" : "/register"}>
          {signup ? "Sign in instead" : "Create an account"}
        </Link>
      </article>
    </div>
  );
}
const pages = [
  [
    "dashboard",
    "Overview",
    LayoutDashboard,
    <>
      <Dashboard />
      <div className="pair">
        <Plans path="budgets" compact />
        <Plans path="goals" compact />
      </div>
    </>,
  ],
  ["transactions", "Transactions", ArrowLeftRight, <Transactions />],
  ["categories", "Categories", Shapes, <Plans path="categories" />],
  ["budgets", "Budgets", Wallet, <Plans path="budgets" />],
  ["goals", "Savings goals", Target, <Plans path="goals" />],
  ["rules", "Recurring", Repeat, <Plans path="rules" />],
  ["analytics", "Analytics", ChartSpline, <Insights />],
  ["reports", "Reports", FileText, <Transactions reports />],
  ["settings", "Profile & security", Settings2, <Settings />],
  ["admin", "Admin", Shield, <Admin />],
] as const;
function App() {
  const { user, ready, dark } = session(),
    { pathname } = useLocation();
  const [menu, toggle] = useState(false),
    [add, open] = useState(false);
  const available = pages.filter(
    ([k]) => k !== "admin" || user?.role === "ADMIN",
  );
  const page = available.find(([k]) => pathname === "/" + k);
  if (!ready) return <div className="skeleton">Loading…</div>;
  if (!user)
    return (
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/register" element={<Auth key="register" signup />} />
        <Route path="/login" element={<Auth key="login" />} />
        <Route
          path="*"
          element={page ? <Navigate to="/login" /> : <Missing />}
        />
      </Routes>
    );
  if (["/", "/register", "/login"].includes(pathname))
    return <Navigate to="/dashboard" replace />;
  if (!page) return <Missing />;
  return (
    <div
      className={dark ? "shell dark" : "shell"}
      onKeyDown={(e) => e.key === "Escape" && toggle(false)}
    >
      {menu && (
        <button
          aria-label="Close menu"
          className="shade"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "open" : ""}>
        <Brand />
        <small>WORKSPACE</small>
        {available.map(([path, name, Icon]) => (
          <NavLink key={path} to={"/" + path} onClick={() => toggle(false)}>
            <Icon size={19} />
            {name}
          </NavLink>
        ))}
        <button
          onClick={async () => {
            try {
              await api("/auth/logout", "POST");
              reset();
              open(false);
              toggle(false);
            } catch {
              toast.error("Could not sign out. Retry.");
            }
          }}
        >
          <LogOut size={18} />
          Sign out
        </button>
      </aside>
      <main>
        <header>
          <div className="row">
            <button
              aria-label="Menu"
              className="mobile"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <div>
              <small>Welcome, {user.name}</small>
              <h1>{page[1]}</h1>
            </div>
          </div>
          <div className="row">
            <button
              aria-label="Toggle theme"
              onClick={() => {
                session.setState({ dark: !dark });
                localStorage.theme = dark ? "light" : "dark";
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <Button aria-label="Add transaction" onClick={() => open(true)}>
              <Plus />
              <span>Add transaction</span>
            </Button>
          </div>
        </header>
        <Suspense fallback={<div className="skeleton">Loading…</div>}>
          {page[3]}
        </Suspense>
      </main>
      {add && <Editor path="transactions" close={() => open(false)} />}
    </div>
  );
}
function Missing() {
  return (
    <div className="auth">
      <article>
        <h1>404 · Page unavailable</h1>
        <Link to="/">Back home</Link>
      </article>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cache}>
    <BrowserRouter>
      <App />
      <Toaster richColors />
    </BrowserRouter>
  </QueryClientProvider>,
);
