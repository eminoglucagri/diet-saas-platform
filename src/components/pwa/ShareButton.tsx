import { Share2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { toast } from "sonner";

type Props = Omit<ButtonProps, "onClick"> & {
  title: string;
  text?: string;
  url?: string;
  label?: string;
};

export function ShareButton({ title, text, url, label = "Paylaş", ...rest }: Props) {
  async function handleShare() {
    const shareUrl = url ?? (typeof window !== "undefined" ? window.location.href : "");
    const data: ShareData = { title, text, url: shareUrl };
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Bağlantı kopyalandı");
    } catch {
      toast.error("Paylaşım desteklenmiyor");
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleShare} {...rest}>
      <Share2 className="mr-2 h-4 w-4" /> {label}
    </Button>
  );
}
