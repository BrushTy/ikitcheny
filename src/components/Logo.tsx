import Link from "next/link";
import Image from "next/image";

/** Round cat-chef badge + wordmark in Fredoka. The lettering inside the
 * badge is too small to read at header size, so the wordmark text carries
 * the name. Links back to the homepage. */
export default function Logo() {
  return (
    <Link
      href="/"
      aria-label="iKitcheny home"
      className="inline-flex items-center gap-2.5"
    >
      <Image
        src="/brand/ikitcheny-logo-192.png"
        alt=""
        width={36}
        height={36}
        priority
        className="drop-shadow-[0_2px_6px_rgba(74,46,31,0.18)]"
      />
      <span className="font-heading text-lg font-semibold tracking-tight text-zinc-800 dark:text-zinc-100">
        iKitcheny
      </span>
    </Link>
  );
}
