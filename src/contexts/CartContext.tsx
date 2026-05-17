import { createContext, useContext, useEffect, useState, ReactNode, useCallback, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  image_url: string;
  slug: string;
  quantity: number;
}

interface CartCtx {
  items: CartItem[];
  add: (item: Omit<CartItem, "quantity">, qty?: number) => Promise<void>;
  remove: (id: string) => Promise<void>;
  updateQty: (id: string, qty: number) => Promise<void>;
  clear: () => Promise<void>;
  count: number;
  total: number;
  loading: boolean;
}

const Ctx = createContext<CartCtx | null>(null);
const STORAGE_KEY = "swastikaa_cart_v1";

const readLocal = (): CartItem[] => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"); } catch { return []; }
};
const writeLocal = (items: CartItem[]) => localStorage.setItem(STORAGE_KEY, JSON.stringify(items));

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>(readLocal);
  const [loading, setLoading] = useState(false);
  const mergedRef = useRef(false);

  // Fetch cart from DB (joined with product info)
  const fetchDbCart = useCallback(async (): Promise<CartItem[]> => {
    if (!user) return [];
    const { data } = await supabase
      .from("cart")
      .select("quantity, product:products(id, name, slug, image_url, price, discount_percent)")
      .eq("user_id", user.id);
    return (data ?? [])
      .filter((r: any) => r.product)
      .map((r: any) => {
        const final = Number(r.product.price) * (1 - (r.product.discount_percent ?? 0) / 100);
        return {
          id: r.product.id, name: r.product.name, slug: r.product.slug,
          image_url: r.product.image_url, price: Number(final.toFixed(2)),
          quantity: r.quantity,
        };
      });
  }, [user]);

  // On login: merge local cart into DB then load
  useEffect(() => {
    let active = true;
    const sync = async () => {
      if (!user) { mergedRef.current = false; setItems(readLocal()); return; }
      setLoading(true);
      try {
        const local = readLocal();
        if (!mergedRef.current && local.length > 0) {
          for (const it of local) {
            await supabase.from("cart").upsert(
              { user_id: user.id, product_id: it.id, quantity: it.quantity },
              { onConflict: "user_id,product_id" }
            );
          }
          localStorage.removeItem(STORAGE_KEY);
        }
        mergedRef.current = true;
        const db = await fetchDbCart();
        if (active) setItems(db);
      } finally { if (active) setLoading(false); }
    };
    sync();
    return () => { active = false; };
  }, [user, fetchDbCart]);

  // Persist guest cart to localStorage
  useEffect(() => { if (!user) writeLocal(items); }, [items, user]);

  const add: CartCtx["add"] = async (item, qty = 1) => {
    if (user) {
      const existing = items.find((p) => p.id === item.id);
      const newQty = (existing?.quantity ?? 0) + qty;
      await supabase.from("cart").upsert(
        { user_id: user.id, product_id: item.id, quantity: newQty },
        { onConflict: "user_id,product_id" }
      );
      setItems((prev) => existing
        ? prev.map((p) => p.id === item.id ? { ...p, quantity: newQty } : p)
        : [...prev, { ...item, quantity: qty }]);
    } else {
      setItems((prev) => {
        const e = prev.find((p) => p.id === item.id);
        return e ? prev.map((p) => p.id === item.id ? { ...p, quantity: p.quantity + qty } : p) : [...prev, { ...item, quantity: qty }];
      });
    }
    toast.success(`${item.name} added to cart`);
  };

  const remove: CartCtx["remove"] = async (id) => {
    if (user) await supabase.from("cart").delete().eq("user_id", user.id).eq("product_id", id);
    setItems((prev) => prev.filter((p) => p.id !== id));
  };

  const updateQty: CartCtx["updateQty"] = async (id, qty) => {
    if (qty < 1) return remove(id);
    if (user) await supabase.from("cart").update({ quantity: qty }).eq("user_id", user.id).eq("product_id", id);
    setItems((prev) => prev.map((p) => p.id === id ? { ...p, quantity: qty } : p));
  };

  const clear: CartCtx["clear"] = async () => {
    if (user) await supabase.from("cart").delete().eq("user_id", user.id);
    setItems([]);
  };

  const count = items.reduce((s, i) => s + i.quantity, 0);
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <Ctx.Provider value={{ items, add, remove, updateQty, clear, count, total, loading }}>
      {children}
    </Ctx.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};
