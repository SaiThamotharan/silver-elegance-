import { useState } from "react";
import { Layout } from "@/components/layout/Layout";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Mail, Phone, MapPin } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  subject: z.string().trim().max(200).optional().or(z.literal("")),
  message: z.string().trim().min(1).max(2000),
});

const Contact = () => {
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      subject: String(fd.get("subject") ?? ""),
      message: String(fd.get("msg") ?? ""),
    };
    const parsed = schema.safeParse(payload);
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);

    setSubmitting(true);
    const { error } = await supabase.from("contact_messages").insert({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      subject: parsed.data.subject || null,
      message: parsed.data.message,
    });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    toast.success("Message sent — we'll be in touch shortly.");
    (e.target as HTMLFormElement).reset();
  };

  return (
    <Layout>
      <section className="container-lux py-24">
        <div className="text-center mb-16">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">Get in touch</p>
          <h1 className="font-serif text-5xl md:text-6xl text-gold-gradient">Contact</h1>
        </div>
        <div className="grid lg:grid-cols-2 gap-16 max-w-5xl mx-auto">
          <div className="space-y-6 text-sm">
            {[
              { icon: Mail, label: "Email", value: "hello@swastikaasilvers.com" },
              { icon: Phone, label: "Phone", value: "+91 99999 99999" },
              { icon: MapPin, label: "Atelier", value: "Sri Swastikaa Silvers, India" },
            ].map((c) => (
              <div key={c.label} className="flex items-start gap-4 p-5 border-hairline bg-card hover:border-gold/60 transition-colors">
                <c.icon className="h-5 w-5 text-gold mt-0.5" />
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">{c.label}</p>
                  <p className="text-wine">{c.value}</p>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-5 p-8 border-hairline bg-card">
            <div className="grid grid-cols-2 gap-4">
              <div><Label htmlFor="name">Name</Label><Input id="name" name="name" required className="mt-2" /></div>
              <div><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" className="mt-2" /></div>
            </div>
            <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required className="mt-2" /></div>
            <div><Label htmlFor="subject">Subject</Label><Input id="subject" name="subject" className="mt-2" /></div>
            <div><Label htmlFor="msg">Message</Label><Textarea id="msg" name="msg" required rows={5} className="mt-2" /></div>
            <Button type="submit" disabled={submitting} className="btn-premium uppercase tracking-[0.2em] text-xs px-8">
              {submitting ? "Sending..." : "Send Message"}
            </Button>
          </form>
        </div>
      </section>
    </Layout>
  );
};
export default Contact;
