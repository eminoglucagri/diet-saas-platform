import { AlertTriangle, BellOff, Phone } from "lucide-react";

export function SilentClientBanner({ silentStreak, phone }: { silentStreak: number; phone?: string | null }) {
  if (silentStreak < 3) return null;

  const severity = silentStreak >= 7 ? "high" : silentStreak >= 5 ? "medium" : "low";
  const styles = {
    low: "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200",
    medium: "border-orange-500/40 bg-orange-500/10 text-orange-900 dark:text-orange-200",
    high: "border-rose-500/50 bg-rose-500/10 text-rose-900 dark:text-rose-200",
  } as const;

  const titles = {
    low: `${silentStreak} gündür log girilmiyor`,
    medium: `${silentStreak} gündür sessiz — iletişim önerilir`,
    high: `${silentStreak} gündür hareket yok — plan otomatik duraklatılmış olabilir`,
  } as const;

  const messages = {
    low: "Danışan son birkaç gündür öğün loglamıyor. Adaptasyon kör çalışıyor.",
    medium: "Danışan haftanın yarısından çoğunu sessiz geçirdi. Bir bilgilendirme mesajı gönderin veya arayın.",
    high: "Bir haftadır hiç veri girilmedi. Plan büyük ihtimalle otomatik pasif moda alındı; danışana ulaşın.",
  } as const;

  return (
    <div className={`flex items-start gap-3 rounded-xl border p-4 ${styles[severity]}`}>
      <div className="mt-0.5 shrink-0">
        {severity === "high" ? <AlertTriangle className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{titles[severity]}</p>
        <p className="mt-1 text-sm opacity-90">{messages[severity]}</p>
      </div>
      {phone && (
        <a
          href={`tel:${phone}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-current px-3 py-1.5 text-xs font-medium hover:bg-current/10"
        >
          <Phone className="h-3.5 w-3.5" /> Ara
        </a>
      )}
    </div>
  );
}
