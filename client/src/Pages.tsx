import { useState } from "react";
import { api, money, reset, save, session, State, useData } from "./api";
import { Field } from "./Forms";
import { Pager } from "./Transactions";
import { toast } from "sonner";
export function Settings() {
  const { user } = session(),
    q = useData("/auth/sessions");
  return (
    <>
      <article>
        <h2>{user?.name}</h2>
        <p>
          {user?.email} · {user?.role}
        </p>
        <form
          className="fields"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api(
                "/auth/password",
                "POST",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              reset();
              toast.success("Password changed. Sign in again.");
            } catch (e: any) {
              toast.error(e.message);
            }
          }}
        >
          <Field name="current" label="Current password" type="password" />
          <Field
            name="password"
            type="password"
            label="New password"
            minLength={10}
          />
          <button>Change password and sign out everywhere</button>
        </form>
      </article>
      <article>
        <h2>Active sessions</h2>
        {q.data ? (
          q.data.map((s: any) => (
            <div key={s._id} className="item">
              {s._id === user?.sid ? "This device" : s.device}
              <small>{s.createdAt}</small>
              <button
                onClick={async () => {
                  if (
                    confirm("Revoke access?") &&
                    (await save("/auth/sessions/" + s._id, "DELETE")) &&
                    s._id === user?.sid
                  )
                    reset();
                }}
              >
                Revoke
              </button>
            </div>
          ))
        ) : (
          <State q={q} />
        )}
      </article>
    </>
  );
}
export function Admin() {
  const [page, flip] = useState(1),
    q = useData("/admin?page=" + page),
    d = q.data,
    { user } = session();
  if (!d) return <State q={q} />;
  return (
    <>
      <article>
        <h2>
          {d.total} accounts · {d.active} active
        </h2>
        <p>
          {d.transactions} transactions · {d.budgets} budgets · {d.goals} goals
        </p>
        {d.users.map((x: any) => (
          <div className="item between" key={x._id}>
            {x.email} · {x.role}
            {user?.id !== x._id && (
              <button
                onClick={() =>
                  confirm("Change access for " + x.email + "?") &&
                  save("/admin/" + x._id, "PUT", { active: !x.active })
                }
              >
                {x.active ? "Deactivate" : "Activate"}
              </button>
            )}
          </div>
        ))}
        <Pager {...{ page, flip, total: d.total, size: 25 }} />
      </article>
      <article>
        <h2>Recent audit events</h2>
        {d.events.map((x: any) => (
          <div className="item" key={x._id}>
            {x.event}
            <small>
              {x.createdAt} · {x.actor} {x.target}
            </small>
          </div>
        ))}
      </article>
    </>
  );
}
export function Insights() {
  const q = useData("/insights"),
    w = useData("/wellness"),
    c = useData("/categories"),
    d = q.data;
  if (!d || !w.data || !c.data) return <State q={!d ? q : !w.data ? w : c} />;
  return (
    <>
      <div className="pair">
        <article>
          <h2>Monthly spending estimate</h2>
          <strong>
            {d.forecast === null ? "More history needed" : money(d.forecast)}
          </strong>
          {d.series.map((s: any) => (
            <div className="between item" key={s.date}>
              {s.date}
              <b>{money(s.amount)}</b>
            </div>
          ))}
          <p>
            Average of three complete months with expenses. One-off purchases,
            missing entries and seasonal changes can skew the next month’s
            estimate.
          </p>
        </article>
        <article>
          <h2>Financial wellness</h2>
          <strong>
            {w.data.score === null
              ? "More history needed"
              : w.data.score + " / 100"}
          </strong>
          <p>
            Requires last month’s income and spending in all three prior months.
            Last month’s savings rate earns up to 40 points at 20%. Consistency
            earns 25 × (1 − monthly range / mean), floored at zero. The share of
            last month’s budgets met earns up to 20 and average goal progress up
            to 15. Missing optional factors are excluded and weights rescaled.
          </p>
          <small>
            Informational only. This is neither a credit score nor professional
            advice.
          </small>
        </article>
      </div>
      <article>
        <h2>Review this month</h2>
        {!d.eligible
          ? "Record six expenses in the prior three months to enable alerts."
          : !d.alerts.length
            ? "No unusual activity detected."
            : d.alerts.map((x: any) => (
                <div className="between item" key={x.key}>
                  {c.data.find((a: any) => a._id === x.category)?.name} ·{" "}
                  {money(x.amount)} · {x.reason}
                  <button
                    onClick={() => save("/dismiss", "POST", { key: x.key })}
                  >
                    Dismiss
                  </button>
                </div>
              ))}
      </article>
    </>
  );
}
