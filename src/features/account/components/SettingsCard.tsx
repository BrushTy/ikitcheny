import { Icon, type IconName } from "@/components/ui/icons";

/** Warm-white card with the fine border and SVG-icon heading shared by all
 * settings cards. */
export default function SettingsCard({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-[18px] border border-line-warm bg-white p-5 shadow-sm dark:border-zinc-200 dark:bg-zinc-100">
      <div>
        <p className="flex items-center gap-2 font-heading text-lg font-bold text-cocoa">
          <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-[10px] bg-peach-soft text-terracotta">
            <Icon name={icon} size={17} />
          </span>
          {title}
        </p>
        {subtitle && <p className="mt-1 text-xs text-zinc-500">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}
