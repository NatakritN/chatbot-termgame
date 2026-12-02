import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-4 py-16">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">TermGame</h1>
        <p className="text-muted-foreground">
          เว็บเติมเกมตัวอย่าง — โครงโปรเจกต์พร้อมแล้ว
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>ขั้นตอนถัดไป</CardTitle>
          <CardDescription>
            Prisma schema + seed เกมตัวอย่าง แล้วจึงทำ API v1 และหน้า /docs
          </CardDescription>
        </CardHeader>
      </Card>
      <div>
        <Button>เริ่มเติมเกม</Button>
      </div>
    </main>
  );
}
