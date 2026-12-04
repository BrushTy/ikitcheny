import AppFooter from "@/components/AppFooter";
import { FooterAccountColumn } from "@/components/FooterAccountColumn";

/** AppFooter with the server-rendered account column. For server public
 * pages (/, 404). Client pages import AppFooter with account={false}. */
export function PublicAppFooter() {
  return (
    <AppFooter accountSlot={<FooterAccountColumn />} />
  );
}
