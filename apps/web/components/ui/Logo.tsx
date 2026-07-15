import Image from "next/image";

type Props = {
  /** Square edge length in px. Header default 36 (matches the old briefcase tile). */
  size?: number;
  /** Optional className passthrough for layout (margin etc.). */
  className?: string;
  /** Override alt text; default is the brand name. */
  alt?: string;
  /** Set true for above-the-fold logos (header, auth panel) to skip lazy-load. */
  priority?: boolean;
};

/**
 * Brand mark — renders /public/logo.png at a fixed square size. Use everywhere
 * the WorkistoIndia logo appears (header, footer, sidebar, auth panel) so size,
 * aspect, and alt text stay consistent.
 */
export function Logo({ size = 36, className, alt = "WorkistoIndia", priority }: Props) {
  return (
    <Image
      src="/logo.png"
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      className={className}
    />
  );
}
