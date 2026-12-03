import { notFound } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import AppSidebar from "@/components/AppSidebar";
import { getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";

/** Shared shell for every house page (/h/[code]/*): sticky header plus the
 * house sidebar (desktop column / phone drawer). Loads the house name and
 * the viewer's role once here so every child page gets the same sidebar.
 * The lg:pl-60 wrapper reserves the sidebar's column for the page content. */
export default async function HouseLayout({
  children,
  params,
}: LayoutProps<"/h/[code]">) {
  const { code } = await params;
  const household = await getHousehold(code);
  if (!household) notFound();

  const user = await getSignedInUser();
  const role = user ? await getMembership(household.id, user.id) : null;

  return (
    <>
      <AppHeader showSidebarToggle />
      <AppSidebar house={{ code, name: household.name, isOwner: role === "owner" }} />
      <div className="lg:pl-60">{children}</div>
    </>
  );
}
