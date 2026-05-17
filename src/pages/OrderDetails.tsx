import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { supabase } from "@/integrations/supabase/client";
import { resolveImage } from "@/lib/productImages";
import { formatPrice } from "@/lib/format";
import { Check, Circle } from "lucide-react";

const STEPS = ["placed", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"] as const;
const LABELS: Record<string, string> = {
  placed: "Placed", confirmed: "Confirmed", packed: "Packed",
  shipped: "Shipped", out_for_delivery: "Out for delivery", delivered: "Delivered",
};

const OrderDetails = () => {
  const { id } = useParams();
  const [order, setOrder] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (!id) return;
    const load = () => {
      supabase.from("orders").select("*").eq("id", id).maybeSingle().then(({ data }) => setOrder(data));
      supabase.from("order_items").select("*").eq("order_id", id).then(({ data }) => setItems(data ?? []));
    };
    load();
    const channel = supabase
      .channel(`order-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` }, (payload) => {
        setOrder(payload.new);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id]);

  if (!order) return <Layout><p className="container-lux py-32 text-center text-muted-foreground">Loading...</p></Layout>;

  const cancelled = order.tracking_status === "cancelled";
  const currentIdx = STEPS.indexOf(order.tracking_status);

  return (
    <Layout>
      <section className="container-lux py-16">
        <Link to="/account" className="text-xs uppercase tracking-[0.3em] text-muted-foreground hover:text-wine">← Back to account</Link>
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mt-6 mb-2">Order #{order.id.slice(0, 8)}</p>
        <h1 className="font-serif text-5xl text-gold-gradient mb-2">Order details</h1>
        <p className="text-muted-foreground mb-10">Placed on {new Date(order.created_at).toLocaleString()}</p>

        {/* Tracking timeline */}
        <div className="p-8 border-hairline bg-card mb-8">
          <h2 className="font-serif text-2xl text-wine mb-6">Tracking</h2>
          {cancelled ? (
            <p className="text-destructive font-medium">This order was cancelled.</p>
          ) : (
            <ol className="grid grid-cols-2 md:grid-cols-6 gap-4">
              {STEPS.map((s, i) => {
                const done = i <= currentIdx;
                return (
                  <li key={s} className="flex flex-col items-center text-center gap-2">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center border-2 ${done ? "bg-gradient-gold border-gold text-wine-deep" : "border-border text-muted-foreground"}`}>
                      {done ? <Check className="h-5 w-5" /> : <Circle className="h-3 w-3" />}
                    </div>
                    <span className={`text-[11px] uppercase tracking-[0.15em] ${done ? "text-wine font-medium" : "text-muted-foreground"}`}>{LABELS[s]}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="font-serif text-2xl text-wine mb-2">Items</h2>
            {items.map((it) => (
              <div key={it.id} className="flex gap-4 p-4 border-hairline bg-card">
                <img src={resolveImage(it.image_url ?? "")} alt={it.name ?? "Item"} className="w-20 h-20 object-cover bg-onyx-soft" />
                <div className="flex-1">
                  <p className="font-serif text-lg">{it.name ?? "Item"}</p>
                  <p className="text-xs text-muted-foreground">Qty {it.quantity}</p>
                </div>
                <span className="font-medium">{formatPrice(Number(it.price) * it.quantity)}</span>
              </div>
            ))}
          </div>

          <aside className="space-y-6">
            <div className="p-6 border-hairline bg-card">
              <h3 className="font-serif text-xl text-wine mb-3">Shipping</h3>
              <p className="text-sm font-medium">{order.shipping_name}</p>
              <p className="text-sm text-muted-foreground">{order.shipping_phone}</p>
              <p className="text-sm text-muted-foreground whitespace-pre-line mt-2">{order.shipping_address}</p>
            </div>
            <div className="p-6 border-hairline bg-card">
              <h3 className="font-serif text-xl text-wine mb-3">Payment</h3>
              <p className="text-sm capitalize">{order.payment_method === "cod" ? "Cash on Delivery" : "UPI / Bank transfer"}</p>
              <div className="flex justify-between text-lg font-medium mt-4 pt-4 border-t border-border">
                <span>Total</span><span>{formatPrice(Number(order.total))}</span>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </Layout>
  );
};

export default OrderDetails;
