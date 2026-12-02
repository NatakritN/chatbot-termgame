import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAdminActor } from "@/lib/api/actor";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "ออเดอร์" },
  { href: "/admin/games", label: "เกม & แพ็กเกจ" },
  { href: "/admin/api-keys", label: "API Keys" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { reason } = await getAdminActor();
  if (reason === "UNAUTHENTICATED") redirect("/login?callbackUrl=/admin");
  if (reason === "FORBIDDEN") notFound(); // ไม่เปิดเผยว่ามีหน้า admin

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 overflow-x-auto px-4">
          <Link href="/admin" className="mr-2 font-bold whitespace-nowrap">
            TermGame <span className="text-muted-foreground">Admin</span>
          </Link>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={buttonVariants({ variant: "ghost", size: "sm" })}>
              {n.label}
            </Link>
          ))}
          <div className="flex-1" />
          <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
            ← หน้าร้าน
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
