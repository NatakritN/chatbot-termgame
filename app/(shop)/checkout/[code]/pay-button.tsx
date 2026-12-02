"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { payOrderAction } from "../../actions";

export function PayButton({ code }: { code: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <div className="space-y-2">
      <Button
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await payOrderAction(code);
            setError(res.error);
          })
        }
      >
        {pending ? "กำลังชำระเงิน..." : "ชำระเงิน (จำลอง)"}
      </Button>
      {error && <p className="text-center text-sm text-destructive">{error}</p>}
    </div>
  );
}
