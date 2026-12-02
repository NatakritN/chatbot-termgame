import { ChatWidget } from "@/components/bot/chat-widget";
import { SiteHeader } from "@/components/shop/site-header";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/30">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-8 pb-24">{children}</main>
      <ChatWidget />
    </div>
  );
}
