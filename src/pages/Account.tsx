import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { resolveImage } from "@/lib/productImages";
import { formatPrice } from "@/lib/format";
import { toast } from "sonner";
import { Package, Heart, ShoppingBag, User as UserIcon } from "lucide-react";

type Order = {
  id: string;
  total: number;
  status: string;
  tracking_status: string;
  created_at: string;
  payment_method: string | null;
};

const statusLabel = (s: string) => s.replace(/_/g, " ");

const Account = () => {
  const { user } = useAuth();
  const { items: cart } = useCart();
  const [profile, setProfile] = useState({ display_name: "", phone: "", address: "" });
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("display_name, phone, address").eq("id", user.id).maybeSingle()
      .then(({ data }) => data && setProfile({
        display_name: data.display_name ?? "",
        phone: (data as any).phone ?? "",
        address: (data as any).address ?? "",
      }));
    supabase.from("orders").select("id, total, status, tracking_status, created_at, payment_method")
      .eq("user_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setOrders((data ?? []) as Order[]));
    supabase.from("wishlists").select("product:products(id, name, slug, image_url, price, discount_percent)")
      .eq("user_id", user.id)
      .then(({ data }) => setWishlist((data ?? []).map((r: any) => r.product).filter(Boolean)));
  }, [user]);

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update(profile as any).eq("id", user.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Profile updated");
  };

  return (
    <Layout>
      <section className="container-lux py-16">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-2">Members</p>
        <h1 className="font-serif text-5xl text-gold-gradient mb-2">My Account</h1>
        <p className="text-muted-foreground mb-10">{user?.email}</p>

        <Tabs defaultValue="orders" className="w-full">
          <TabsList className="bg-card border-hairline">
            <TabsTrigger value="orders"><Package className="h-4 w-4 mr-2" />Orders</TabsTrigger>
            <TabsTrigger value="profile"><UserIcon className="h-4 w-4 mr-2" />Profile</TabsTrigger>
            <TabsTrigger value="wishlist"><Heart className="h-4 w-4 mr-2" />Wishlist</TabsTrigger>
            <TabsTrigger value="cart"><ShoppingBag className="h-4 w-4 mr-2" />Cart</TabsTrigger>
          </TabsList>

          <TabsContent value="orders" className="mt-8">
            {orders.length === 0 ? (
              <p className="text-muted-foreground py-12 text-center">No orders yet. <Link to="/shop" className="text-wine underline">Start shopping</Link></p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => (
                  <Link key={o.id} to={`/orders/${o.id}`} className="block p-5 border-hairline bg-card hover:border-gold/60 transition-colors">
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <div>
                        <p className="text-xs text-muted-foreground">Order #{o.id.slice(0, 8)}</p>
                        <p className="font-serif text-xl text-wine">{formatPrice(Number(o.total))}</p>
                        <p className="text-xs text-muted-foreground mt-1">{new Date(o.created_at).toLocaleDateString()}</p>
                      </div>
                      <Badge variant="outline" className="capitalize border-gold/60 text-wine">{statusLabel(o.tracking_status)}</Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="profile" className="mt-8">
            <div className="max-w-lg space-y-5 p-8 border-hairline bg-card">
              <div><Label>Display name</Label><Input className="mt-2" value={profile.display_name} onChange={(e) => setProfile({ ...profile, display_name: e.target.value })} /></div>
              <div><Label>Phone</Label><Input className="mt-2" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></div>
              <div><Label>Address</Label><Textarea rows={3} className="mt-2" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} /></div>
              <Button onClick={saveProfile} disabled={saving} className="btn-premium uppercase tracking-[0.2em] text-xs">{saving ? "Saving..." : "Save changes"}</Button>
            </div>
          </TabsContent>

          <TabsContent value="wishlist" className="mt-8">
            {wishlist.length === 0 ? <p className="text-muted-foreground py-12 text-center">Your wishlist is empty.</p> : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {wishlist.map((p) => (
                  <Link key={p.id} to={`/product/${p.slug}`} className="luxe-card p-3">
                    <img src={resolveImage(p.image_url)} alt={p.name} className="aspect-square w-full object-cover" />
                    <p className="mt-2 font-serif text-lg">{p.name}</p>
                    <p className="text-sm text-muted-foreground">{formatPrice(Number(p.price))}</p>
                  </Link>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="cart" className="mt-8">
            {cart.length === 0 ? <p className="text-muted-foreground py-12 text-center">Cart is empty.</p> : (
              <div className="space-y-3">
                {cart.map((i) => (
                  <div key={i.id} className="flex items-center gap-4 p-4 border-hairline bg-card">
                    <img src={resolveImage(i.image_url)} alt={i.name} className="w-16 h-16 object-cover" />
                    <div className="flex-1"><p className="font-medium">{i.name}</p><p className="text-xs text-muted-foreground">Qty {i.quantity}</p></div>
                    <span>{formatPrice(i.price * i.quantity)}</span>
                  </div>
                ))}
                <Link to="/cart"><Button className="btn-premium mt-4 uppercase tracking-[0.2em] text-xs">Go to cart</Button></Link>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </section>
    </Layout>
  );
};

export default Account;
