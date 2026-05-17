import { useEffect, useState, useRef } from "react";
import { Layout } from "@/components/layout/Layout";
import { supabase } from "@/integrations/supabase/client";
import { Product } from "@/hooks/useProducts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Pencil, Trash2, Plus, Upload, Mail } from "lucide-react";
import { toast } from "sonner";
import { resolveImage } from "@/lib/productImages";
import { formatPrice } from "@/lib/format";

type Form = Partial<Product>;
const empty: Form = { name: "", slug: "", description: "", price: 0, discount_percent: 0, image_url: "", category: "Rings", stock: 10, is_featured: false };
const STATUSES = ["placed","confirmed","packed","shipped","out_for_delivery","delivered","cancelled"] as const;

const Admin = () => {
  const [tab, setTab] = useState("products");
  const [items, setItems] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Form | null>(null);
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [stats, setStats] = useState({ revenue: 0, ordersCount: 0, lowStock: 0 });

  const refreshProducts = async () => {
    const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    setItems((data ?? []) as Product[]);
    setStats((s) => ({ ...s, lowStock: (data ?? []).filter((p: any) => p.stock <= 3).length }));
  };
  const refreshOrders = async () => {
    const { data } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    setOrders(data ?? []);
    const rev = (data ?? []).reduce((s: number, o: any) => s + Number(o.total ?? 0), 0);
    setStats((s) => ({ ...s, revenue: rev, ordersCount: (data ?? []).length }));
  };
  const refreshCustomers = async () => {
    const { data } = await supabase.from("profiles").select("id, display_name, phone, address, created_at").order("created_at", { ascending: false });
    setCustomers(data ?? []);
  };
  const refreshMessages = async () => {
    const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false });
    setMessages(data ?? []);
  };

  useEffect(() => {
    refreshProducts(); refreshOrders(); refreshCustomers(); refreshMessages();
  }, []);

  const startNew = () => { setEditing({ ...empty }); setOpen(true); };
  const startEdit = (p: Product) => { setEditing(p); setOpen(true); };

  const onUpload = async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("product-images").upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw error;
      const { data: { publicUrl } } = supabase.storage.from("product-images").getPublicUrl(path);
      setEditing((e) => e ? { ...e, image_url: publicUrl } : e);
      toast.success("Image uploaded");
    } catch (err: any) { toast.error(err.message); }
    finally { setUploading(false); }
  };

  const save = async () => {
    if (!editing?.name || !editing.slug || !editing.category) return toast.error("Name, slug, and category are required");
    const payload = {
      name: editing.name, slug: editing.slug, description: editing.description ?? "",
      price: Number(editing.price ?? 0), discount_percent: Number(editing.discount_percent ?? 0),
      image_url: editing.image_url ?? "", category: editing.category,
      stock: Number(editing.stock ?? 0), is_featured: !!editing.is_featured,
    };
    const { error } = editing.id
      ? await supabase.from("products").update(payload).eq("id", editing.id)
      : await supabase.from("products").insert(payload);
    if (error) return toast.error(error.message);
    toast.success(editing.id ? "Updated" : "Created");
    setOpen(false); setEditing(null); refreshProducts();
  };

  const del = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted"); refreshProducts();
  };

  const setOrderStatus = async (orderId: string, status: string) => {
    const { error } = await supabase.from("orders").update({ tracking_status: status }).eq("id", orderId);
    if (error) return toast.error(error.message);
    toast.success("Order status updated");
    refreshOrders();
  };

  return (
    <Layout>
      <section className="container-lux py-16">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-2">Admin</p>
        <h1 className="font-serif text-5xl text-gold-gradient mb-10">Dashboard</h1>

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          <StatCard label="Revenue" value={formatPrice(stats.revenue)} />
          <StatCard label="Orders" value={String(stats.ordersCount)} />
          <StatCard label="Products" value={String(items.length)} />
          <StatCard label="Low stock" value={String(stats.lowStock)} accent={stats.lowStock > 0} />
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="bg-card border-hairline">
            <TabsTrigger value="products">Products</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="customers">Customers</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
          </TabsList>

          <TabsContent value="products" className="mt-6">
            <div className="flex justify-end mb-4">
              <Button onClick={startNew} className="btn-premium uppercase tracking-[0.2em] text-xs"><Plus className="h-4 w-4 mr-2" /> New product</Button>
            </div>
            <div className="border-hairline bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="text-left p-4">Item</th>
                    <th className="text-left p-4 hidden md:table-cell">Category</th>
                    <th className="text-left p-4">Price</th>
                    <th className="text-left p-4 hidden md:table-cell">Stock</th>
                    <th className="text-right p-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr key={p.id} className="border-t border-border">
                      <td className="p-4 flex items-center gap-3">
                        <img src={resolveImage(p.image_url)} alt={p.name} className="w-12 h-12 object-cover bg-onyx-soft" />
                        <div><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.slug}</p></div>
                      </td>
                      <td className="p-4 hidden md:table-cell text-muted-foreground">{p.category}</td>
                      <td className="p-4">{formatPrice(Number(p.price))}</td>
                      <td className="p-4 hidden md:table-cell">{p.stock}</td>
                      <td className="p-4 text-right">
                        <Button variant="ghost" size="icon" onClick={() => startEdit(p)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => del(p.id)}><Trash2 className="h-4 w-4" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="orders" className="mt-6">
            <div className="border-hairline bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="text-left p-4">Order</th>
                    <th className="text-left p-4 hidden md:table-cell">Customer</th>
                    <th className="text-left p-4">Total</th>
                    <th className="text-left p-4">Status</th>
                    <th className="text-left p-4 hidden md:table-cell">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-t border-border">
                      <td className="p-4 font-mono text-xs">#{o.id.slice(0, 8)}</td>
                      <td className="p-4 hidden md:table-cell"><p>{o.shipping_name ?? "—"}</p><p className="text-xs text-muted-foreground">{o.shipping_phone}</p></td>
                      <td className="p-4">{formatPrice(Number(o.total))}</td>
                      <td className="p-4">
                        <Select value={o.tracking_status} onValueChange={(v) => setOrderStatus(o.id, v)}>
                          <SelectTrigger className="w-[180px] h-9"><SelectValue /></SelectTrigger>
                          <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
                        </Select>
                      </td>
                      <td className="p-4 hidden md:table-cell text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                  {orders.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No orders yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="customers" className="mt-6">
            <div className="border-hairline bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                  <tr><th className="text-left p-4">Name</th><th className="text-left p-4 hidden md:table-cell">Phone</th><th className="text-left p-4 hidden md:table-cell">Joined</th></tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id} className="border-t border-border">
                      <td className="p-4">{c.display_name ?? "—"}</td>
                      <td className="p-4 hidden md:table-cell text-muted-foreground">{c.phone ?? "—"}</td>
                      <td className="p-4 hidden md:table-cell text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="messages" className="mt-6">
            <div className="space-y-3">
              {messages.length === 0 && <p className="text-muted-foreground py-12 text-center">No messages yet.</p>}
              {messages.map((m) => (
                <div key={m.id} className="p-5 border-hairline bg-card">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <p className="font-medium flex items-center gap-2"><Mail className="h-4 w-4 text-gold" /> {m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.email} {m.phone && `· ${m.phone}`}</p>
                    </div>
                    <Badge variant="outline" className="text-xs">{new Date(m.created_at).toLocaleString()}</Badge>
                  </div>
                  {m.subject && <p className="text-sm font-medium mt-3">{m.subject}</p>}
                  <p className="text-sm text-muted-foreground mt-2 whitespace-pre-line">{m.message}</p>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="font-serif text-2xl text-wine">{editing?.id ? "Edit product" : "New product"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2"><Label>Name</Label><Input className="mt-2" value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
              <div className="col-span-2"><Label>Slug</Label><Input className="mt-2" value={editing.slug ?? ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} /></div>
              <div className="col-span-2"><Label>Description</Label><Textarea className="mt-2" value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
              <div><Label>Price</Label><Input type="number" step="0.01" className="mt-2" value={editing.price ?? 0} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} /></div>
              <div><Label>Discount %</Label><Input type="number" className="mt-2" value={editing.discount_percent ?? 0} onChange={(e) => setEditing({ ...editing, discount_percent: Number(e.target.value) })} /></div>
              <div><Label>Category</Label><Input className="mt-2" value={editing.category ?? ""} onChange={(e) => setEditing({ ...editing, category: e.target.value })} /></div>
              <div><Label>Stock</Label><Input type="number" className="mt-2" value={editing.stock ?? 0} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} /></div>
              <div className="col-span-2">
                <Label>Product image</Label>
                <div className="mt-2 flex items-center gap-3">
                  {editing.image_url && <img src={resolveImage(editing.image_url)} alt="" className="w-20 h-20 object-cover bg-onyx-soft border-hairline" />}
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])} />
                  <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
                    <Upload className="h-4 w-4 mr-2" /> {uploading ? "Uploading..." : "Upload"}
                  </Button>
                  <Input className="flex-1" placeholder="or paste URL" value={editing.image_url ?? ""} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} />
                </div>
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input id="feat" type="checkbox" checked={!!editing.is_featured} onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })} />
                <Label htmlFor="feat" className="cursor-pointer">Featured on homepage</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} className="btn-premium">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
};

const StatCard = ({ label, value, accent }: { label: string; value: string; accent?: boolean }) => (
  <div className={`p-5 border-hairline bg-card ${accent ? "border-destructive/50" : ""}`}>
    <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
    <p className={`font-serif text-3xl mt-1 ${accent ? "text-destructive" : "text-wine"}`}>{value}</p>
  </div>
);

export default Admin;
