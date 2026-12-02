"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Action = (prev: ActionState, data: FormData) => Promise<ActionState>;

/** ฟอร์มกลางของหน้า admin: แสดงข้อความสำเร็จ/ผิดพลาด และ secret (API key) ครั้งเดียว */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      <FormMessage state={state} />
    </form>
  );
}

function FormMessage({ state }: { state: ActionState }) {
  const [copied, setCopied] = useState(false);
  if (state.error) return <p className="basis-full text-sm text-destructive">{state.error}</p>;
  if (!state.message) return null;
  return (
    <div className="basis-full space-y-2">
      <p className="text-sm text-emerald-600">{state.message}</p>
      {state.secret && (
        <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-950/40">
          <p className="font-medium">คัดลอก key นี้เก็บไว้ — จะไม่แสดงอีก</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded bg-background px-2 py-1">{state.secret}</code>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => navigator.clipboard.writeText(state.secret!).then(() => setCopied(true))}
            >
              {copied ? "คัดลอกแล้ว" : "คัดลอก"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SubmitButton({
  children,
  variant,
  size,
  className,
  name,
  value,
  confirmLabel,
}: {
  children: React.ReactNode;
  variant?: "default" | "outline" | "destructive" | "secondary" | "ghost";
  size?: "default" | "sm" | "lg";
  className?: string;
  name?: string;
  value?: string;
  /** ถ้าระบุ: คลิกแรกเปลี่ยนเป็นข้อความยืนยัน ต้องคลิกซ้ำจึงส่งฟอร์ม (สำหรับ action ที่ย้อนกลับไม่ได้) */
  confirmLabel?: string;
}) {
  const { pending } = useFormStatus();
  const [armed, setArmed] = useState(false);
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      disabled={pending}
      name={name}
      value={value}
      className={cn(className)}
      onClick={(e) => {
        if (confirmLabel && !armed) {
          e.preventDefault();
          setArmed(true);
        }
      }}
      onBlur={() => setArmed(false)}
    >
      {pending ? "กำลังบันทึก..." : armed ? confirmLabel : children}
    </Button>
  );
}
