import { Link } from "@tanstack/react-router";
import { Leaf, Instagram, Mail, Phone, MapPin } from "lucide-react";
import { siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-muted/30">
      <div className="container mx-auto grid gap-10 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-brand-foreground">
              <Leaf className="h-5 w-5" />
            </span>
            <span className="font-semibold text-foreground">{siteConfig.name}</span>
          </div>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            {siteConfig.description}
          </p>
          <p className="mt-4 text-xs text-muted-foreground">
            Bu site sağlık beyanı içermez. Verilen bilgiler genel bilgilendirme amaçlıdır,
            tıbbi tedavi yerine geçmez.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-foreground">Site</h4>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/hakkimda" className="hover:text-foreground">Hakkımda</Link></li>
            <li><Link to="/hizmetler" className="hover:text-foreground">Hizmetler</Link></li>
            <li><Link to="/tarifler" className="hover:text-foreground">Tarifler</Link></li>
            <li><Link to="/basari-hikayeleri" className="hover:text-foreground">Başarı Hikayeleri</Link></li>
            <li><Link to="/hesaplayicilar" className="hover:text-foreground">Ücretsiz Hesaplayıcılar</Link></li>
            <li><Link to="/on-degerlendirme" className="hover:text-foreground">Ücretsiz Ön Değerlendirme</Link></li>
            <li><Link to="/blog" className="hover:text-foreground">Blog</Link></li>
            <li><Link to="/sss" className="hover:text-foreground">Sıkça Sorulan Sorular</Link></li>
            <li><Link to="/randevu" className="hover:text-foreground">Randevu</Link></li>
            <li><Link to="/iletisim" className="hover:text-foreground">İletişim</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-foreground">İletişim</h4>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{siteConfig.phone}</span>
            </li>
            <li className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{siteConfig.email}</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{siteConfig.address}</span>
            </li>
            {siteConfig.social.instagram && (
              <li className="flex items-start gap-2">
                <Instagram className="mt-0.5 h-4 w-4 shrink-0" />
                <a href={siteConfig.social.instagram} target="_blank" rel="noreferrer" className="hover:text-foreground">
                  Instagram
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container mx-auto flex flex-col items-start justify-between gap-3 px-4 py-5 text-xs text-muted-foreground md:flex-row md:items-center">
          <p>© {new Date().getFullYear()} {siteConfig.name}. Tüm hakları saklıdır.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/kvkk" className="hover:text-foreground">KVKK Aydınlatma Metni</Link>
            <Link to="/cerez-politikasi" className="hover:text-foreground">Çerez Politikası</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
