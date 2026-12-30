import { useState } from "react";
import { api, cache, money, paise, save, State, useData } from "./api";
import { Field, Editor } from "./Forms";
import { toast } from "sonner";
export function Transactions({ reports = false }) {
  const [filter, set] = useState(""),
    [page, flip] = useState(1),
    [editor, open] = useState<any>(),
    [ids, select] = useState<string[]>([]);
  const path = "/transactions?page=" + page + "&" + filter;
  const c = useData("/categories"),
    q = useData(path);
  if (!c.data) return <State q={c} />;
  async function download(format: string) {
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        await api("/export/" + format + "?" + filter),
      );
      a.download = "SpendWise." + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e: any) {
      toast.error(e.message);
    }
  }
  async function remove(values: string[]) {
    if (!confirm("Delete " + values.length + " selected transaction(s)?"))
      return;
    await cache.cancelQueries({ queryKey: [path] });
    const before = q.data;
    cache.setQueryData([path], {
      ...before,
      items: before.items.filter((x: any) => !values.includes(x._id)),
    });
    try {
      await api("/transactions", "DELETE", { ids: values });
      select([]);
      toast.success("Deleted");
    } catch (e: any) {
      cache.setQueryData([path], before);
      toast.error(e.message);
    } finally {
      await cache.invalidateQueries();
    }
  }
  return (
    <>
      <article>
        <h2>{reports ? "Build a report" : "Search and filter"}</h2>
        <form
          className="filters"
          onSubmit={(e) => {
            e.preventDefault();
            const params = new URLSearchParams();
            try {
              new FormData(e.currentTarget).forEach((v, k) => {
                if (v)
                  params.set(
                    k,
                    ["min", "max"].includes(k)
                      ? String(paise(String(v)))
                      : String(v),
                  );
              });
              set(params.toString());
              flip(1);
              select([]);
            } catch (e: any) {
              toast.error(e.message);
            }
          }}
        >
          <Field
            label="Search"
            name="q"
            required={false}
            placeholder="Merchant, notes, tags"
          />
          <Field
            label="Category"
            name="category"
            required={false}
            options={[{ _id: "", name: "All categories" }, ...c.data]}
          />
          <Field
            label="Type"
            name="type"
            required={false}
            options={[{ _id: "", name: "All types" }, "expense", "income"]}
          />
          {["from", "to", "min", "max"].map((k, i) => (
            <Field
              key={k}
              name={k}
              type={i < 2 ? "date" : "text"}
              label={["From", "To", "Min ₹", "Max ₹"][i]}
              required={false}
            />
          ))}
          <Field
            name="sort"
            label="Order"
            options={["-date", "date", "amount", "-amount"].map((_id, i) => ({
              _id,
              name: ["Newest", "Oldest", "Highest", "Lowest"][i],
            }))}
          />
          <button className="primary">Apply filters</button>
          <button
            type="reset"
            onClick={() => {
              set("");
              flip(1);
              select([]);
            }}
          >
            Clear
          </button>
        </form>
        <div className="row">
          <button onClick={() => download("xlsx")}>Export Excel</button>
          <button onClick={() => download("csv")}>Export CSV</button>
          {!reports && (
            <label>
              Import CSV
              <input
                type="file"
                accept=".csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file && confirm("Import " + file.name + "?"))
                    await save("/import", "POST", { csv: await file.text() });
                }}
              />
            </label>
          )}
        </div>
        <small>
          {reports
            ? "Excel includes summary totals by month and category. Apply filters before exporting."
            : "CSV header · date,type,amount,category,method,merchant,description,tags · Use INR and YYYY-MM-DD."}
        </small>
      </article>
      {!q.data ? (
        <State q={q} />
      ) : (
        <article>
          <div className="between">
            <h2>{q.data.total} transactions</h2>
            {ids.length > 0 && (
              <button onClick={() => remove(ids)}>
                Delete selected ({ids.length})
              </button>
            )}
          </div>
          {!q.data.total && (
            <p>No matches. Add a record or try clearing filters.</p>
          )}
          {q.data.items.map((x: any) => {
            const cat = c.data.find((a: any) => a._id === x.category);
            return (
              <div className="between item" key={x._id}>
                <div className="row">
                  {!reports && (
                    <input
                      type="checkbox"
                      aria-label={"Select " + x._id}
                      checked={ids.includes(x._id)}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...ids, x._id]
                            : ids.filter((v) => v !== x._id),
                        )
                      }
                    />
                  )}
                  <span>
                    {cat?.icon} <b>{x.merchant || cat?.name}</b> {x.description}
                    <small>
                      {x.date} · {cat?.name} · {x.method} {x.tags.join(" ")}
                    </small>
                  </span>
                </div>
                <div className="row">
                  <b className={x.type}>
                    {x.type === "expense" ? "−" : "+"}
                    {money(x.amount)}
                  </b>
                  {!reports && (
                    <>
                      <button onClick={() => open(x)}>Edit</button>
                      <button onClick={() => remove([x._id])}>Delete</button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          <Pager
            {...{ page, flip, total: q.data.total, size: 20 }}
            clear={() => select([])}
          />
        </article>
      )}
      {editor && (
        <Editor path="transactions" item={editor} close={() => open(null)} />
      )}
    </>
  );
}
export function Pager({ page, flip, total, size, clear }: any) {
  return (
    <div className="row">
      <button
        disabled={page === 1}
        onClick={() => {
          flip(page - 1);
          clear?.();
        }}
      >
        Previous
      </button>{" "}
      Page {page}{" "}
      <button
        disabled={page * size >= total}
        onClick={() => {
          flip(page + 1);
          clear?.();
        }}
      >
        Next
      </button>
    </div>
  );
}
