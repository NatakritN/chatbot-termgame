import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { registerAction } from "../actions";
import { AuthForm } from "../auth-form";

type Props = { searchParams: Promise<{ callbackUrl?: string }> };

export default async function RegisterPage({ searchParams }: Props) {
  const { callbackUrl = "/" } = await searchParams;
  if ((await auth())?.user) redirect("/");

  return (
    <Card>
      <CardHeader>
        <CardTitle>สมัครสมาชิก</CardTitle>
        <CardDescription>สร้างบัญชีเพื่อเริ่มเติมเกม</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <AuthForm
          action={registerAction}
          callbackUrl={callbackUrl}
          submitLabel="สมัครสมาชิก"
          fields={[
            { name: "name", label: "ชื่อที่แสดง", autoComplete: "nickname" },
            { name: "email", label: "อีเมล", type: "email", autoComplete: "email" },
            { name: "password", label: "รหัสผ่าน (อย่างน้อย 8 ตัว)", type: "password", autoComplete: "new-password" },
          ]}
        />
        <p className="text-center text-sm text-muted-foreground">
          มีบัญชีอยู่แล้ว?{" "}
          <Link href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="text-primary underline-offset-4 hover:underline">
            เข้าสู่ระบบ
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
