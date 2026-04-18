import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, BookOpen, AlertTriangle, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/panel/plan/$id/metod")({
  component: PlanMethodInfo,
});

type Method = {
  name: string;
  short_description: string | null;
  category: string;
  evidence_level: string | null;
  educational_content: string | null;
  default_macros: { carbs_pct?: number; protein_pct?: number; fat_pct?: number } | null;
  restrictions: { avoid?: string[]; avoid_phase1?: string[]; limit?: string[]; encourage?: string[] } | null;
  monitoring_metrics: string[] | null;
  medical_review_required: boolean;
};

function PlanMethodInfo() {
  const { id } = Route.useParams();
  const [method, setMethod] = useState<Method | null>(null);
  const [phase, setPhase] = useState<string | null>(null);
  const [planTitle, setPlanTitle] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("diet_plans")
        .select("title,phase,method:diet_methods(name,short_description,category,evidence_level,educational_content,default_macros,restrictions,monitoring_metrics,medical_review_required)")
        .eq("id", id)
        .maybeSingle();
      if (data) {
        setPlanTitle(data.title);
        setPhase(data.phase);
        // method may be array if Supabase returns it as such; normalize
        const m = Array.isArray(data.method) ? data.method[0] : data.method;
        setMethod(m as Method | null);
      }
      setLoading(false);
    })();
  }, [id]);

  if (loading) return <main className="mx-auto max-w-md px-4 pt-6 text-sm text-muted-foreground">Yükleniyor...</main>;
  if (!method) return (
    <main className="mx-auto max-w-md px-4 pt-6">
      <Link to="/panel/plan/$id" params={{ id }} className="inline-flex items-center text-sm text-muted-foreground"><ChevronLeft className="h-4 w-4" /> Geri</Link>
      <p className="mt-4 text-sm text-muted-foreground">Bu plan klasik kalori sayım planıdır; bilimsel metod bilgisi yok.</p>
    </main>
  );

  return (
    <main className="mx-auto max-w-md px-4 pt-6 pb-20">
      <Link to="/panel/plan/$id" params={{ id }} className="mb-3 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /> Plana dön</Link>

      <div className="flex items-center gap-2">
        <BookOpen className="h-5 w-5 text-brand" />
        <h1 className="text-xl font-bold">{method.name}</h1>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{planTitle}</p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {method.evidence_level && <Badge variant="outline" className="text-[10px]"><ShieldCheck className="mr-0.5 h-3 w-3" /> Kanıt {method.evidence_level}</Badge>}
        {phase && <Badge variant="secondary" className="text-[10px]">Faz: {phase}</Badge>}
        {method.medical_review_required && (
          <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/15 text-[10px]">
            <AlertTriangle className="mr-0.5 h-3 w-3" /> Tıbbi takip önerilir
          </Badge>
        )}
      </div>

      {method.default_macros && (
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-border bg-card p-3 text-center text-xs">
          <div><p className="font-semibold text-base">%{method.default_macros.carbs_pct ?? "?"}</p><p className="text-muted-foreground">Karb</p></div>
          <div><p className="font-semibold text-base">%{method.default_macros.protein_pct ?? "?"}</p><p className="text-muted-foreground">Protein</p></div>
          <div><p className="font-semibold text-base">%{method.default_macros.fat_pct ?? "?"}</p><p className="text-muted-foreground">Yağ</p></div>
        </div>
      )}

      {method.educational_content && (
        <article className="mt-5 prose prose-sm max-w-none dark:prose-invert">
          {method.educational_content.split("\n").map((line, i) => {
            if (line.startsWith("# ")) return <h1 key={i} className="text-xl font-bold mt-4">{line.slice(2)}</h1>;
            if (line.startsWith("## ")) return <h2 key={i} className="text-base font-semibold mt-4">{line.slice(3)}</h2>;
            if (line.startsWith("- ")) return <li key={i} className="ml-5 list-disc text-sm">{line.slice(2)}</li>;
            if (!line.trim()) return <br key={i} />;
            // bold **
            const parts = line.split(/(\*\*[^*]+\*\*)/g);
            return <p key={i} className="text-sm">{parts.map((p, j) => p.startsWith("**") ? <strong key={j}>{p.slice(2, -2)}</strong> : p)}</p>;
          })}
        </article>
      )}

      {method.restrictions?.encourage && method.restrictions.encourage.length > 0 && (
        <section className="mt-5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <h2 className="font-semibold text-emerald-700">Bol tüketin</h2>
          <ul className="mt-2 ml-5 list-disc space-y-0.5 text-sm">
            {method.restrictions.encourage.map((it, i) => <li key={i}>{it}</li>)}
          </ul>
        </section>
      )}

      {method.restrictions?.limit && method.restrictions.limit.length > 0 && (
        <section className="mt-3 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
          <h2 className="font-semibold text-amber-700">Sınırlı tüketin</h2>
          <ul className="mt-2 ml-5 list-disc space-y-0.5 text-sm">
            {method.restrictions.limit.map((it, i) => <li key={i}>{it}</li>)}
          </ul>
        </section>
      )}

      {method.restrictions?.avoid && method.restrictions.avoid.length > 0 && (
        <section className="mt-3 rounded-2xl border border-red-500/20 bg-red-500/5 p-4">
          <h2 className="font-semibold text-red-700">Yasak / Kaçının</h2>
          <ul className="mt-2 ml-5 list-disc space-y-0.5 text-sm">
            {method.restrictions.avoid.map((it, i) => <li key={i}>{it}</li>)}
          </ul>
        </section>
      )}

      {phase === "Eliminasyon (2-6 hafta)" && method.restrictions?.avoid_phase1 && method.restrictions.avoid_phase1.length > 0 && (
        <section className="mt-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
          <h2 className="font-semibold text-red-700">Faz 1 ek yasaklar</h2>
          <ul className="mt-2 ml-5 list-disc space-y-0.5 text-sm">
            {method.restrictions.avoid_phase1.map((it, i) => <li key={i}>{it}</li>)}
          </ul>
        </section>
      )}

      {method.monitoring_metrics && method.monitoring_metrics.length > 0 && (
        <section className="mt-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="font-semibold">Takip edilecek metrikler</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {method.monitoring_metrics.map((m, i) => <Badge key={i} variant="secondary" className="text-[10px]">{m}</Badge>)}
          </div>
        </section>
      )}

      <p className="mt-6 text-center text-[11px] text-muted-foreground">Bu içerik genel bilgilendirme amaçlıdır. Tıbbi tavsiye için diyetisyeninize başvurun.</p>
    </main>
  );
}
