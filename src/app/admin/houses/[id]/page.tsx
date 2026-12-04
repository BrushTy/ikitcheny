import { Suspense } from "react";
import Link from "next/link";
import { getAdminHouse } from "@/features/admin/detail";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";
import { ErrorState } from "@/features/admin/components/ErrorState";
import { requireAdmin } from "@/database/auth-server";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MEAL_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

export default function AdminHouseDetailPage({ params }: PageProps<"/admin/houses/[id]">) {
  return (
    <Suspense fallback={<AdminTableSkeleton />}>
      {params.then(({ id }) => <HouseDetail id={id} />)}
    </Suspense>
  );
}

async function HouseDetail({ id }: { id: string }) {
  await requireAdmin();
  let data;
  try {
    data = await getAdminHouse(id);
  } catch (error) {
    return <ErrorState message={error instanceof Error ? error.message : "Something went wrong."} />;
  }
  // notFound() can't be used here: this component streams inside Suspense,
  // so a runtime notFound() would render a blank area. Show an explicit
  // not-found card inside the admin layout instead.
  if (!data) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-white p-8 text-center shadow-sm dark:bg-zinc-100">
        <p className="text-4xl">🏠</p>
        <h2 className="text-xl font-bold">House not found</h2>
        <p className="text-sm text-zinc-600">No house with that id exists.</p>
        <Link
          href="/admin/houses"
          className="text-sm font-semibold text-zinc-500 underline hover:text-zinc-700"
        >
          ← All houses
        </Link>
      </div>
    );
  }

  const { house, members, items, shopping, favourites, routine } = data;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">{house.name}</h2>
          <p className="text-sm text-zinc-600">
            {members.length} {members.length === 1 ? "member" : "members"} · {items.length} active items · created{" "}
            {formatDate(house.createdAt)}
          </p>
        </div>
        <a
          href={`/h/${house.inviteCode}`}
          className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-green-800 active:scale-95"
        >
          Open house →
        </a>
      </header>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Members</h3>
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-zinc-100">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-200">
                <th className="px-4 py-2.5 font-semibold">Name</th>
                <th className="px-4 py-2.5 font-semibold">Email</th>
                <th className="px-4 py-2.5 font-semibold">Role</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.userId} className="border-b border-zinc-100 last:border-0 dark:border-zinc-200">
                  <td className="px-4 py-2.5 font-medium">{member.name}</td>
                  <td className="max-w-56 truncate px-4 py-2.5 text-zinc-600">{member.email || "—"}</td>
                  <td className="px-4 py-2.5">
                    {member.isMainOwner ? (
                      <span className="rounded-full bg-green-700 px-2 py-0.5 text-xs font-semibold text-white">Main owner</span>
                    ) : member.role === "owner" ? (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-zinc-100">Owner</span>
                    ) : (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-200">Member</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Active items ({items.length})</h3>
        <ItemList
          empty="No items in this kitchen yet."
          rows={items.map((item) => ({
            key: `${item.name}-${item.location}`,
            primary: `${item.name} · ${item.quantity}${item.unit ? ` ${item.unit}` : ""}`,
            secondary: [item.location, item.expiresOn ? `expires ${formatDate(item.expiresOn)}` : "no date", item.addedBy].filter(Boolean).join(" · "),
          }))}
        />
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Shopping list ({shopping.length})</h3>
        <ItemList
          empty="The shopping list is empty."
          rows={shopping.map((entry) => ({
            key: entry.name,
            primary: `${entry.bought ? "✅" : "🛒"} ${entry.name}`,
            secondary: [entry.bought ? "in the trolley" : "to buy", entry.addedBy].filter(Boolean).join(" · "),
          }))}
        />
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Favourite meals ({favourites.length})</h3>
        <ItemList
          empty="No favourites saved yet."
          rows={favourites.map((meal) => ({
            key: meal.name,
            primary: `⭐ ${meal.name}`,
            secondary: [`${meal.steps.length} steps`, meal.addedBy].filter(Boolean).join(" · "),
          }))}
        />
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Weekly routine ({routine.length})</h3>
        <ItemList
          empty="Nothing planned in the weekly routine."
          rows={routine.map((entry) => ({
            key: `${entry.day}-${entry.meal}`,
            primary: `${DAY_NAMES[entry.day] ?? "?"} · ${MEAL_LABELS[entry.meal] ?? entry.meal}: ${entry.mealName || "(deleted meal)"}`,
            secondary: entry.addedBy,
          }))}
        />
      </section>

      <Link href="/admin/houses" className="text-sm font-semibold text-zinc-500 underline hover:text-zinc-700">
        ← All houses
      </Link>
    </div>
  );
}

/** Simple read-only key/value list shared by the data sections. */
function ItemList({ rows, empty }: { rows: { key: string; primary: string; secondary?: string }[]; empty: string }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-5 text-center text-sm text-zinc-500 shadow-sm dark:bg-zinc-100">{empty}</p>
    );
  }
  return (
    <ul className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
      {rows.map((row) => (
        <li key={row.key} className="text-sm">
          <span className="block font-medium">{row.primary}</span>
          {row.secondary && <span className="block text-xs text-zinc-500">{row.secondary}</span>}
        </li>
      ))}
    </ul>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
