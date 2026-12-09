import Image from "next/image";

export function ClientFlowLogo({
  size = 28,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src="/clientflow-logo.svg"
      alt="ClientFlow logo"
      width={size}
      height={size}
      unoptimized
      className={`shrink-0 ${className}`.trim()}
    />
  );
}
