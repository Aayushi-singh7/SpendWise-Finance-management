import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from "recharts";
import { money, today, useData, State } from "./api";
import { Wallet, ArrowDownLeft, ArrowUpRight, PiggyBank } from "lucide-react";
export function Range({
  from,
  to,
  set,
}: {
  from: string;
  to: string;
  set: (v: [string, string]) => void;
}) {
  function select(v: string) {
    const d = new Date(today());
    if (v === "Week") d.setUTCDate(d.getUTCDate() - 6);
    else {
      d.setUTCDate(1);
      if (v === "Year") d.setUTCMonth(0);
    }
    set([d.toISOString().slice(0, 10), today()]);
  }
  return (
    <div className="row">
      {["Week", "Month", "Year"].map((v) => (
        <button key={v} onClick={() => select(v)}>
          {v}
        </button>
      ))}
      <input
        aria-label="From"
        type="date"
        value={from}
        onChange={(e) => set([e.target.value, to])}
      />
      <input
        aria-label="To"
        type="date"
        value={to}
        onChange={(e) => set([from, e.target.value])}
      />
    </div>
  );
}
export function Dashboard() {
  const [[from, to], set] = useState([today().slice(0, 7) + "-01", today()]);
  const q = useData("/dashboard?from=" + from + "&to=" + to),
    c = useData("/categories");
  const [trend, toggle] = useState(false);
  const [heat, choose] = useState(today().slice(0, 7));
  const h = useData(
    "/dashboard?from=" +
      heat +
      "-01&to=" +
      new Date(Date.UTC(+heat.slice(0, 4), +heat.slice(5), 0))
        .toISOString()
        .slice(0, 10),
  );
  if (!c.data) return <State q={c} />;
  const d = q.data,
    cat = (id: string) => c.data.find((x: any) => x._id === id);
  const pie = Object.keys(d?.categories || {}).map((k) => ({
    ...cat(k),
    value: d.categories[k],
  }));
  const change = (k: string) =>
    d.previous[k]
      ? (
          ((d.current[k] - d.previous[k]) * 100) /
          Math.abs(d.previous[k])
        ).toFixed(1) + "% this month"
      : "No previous month baseline";
  const common = (
    <>
      <CartesianGrid
        vertical={false}
        strokeDasharray="4 4"
        stroke="#94a3b844"
      />
      <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} fontSize={11} />
      <YAxis width={74} tickFormatter={money} fontSize={11} />
      <Tooltip formatter={(v) => money(Number(v))} />
      <Legend />
    </>
  );
  const max = Math.max(1, ...(h.data?.series || []).map((s: any) => s.expense));
  return (
    <>
      <Range {...{ from, to, set }} />
      {!d ? (
        <State q={q} />
      ) : (
        <>
          <div className="metrics">
            {["Recorded balance", "Income", "Expenses", "Monthly savings"].map(
              (title, i) => {
                const Icon = [Wallet, ArrowDownLeft, ArrowUpRight, PiggyBank][
                  i
                ];
                return (
                  <article key={title}>
                    <div className="row">
                      <Icon size={20} />
                      {title}
                    </div>
                    <strong>
                      {money(
                        [d.balance, d.income, d.expense, d.current.savings][i],
                      )}
                    </strong>
                    <small>
                      {
                        [
                          "All entries",
                          change("income"),
                          change("expense"),
                          (d.current.rate == null
                            ? "No income"
                            : d.current.rate + "% saved") +
                            " · " +
                            change("savings"),
                        ][i]
                      }
                    </small>
                  </article>
                );
              },
            )}
          </div>
          <div className="pair">
            <article>
              <div className="between">
                <h2>Cash flow</h2>
                <button onClick={() => toggle(!trend)}>
                  {trend ? "Income vs expenses" : "Balance trend"}
                </button>
              </div>
              {!d.series.length ? (
                <p>No transactions in this period.</p>
              ) : (
                <ResponsiveContainer width="100%" height={270}>
                  {trend ? (
                    <LineChart data={d.series}>
                      {common}
                      <Line dataKey="balance" stroke="#10b981" />
                      <Line dataKey="expense" stroke="#818cf8" />
                    </LineChart>
                  ) : (
                    <BarChart data={d.series}>
                      {common}
                      <Bar
                        dataKey="income"
                        fill="#10b981"
                        radius={5}
                        maxBarSize={32}
                      />
                      <Bar
                        dataKey="expense"
                        fill="#818cf8"
                        radius={5}
                        maxBarSize={32}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              )}
            </article>
            <article>
              <h2>Spending by category</h2>
              {pie.length ? (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={pie}
                        dataKey="value"
                        innerRadius={57}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {pie.map((x) => (
                          <Cell key={x._id} fill={x.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => money(Number(v))} />
                    </PieChart>
                  </ResponsiveContainer>
                  {pie.map((x) => (
                    <div className="between" key={x._id}>
                      <span>
                        <b style={{ color: x.color }}>●</b> {x.name}
                      </span>
                      {money(x.value)}
                    </div>
                  ))}
                </>
              ) : (
                <p>No expenses yet.</p>
              )}
            </article>
          </div>
          <div className="pair">
            <article>
              <h2>Recent activity</h2>
              {d.recent.length
                ? d.recent.map((x: any) => (
                    <div className="between item" key={x._id}>
                      <span>
                        {cat(x.category)?.icon}{" "}
                        {x.merchant || x.description || cat(x.category)?.name}
                        <small>
                          {x.date} · {x.method}
                        </small>
                      </span>
                      <b className={x.type}>
                        {x.type === "expense" ? "−" : "+"}
                        {money(x.amount)}
                      </b>
                    </div>
                  ))
                : "Add a transaction to get started."}
            </article>
            <article>
              <h2>Daily spending</h2>
              <input
                aria-label="Heatmap month"
                type="month"
                value={heat}
                onChange={(e) => e.target.value && choose(e.target.value)}
              />
              {h.data ? (
                <div className="heat">
                  {Array.from(
                    {
                      length: new Date(
                        +heat.slice(0, 4),
                        +heat.slice(5),
                        0,
                      ).getDate(),
                    },
                    (_, i) => {
                      const n =
                        h.data.series.find(
                          (s: any) => Number(s.date.slice(-2)) === i + 1,
                        )?.expense || 0;
                      return (
                        <span
                          tabIndex={0}
                          key={i}
                          data-value={money(n)}
                          title={money(n)}
                          style={{
                            background:
                              "rgba(16,185,129," +
                              (0.06 + (0.85 * n) / max) +
                              ")",
                          }}
                        >
                          {i + 1}
                        </span>
                      );
                    },
                  )}
                </div>
              ) : (
                <State q={h} />
              )}
            </article>
          </div>
        </>
      )}
    </>
  );
}
