import type { OrderStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS: Record<OrderStatus, { label: string; className: string }> = {
  PENDING: { label: "รอชำระเงิน", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  PAID: { label: "ชำระแล้ว", className: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  COMPLETED: { label: "เติมสำเร็จ", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  FAILED: { label: "ล้มเหลว", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  CANCELLED: { label: "ยกเลิก", className: "bg-muted text-muted-foreground" },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const s = STATUS[status];
  return <Badge className={cn("border-transparent", s.className)}>{s.label}</Badge>;
}
