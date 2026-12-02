import { cn } from "@/lib/utils";

// ยังไม่มีรูปเกม — สร้างปกแบบ gradient จาก slug ให้แต่ละเกมสีไม่ซ้ำกัน
const GRADIENTS = [
  "from-violet-500 to-fuchsia-500",
  "from-orange-500 to-rose-500",
  "from-cyan-500 to-blue-600",
  "from-emerald-500 to-teal-600",
  "from-amber-400 to-orange-600",
];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function GameCover({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div
      className={cn(
        "flex aspect-[16/9] items-center justify-center bg-gradient-to-br text-4xl font-bold tracking-wider text-white/90",
        GRADIENTS[hash(slug) % GRADIENTS.length],
        className,
      )}
      aria-hidden
    >
      {initials}
    </div>
  );
}
