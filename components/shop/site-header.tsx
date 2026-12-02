import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";
import { buttonVariants } from "@/components/ui/button";
import { auth } from "@/lib/auth";

export async function SiteHeader() {
  const session = await auth();
  const user = session?.user;

  return (
    <header className="border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
        <Link href="/" className="font-bold">
          TermGame
        </Link>
        <nav className="flex flex-1 items-center gap-1 text-sm">
          {user && (
            <Link href="/history" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              ประวัติการเติม
            </Link>
          )}
          <Link href="/docs" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            API Docs
          </Link>
          {user?.role === "ADMIN" && (
            <Link href="/admin" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Admin
            </Link>
          )}
        </nav>
        {user ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden text-muted-foreground sm:inline">{user.name ?? user.email}</span>
            <form action={logoutAction}>
              <button className={buttonVariants({ variant: "outline", size: "sm" })}>ออกจากระบบ</button>
            </form>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              เข้าสู่ระบบ
            </Link>
            <Link href="/register" className={buttonVariants({ size: "sm" })}>
              สมัครสมาชิก
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
