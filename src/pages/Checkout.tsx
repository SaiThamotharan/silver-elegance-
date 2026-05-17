import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatPrice } from "@/lib/format";
import { resolveImage } from "@/lib/productImages";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  address: z.string().trim().min(8).max(500),
  payment: z.enum(["cod", "upi"]),
});

const Checkout = () => {
  const { items, total, clear } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", address: "", payment: "cod" as "cod" | "upi" });

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("display_name, phone, address").eq("id", user.id).maybeSingle()
      .then(({ data }) => {
        if (data) setForm((f) => ({
          ...f,
          name: data.display_name ?? f.name,
          phone: (data as any).phone ?? f.phone,
          address: (data as any).address ?? f.address,
        }));
      });
  }, [user]);

  useEffect(() => { if (items.length === 0) navigate("/shop"); }, [items.length, navigate]);

  const shipping = total >= 1500 ? 0 : 99;
  const grand = total + shipping;

  const place = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = schema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);
    setBusy(true);
    try {
      const { data: order, error } = await supabase.from("orders").insert({
        user_id: user.id,
        total: grand,
        status: "pending",
        tracking_status: "placed",
        shipping_name: form.name,
        shipping_phone: form.phone,
        shipping_address: form.address,
        payment_method: form.payment,
      }).select("id").single();
      if (error) throw error;

      const itemsPayload = items.map((i) => ({
        order_id: order.id,
        product_id: i.id,
        quantity: i.quantity,
        price: i.price,
        name: i.name,
        image_url: i.image_url,
      }));
      const { error: itemsErr } = await supabase.from("order_items").insert(itemsPayload);
      if (itemsErr) throw itemsErr;

      // Save profile shipping info for next time
      await supabase.from("profiles").update({
        display_name: form.name, phone: form.phone, address: form.address,
      } as any).eq("id", user.id);

      await clear();
      toast.success("Order placed!");
      navigate(`/orders/${order.id}`);
    } catch (err: any) {
      toast.error(err.message ?? "Could not place order");
    } finally { setBusy(false); }
  };

  return (
    <Layout>
      <section className="container-lux py-16">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-2">Checkout</p>
        <h1 className="font-serif text-5xl text-gold-gradient mb-12">Complete your order</h1>

        <form onSubmit={place} className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          <div className="lg:col-span-2 space-y-6 p-8 border-hairline bg-card">
            <h2 className="font-serif text-2xl text-wine">Shipping details</h2>
            <div><Label>Full name</Label><Input className="mt-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div><Label>Phone</Label><Input className="mt-2" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
            <div><Label>Delivery address</Label><Textarea rows={3} className="mt-2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required /></div>

            <div>
              <Label className="mb-3 block">Payment method</Label>
              <RadioGroup value={form.payment} onValueChange={(v) => setForm({ ...form, payment: v as "cod" | "upi" })} className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-3 p-4 border-hairline cursor-pointer hover:border-gold/60 transition-colors">
                  <RadioGroupItem value="cod" /> <span>Cash on Delivery</span>
                </label>
                <label className="flex items-center gap-3 p-4 border-hairline cursor-pointer hover:border-gold/60 transition-colors">
                  <RadioGroupItem value="upi" /> <span>UPI / Bank transfer</span>
                </label>
              </RadioGroup>
            </div>
          </div>

          <aside className="border-hairline bg-card p-8 h-fit lg:sticky lg:top-28 space-y-4">
            <h2 className="font-serif text-2xl text-wine">Order summary</h2>
            <div className="space-y-3">
              {items.map((i) => (
                <div key={i.id} className="flex gap-3 text-sm">
                  <img src={resolveImage(i.image_url)} alt={i.name} className="w-14 h-14 object-cover bg-onyx-soft" />
                  <div className="flex-1">
                    <p className="font-medium leading-tight">{i.name}</p>
                    <p className="text-xs text-muted-foreground">Qty {i.quantity}</p>
                  </div>
                  <span>{formatPrice(i.price * i.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-border pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatPrice(total)}</span></div>
              <div className="flex justify-between text-muted-foreground"><span>Shipping</span><span>{shipping ? formatPrice(shipping) : "Free"}</span></div>
              <div className="flex justify-between text-lg font-medium pt-2 border-t border-border"><span>Total</span><span>{formatPrice(grand)}</span></div>
            </div>
            <Button type="submit" disabled={busy} size="lg" className="w-full btn-premium uppercase tracking-[0.2em] text-xs">
              {busy ? "Placing order..." : "Place order"}
            </Button>
          </aside>
        </form>
      </section>
    </Layout>
  );
};

export default Checkout;
