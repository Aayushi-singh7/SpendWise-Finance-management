import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { api, money, paise, save, today, useData, State, cache } from "./api";
export const methods = [
  "Cash",
  "UPI",
  "Debit Card",
  "Credit Card",
  "Bank Transfer",
];
export function Field({
  label,
  name,
  type = "text",
  options,
  value = "",
  required = true,
  ...rest
}: any) {
  const attrs = { name, required, defaultValue: value, ...rest };
  return (
    <label>
      {label}
      {options ? (
        <select {...attrs}>
          {options.map((o: any) => (
            <option key={o._id ?? o} value={o._id ?? o}>
              {o.name ?? o}
            </option>
          ))}
        </select>
      ) : (
        <input {...attrs} type={type} />
      )}
    </label>
  );
}
export function Modal({ title, close, children }: any) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="between">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Editor({ path, item = {}, close }: any) {
  const c = useData("/categories"),
    [type, set] = useState(item.type || "expense"),
    [busy, wait] = useState(false);
  const [choice, pick] = useState(item.category || ""),
    [hint, show] = useState<any>();
  const [key] = useState(() => crypto.randomUUID());
  const tx = ["transactions", "rules"].includes(path),
    cat = path === "categories",
    budget = path === "budgets",
    deposit = path === "deposit";
  const edit = item._id && !deposit;
  if (!c.data) return <State q={c} />;
  const options = c.data.filter(
    (x: any) => x.type === type && (!x.archived || item.category === x._id),
  );
  async function suggest(form: HTMLFormElement) {
    if (type !== "expense") return;
    const data = new FormData(form);
    try {
      show(
        await api("/suggest", "POST", {
          merchant: data.get("merchant"),
          description: data.get("description"),
        }),
      );
    } catch {
      show(null);
    }
  }
  return (
    <Modal
      close={close}
      title={
        deposit
          ? "Record contribution"
          : edit
            ? "Edit details"
            : "New " +
              (
                {
                  transactions: "transaction",
                  categories: "category",
                  budgets: "budget",
                  goals: "goal",
                  rules: "recurring entry",
                } as any
              )[path]
      }
    >
      <form
        className="fields"
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          const b: any = Object.fromEntries(new FormData(e.currentTarget));
          try {
            if (!cat) b.amount = paise(b.amount);
            if (edit || deposit) b.version = item.version;
            if (cat) {
              b.type = type;
              b.archived = item.archived || false;
            }
            if (tx)
              b.tags = b.tags
                .split(",")
                .map((s: string) => s.trim())
                .filter(Boolean);
            await api(
              deposit
                ? "/goals/" + item._id
                : "/" + path + (edit ? "/" + item._id : ""),
              edit ? "PUT" : "POST",
              b,
              true,
              key,
            );
            await cache.invalidateQueries();
            toast.success("Saved");
            close();
          } catch (err: any) {
            toast.error(err.message);
          } finally {
            wait(false);
          }
        }}
      >
        {(tx || cat) && (
          <Field
            label="Type"
            name="type"
            value={type}
            options={["expense", "income"]}
            disabled={cat && !!edit}
            onChange={(e: any) => {
              set(e.target.value);
              pick("");
              show(null);
            }}
          />
        )}
        {(cat || path === "goals") && (
          <Field name="name" label="Name" value={item.name} />
        )}
        {cat ? (
          <>
            <Field
              name="icon"
              label="Icon or emoji"
              value={item.icon || "🌿"}
            />
            <Field
              name="color"
              label="Color"
              type="color"
              value={item.color || "#059669"}
            />
          </>
        ) : (
          <Field
            label={
              deposit
                ? "Contribution · ₹" +
                  " (remaining " +
                  money(item.amount - item.saved) +
                  ")"
                : path === "goals"
                  ? "Target (₹)"
                  : "Amount (₹)"
            }
            name="amount"
            value={edit ? item.amount / 100 : ""}
            inputMode="decimal"
          />
        )}
        {tx && (
          <>
            <Field
              label="Merchant"
              name="merchant"
              required={false}
              value={item.merchant}
              onBlur={(e: any) => suggest(e.target.form)}
            />
            <Field
              label="Description"
              name="description"
              value={item.description}
              required={false}
              onBlur={(e: any) => suggest(e.target.form)}
            />
          </>
        )}
        {(tx || budget) && (
          <label>
            Category
            <select
              required
              name="category"
              value={choice}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">Choose category</option>
              {budget && <option value="all">All expenses</option>}
              {options.map((x: any) => (
                <option key={x._id} value={x._id}>
                  {x.icon} {x.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {tx && type === "expense" && hint?.category && (
          <button type="button" onClick={() => pick(hint.category)}>
            {hint.reason} · Use{" "}
            {options.find((x: any) => x._id === hint.category)?.name}
          </button>
        )}
        {tx && (
          <>
            <Field
              label="Payment method"
              name="method"
              value={item.method || "UPI"}
              options={methods}
            />
            <Field
              name="tags"
              label="Tags, comma separated"
              required={false}
              value={item.tags?.join(", ")}
            />
          </>
        )}
        {budget && (
          <Field
            name="month"
            label="Period"
            type="month"
            value={item.month || today().slice(0, 7)}
          />
        )}
        {(tx || path === "goals") && (
          <Field
            name="date"
            type="date"
            label={tx ? "Date" : "Target date"}
            value={item.date || today()}
          />
        )}
        {path === "rules" && (
          <Field
            name="frequency"
            label="Frequency"
            options={["monthly", "daily", "weekly", "yearly"]}
          />
        )}
        <button disabled={busy} className="primary">
          Save
        </button>
      </form>
    </Modal>
  );
}
export function Plans({
  path,
  compact = false,
}: {
  path: string;
  compact?: boolean;
}) {
  const q = useData("/" + path),
    c = useData("/categories"),
    [editor, open] = useState<any>();
  if (!q.data || !c.data) return <State q={!q.data ? q : c} />;
  const cat = path === "categories",
    goal = path === "goals",
    budget = path === "budgets";
  const rows = q.data.filter(
    (x: any) => !compact || !budget || x.month === today().slice(0, 7),
  );
  return (
    <article>
      <div className="between">
        <h2>
          {cat
            ? "Category library"
            : goal
              ? "Savings goals"
              : budget
                ? "Spending limits"
                : "Scheduled entries"}
        </h2>
        <button onClick={() => open({ path })}>+ Add</button>
      </div>
      {!rows.length && <p>No entries here yet.</p>}
      {rows.map((x: any) => {
        const category = cat
          ? x
          : c.data.find((a: any) => a._id === x.category);
        return (
          <section className="item" key={x._id}>
            <div className="between">
              <b
                style={{
                  borderLeft: "4px solid " + (category?.color || "#10b981"),
                  paddingLeft: 10,
                }}
              >
                {goal
                  ? x.name
                  : category
                    ? category.icon + " " + category.name
                    : "All expenses"}{" "}
                {x.month}
              </b>
              {cat ? (x.archived ? "Archived" : x.type) : money(x.amount)}
            </div>
            {(budget || goal) && (
              <>
                <progress max="100" value={x.percent} />
                <small>
                  {x.percent}% ·{" "}
                  {goal
                    ? money(x.saved) +
                      " saved · " +
                      (x.done
                        ? "Complete"
                        : money(x.monthly) + "/month by " + x.date)
                    : money(x.remaining) + " remaining"}
                </small>
                {!!x.alert && (
                  <b className="expense">
                    {x.alert}% spending threshold reached
                  </b>
                )}
              </>
            )}
            {path === "rules" && (
              <p>
                {x.type} · {x.frequency} · Next {x.next} ·{" "}
                {x.merchant || x.description}
              </p>
            )}
            {!compact && (
              <div className="row">
                {(cat || budget) && (
                  <button onClick={() => open({ path, item: x })}>Edit</button>
                )}
                {cat ? (
                  <button
                    onClick={() =>
                      save("/categories/" + x._id, "PUT", {
                        name: x.name,
                        type: x.type,
                        icon: x.icon,
                        color: x.color,
                        archived: !x.archived,
                        version: x.version,
                      })
                    }
                  >
                    {x.archived ? "Restore" : "Archive"}
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      confirm("Remove this entry?") &&
                      save("/" + path + "/" + x._id, "DELETE")
                    }
                  >
                    Delete
                  </button>
                )}
                {goal && !x.done && (
                  <>
                    <button onClick={() => open({ path: "deposit", item: x })}>
                      Contribute
                    </button>
                    <button
                      onClick={() =>
                        confirm(
                          "Record the remaining " +
                            money(x.amount - x.saved) +
                            " as saved?",
                        ) &&
                        save("/goals/" + x._id, "POST", {
                          version: x.version,
                          amount: x.amount - x.saved,
                        })
                      }
                    >
                      Complete
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        );
      })}
      {editor && <Editor {...editor} close={() => open(null)} />}
    </article>
  );
}
