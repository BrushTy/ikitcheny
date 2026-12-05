import { PublicAppFooter } from "@/components/layout/PublicAppFooter";

/** Account/Settings layout: the page is a client component, so its footer is
 * rendered here as a server component with the real session's Account
 * column (no sign-in flash). */
export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <>
      {children}
      <PublicAppFooter />
    </>
  );
}
