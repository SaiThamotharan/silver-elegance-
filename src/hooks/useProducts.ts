import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Product = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  discount_percent: number;
  image_url: string;
  category: string;
  stock: number;
  is_featured: boolean;
};

export const useProducts = (opts?: { featured?: boolean; category?: string; search?: string }) => {
  return useQuery({
    queryKey: ["products", opts],
    queryFn: async () => {
      // Just select everything. If we try to order or filter in SQL by columns that don't exist yet, it crashes!
      const { data, error } = await supabase.from("products").select("*");
      if (error) throw error;
      
      let products = (data ?? []).map((row: any) => ({
        ...row,
        name: row.name || row.product_name || "Unknown Product",
        image_url: row.image_url || row.image || "",
        price: Number(row.price) || 0,
        discount_percent: Number(row.discount_percent) || 0,
      })) as Product[];

      // Client-side filtering to avoid database schema crashes
      if (opts?.featured) {
        products = products.filter((p) => p.is_featured === true);
      }
      if (opts?.category && opts.category !== "All") {
        products = products.filter((p) => p.category === opts.category);
      }
      if (opts?.search) {
        const q = opts.search.toLowerCase();
        products = products.filter((p) => p.name.toLowerCase().includes(q));
      }
      
      return products;
    },
  });
};

export const useProduct = (slug: string) => {
  return useQuery({
    queryKey: ["product", slug],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      
      return {
        ...data,
        name: data.name || data.product_name || "Unknown Product",
        image_url: data.image_url || data.image || "",
      } as Product;
    },
    enabled: !!slug,
  });
};
