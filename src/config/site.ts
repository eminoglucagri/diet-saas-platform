// Merkezi site konfigürasyonu. İleride DB'den (site_settings) çekilecek.
// Şu an statik default değerler — kurulum sihirbazı tamamlanana kadar.

export const siteConfig = {
  name: "Dyt. Ayşe Yılmaz",
  title: "Dyt. Ayşe Yılmaz — Beslenme ve Diyet Danışmanlığı",
  tagline: "Bilimsel temelli, kişiye özel beslenme danışmanlığı",
  description:
    "Sağlıklı yaşam ve sürdürülebilir beslenme alışkanlıkları için kişiye özel diyet danışmanlığı. Online ve yüz yüze randevu.",
  phone: "+90 555 000 00 00",
  whatsapp: "905550000000", // başında + yok, uluslararası format
  email: "info@aysediyetisyen.com",
  address: "Bağdat Cad. No: 123, Kadıköy / İstanbul",
  workingHours: "Pazartesi - Cumartesi · 09:00 - 19:00",
  social: {
    instagram: "https://instagram.com/",
    youtube: "",
    linkedin: "",
  },
  legal: {
    fullName: "Ayşe Yılmaz",
    title: "Diyetisyen",
    diplomaNo: "—",
    taxOffice: "—",
    taxNo: "—",
  },
} as const;

export type SiteConfig = typeof siteConfig;
