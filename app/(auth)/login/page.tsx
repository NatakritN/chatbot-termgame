import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { loginAction } from "../actions";
import { AuthForm } from "../auth-form";

type Props = { searchParams: Promise<{ callbackUrl?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { callbackUrl = "/" } = await searchParams;
  if ((await auth())?.user) redirect(callbackUrl.startsWith("/") ? callbackUrl : "/");

  return (
    <Card>
      <CardHeader>
        <CardTitle>เข้าสู่ระบบ</CardTitle>
        <CardDescription>เข้าสู่ระบบเพื่อสั่งซื้อและดูประวัติการเติม</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <AuthForm
          action={loginAction}
          callbackUrl={callbackUrl}
          submitLabel="เข้าสู่ระบบ"
          fields={[
            { name: "email", label: "อีเมล", type: "email", autoComplete: "email" },
            { name: "password", label: "รหัสผ่าน", type: "password", autoComplete: "current-password" },
          ]}
        />
        <p className="text-center text-sm text-muted-foreground">
          ยังไม่มีบัญชี?{" "}
          <Link href={`/register?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="text-primary underline-offset-4 hover:underline">
            สมัครสมาชิก
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
