"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shop/status-badge";
import type { BotAction, BotMessage, BotResponse } from "@/lib/bot/types";
import { cn } from "@/lib/utils";

type Entry = { id: number; from: "user" | "bot"; message: BotMessage };

const SESSION_KEY = "termgame.bot.session";

function getSessionId() {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID(); // private mode — คุยได้ แต่ไม่จำข้ามการรีเฟรช
  }
}

export function ChatWidget() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [quickReplies, setQuickReplies] = useState<BotAction[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const sessionId = useRef<string>("");
  const nextId = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  const push = (from: Entry["from"], messages: BotMessage[]) =>
    setEntries((prev) => [...prev, ...messages.map((message) => ({ id: nextId.current++, from, message }))]);

  async function send(text: string, display?: string | null) {
    if (pending || !text.trim()) return;
    if (display !== null) push("user", [{ type: "text", text: display ?? text }]);
    setQuickReplies([]);
    setPending(true);
    try {
      sessionId.current ||= getSessionId();
      const res = await fetch("/api/v1/bot/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId: sessionId.current, text }),
      });
      const json = (await res.json()) as { ok: true; data: BotResponse } | { ok: false; error: { message: string } };
      if (!json.ok) throw new Error(json.error.message);
      push("bot", json.data.messages);
      setQuickReplies(json.data.quickReplies);
      router.refresh(); // อัปเดตหน้าประวัติ/checkout ถ้าสั่งหรือจ่ายผ่านแชต
    } catch (e) {
      push("bot", [{ type: "text", text: `เกิดข้อผิดพลาด: ${e instanceof Error ? e.message : "ลองใหม่อีกครั้ง"}` }]);
    } finally {
      setPending(false);
    }
  }

  function act(a: BotAction) {
    if ("url" in a) window.location.href = a.url;
    else void send(a.value, a.label);
  }

  // เปิดครั้งแรก → ทำต่อจากรายการที่ค้าง หรือแสดงเมนู (ไม่แสดงข้อความฝั่งผู้ใช้)
  useEffect(() => {
    if (open && entries.length === 0) void send("__start", null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries, pending]);

  return (
    <>
      {open && (
        <div className="fixed right-4 bottom-20 z-50 flex h-[min(600px,calc(100dvh-7rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl">
          <div className="flex items-center justify-between border-b bg-primary px-4 py-3 text-primary-foreground">
            <div>
              <div className="font-semibold">ผู้ช่วยเติมเกม</div>
              <div className="text-xs opacity-80">ตอบทันที · ระบบอัตโนมัติ</div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="ปิดแชต" className="rounded p-1 hover:bg-white/10">
              <X className="size-5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-muted/30 p-3">
            {entries.map((e) => (
              <Bubble key={e.id} entry={e} onAction={act} disabled={pending} />
            ))}
            {pending && <div className="w-fit rounded-2xl bg-background px-3 py-2 text-sm text-muted-foreground shadow-sm">กำลังพิมพ์...</div>}
            <div ref={bottom} />
          </div>

          {quickReplies.length > 0 && (
            <div className="flex gap-2 overflow-x-auto border-t px-3 py-2">
              {quickReplies.map((q, i) => (
                <button
                  key={i}
                  onClick={() => act(q)}
                  disabled={pending}
                  className="shrink-0 rounded-full border border-primary/40 px-3 py-1 text-xs whitespace-nowrap text-primary hover:bg-primary/10 disabled:opacity-50"
                >
                  {q.label}
                </button>
              ))}
            </div>
          )}

          <form
            className="flex gap-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
              setInput("");
            }}
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="พิมพ์ข้อความ..."
              maxLength={500}
              aria-label="ข้อความถึงบอท"
            />
            <Button type="submit" size="icon" disabled={pending || !input.trim()} aria-label="ส่ง">
              <Send />
            </Button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "ปิดแชต" : "เปิดแชตผู้ช่วย"}
        className="fixed right-4 bottom-4 z-50 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105"
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </button>
    </>
  );
}

function Bubble({ entry, onAction, disabled }: { entry: Entry; onAction: (a: BotAction) => void; disabled: boolean }) {
  const { from, message: m } = entry;
  const isUser = from === "user";

  if (m.type === "text") {
    return (
      <div
        className={cn(
          "w-fit max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-line shadow-sm",
          isUser ? "ml-auto bg-primary text-primary-foreground" : "bg-background",
        )}
      >
        {m.text}
      </div>
    );
  }

  if (m.type === "games") {
    return (
      <div className="grid gap-2">
        {m.items.map((g) => (
          <button
            key={g.slug}
            disabled={disabled}
            onClick={() => onAction({ ...g.action, label: g.name })}
            className="rounded-xl border bg-background p-3 text-left text-sm shadow-sm hover:border-primary disabled:opacity-60"
          >
            <div className="font-semibold">{g.name}</div>
            {g.description && <div className="text-xs text-muted-foreground">{g.description}</div>}
            {g.startingPriceText && <div className="mt-1 text-xs text-primary">{g.startingPriceText}</div>}
          </button>
        ))}
      </div>
    );
  }

  if (m.type === "packages") {
    return (
      <div className="grid gap-2">
        {m.items.map((p) => (
          <button
            key={p.id}
            disabled={disabled}
            onClick={() => onAction({ ...p.action, label: `${p.name} (${p.priceText})` })}
            className="flex items-center justify-between gap-2 rounded-xl border bg-background p-3 text-left text-sm shadow-sm hover:border-primary disabled:opacity-60"
          >
            <span>
              <span className="font-medium">{p.name}</span>
              {p.isPopular && <span className="ml-1 rounded bg-primary/10 px-1 text-xs text-primary">ยอดนิยม</span>}
              {p.bonusText && <span className="block text-xs text-emerald-600">{p.bonusText}</span>}
            </span>
            <span className="font-semibold whitespace-nowrap">{p.priceText}</span>
          </button>
        ))}
      </div>
    );
  }

  if (m.type === "order") {
    const o = m.order;
    return (
      <div className="space-y-2 rounded-xl border bg-background p-3 text-sm shadow-sm">
        <div className="font-semibold">{m.title}</div>
        <div className="flex items-center justify-between">
          <span className="font-mono">{o.code}</span>
          <StatusBadge status={o.status} />
        </div>
        <div className="text-muted-foreground">
          {o.game.name} · {o.package.name}
          <br />
          UID {o.playerUid}
        </div>
        <div className="font-semibold">{o.priceText}</div>
        {m.actions.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {m.actions.map((a, i) => (
              <Button key={i} size="sm" variant={i === 0 ? "default" : "outline"} disabled={disabled} onClick={() => onAction(a)}>
                {a.label}
              </Button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // orders
  return (
    <div className="space-y-1 rounded-xl border bg-background p-2 text-sm shadow-sm">
      {m.orders.map((o) => (
        <button
          key={o.code}
          disabled={disabled}
          onClick={() => onAction({ label: o.code, value: `order:${o.code}` })}
          className="flex w-full items-center justify-between gap-2 rounded-lg p-2 text-left hover:bg-muted"
        >
          <span>
            <span className="font-mono text-xs">{o.code}</span>
            <span className="block text-xs text-muted-foreground">
              {o.game.name} · {o.package.name}
            </span>
          </span>
          <StatusBadge status={o.status} />
        </button>
      ))}
    </div>
  );
}
