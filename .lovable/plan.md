

Kullanıcı kapsamlı bir PWA planı istiyor. Mevcut durumu özetleyeyim:

**Mevcut PWA durumu:**
- `public/manifest.webmanifest` var (standalone, start_url=/panel)
- `src/lib/pwa-register.ts` mevcut SW'leri **siliyor** (kasıtlı — TanStack Start SSR'a karışmasın diye)
- Service worker YOK, offline desteği YOK, push notification YOK
- iOS apple-touch-icon ve meta etiketleri __root.tsx'te var

**Hedef:** Diyetisyen + danışan uygulaması için "kurulabilir + offline çalışan + bildirim alan + arka planda senkronize olan" üst düzey PWA.

Plan kapsamını net 4 faza bölmek istiyorum, sonra kullanıcı onaylayınca uygularız.

---

## PWA Master Plan — NutriPro

Hedef: Danışanın telefonuna kurabildiği, internetsiz öğün loglayabildiği, randevu/sohbet/hatırlatma bildirimi alan, native uygulama hissi veren bir PWA.

### Faz 1 — Temel kurulum (Installable + SSR-safe SW)

**1.1 vite-plugin-pwa kurulumu (TanStack Start uyumlu config)**
- `injectRegister: null` (kayıt manuel, iframe/preview'da bypass edilecek)
- `devOptions.enabled: false` (preview iframe'de SW asla aktif olmasın)
- `workbox.navigateFallback: "/offline"` + `navigateFallbackDenylist: [/^\/api/, /^\/hooks/, /^\/~oauth/, /\/_server/]`
- `globPatterns`: js/css/ico/png/svg/woff2

**1.2 `pwa-register.ts` yeniden yazımı**
- Iframe + lovable preview host tespiti → SW kayıt etme + eski SW unregister
- Production'da `registerSW({ onNeedRefresh, onOfflineReady })` kullan
- "Yeni sürüm hazır, yenile" toast'ı (sonner) ekle

**1.3 Manifest geliştirme**
- `shortcuts`: Bugün, Sohbet, Plan, Ölçümler (4 hızlı erişim)
- `share_target`: GET tipi (yemek fotosunu paylaş → /panel/bugun?share=1)
- `screenshots`: 2 adet (mobil + masaüstü) — install prompt'ta görünür
- `id: "/panel"`, `protocol_handlers`, `categories` zaten var

**1.4 Install prompt UI**
- `beforeinstallprompt` yakala, panel header'ında "Uygulamayı yükle" düğmesi göster
- iOS için ayrı talimat modalı (Safari → Paylaş → Ana ekrana ekle)
- localStorage ile "şimdi değil" tercihini hatırla

### Faz 2 — Offline & Caching stratejileri

**2.1 Workbox runtime caching**
- `/_build/assets/*` → CacheFirst (1 yıl)
- Supabase storage görselleri (`*.supabase.co/storage/v1/object/public/*`) → CacheFirst (30 gün, max 100 entry)
- Google Fonts → StaleWhileRevalidate
- `panel/*` HTML → NetworkFirst (3sn timeout, fallback offline)
- Supabase REST `*/rest/v1/diet_plans*`, `*/rest/v1/daily_meal_schedule*` → StaleWhileRevalidate

**2.2 Offline sayfası**
- `src/routes/offline.tsx` — son senkronize edilmiş plan + "İnternet bağlantısı yok" mesajı
- Online dönünce otomatik queue flush

**2.3 IndexedDB outbox (Background Sync)**
- idb-keyval ile `outbox` store
- Offline'da yapılan işlemler (öğün loglama, su ekleme, mesaj yazma) outbox'a yazılır
- `sync` event veya online event → `/api/replay-outbox` flush
- Workbox `BackgroundSyncPlugin` ile food_logs / water_logs / messages POST'ları için ayrı queue

### Faz 3 — Push Notifications (Web Push)

**3.1 Backend altyapısı**
- Yeni tablo: `push_subscriptions` (user_id, endpoint, p256dh, auth, user_agent, created_at)
- VAPID key çifti üret → Supabase secret olarak `VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY`
- Edge function `send-push` (web-push npm paketi) — title, body, url, badge alır

**3.2 Frontend abonelik akışı**
- `/panel/profil` → "Bildirimleri etkinleştir" toggle
- `Notification.requestPermission()` + `pushManager.subscribe({ userVisibleOnly, applicationServerKey })`
- Subscription'ı `push_subscriptions` tablosuna upsert

**3.3 Bildirim tetikleyicileri**
- Randevu hatırlatma cron (zaten var) → mesaj insert + push gönder
- Yeni mesaj geldiğinde (admin → danışan) → push
- Haftalık özet hazır olduğunda → push
- Sessiz danışan banner aktifleşince → diyetisyene push

**3.4 SW push event handler**
- `self.addEventListener("push", ...)` — bildirim göster (icon, badge, actions)
- `notificationclick` → ilgili route'a `clients.openWindow`

### Faz 4 — Native-grade UX iyileştirmeleri

**4.1 App-like davranış**
- Pull-to-refresh kapatma (`overscroll-behavior: none`)
- Safe-area inset desteği (iOS notch) — header/footer padding
- Status bar rengini route'a göre değiştir (`theme-color` meta dinamik)
- Splash screen iOS için (`apple-touch-startup-image` — 6 farklı boyut)

**4.2 Web Share API entegrasyonu**
- Plan → "Paylaş" düğmesi (`navigator.share`)
- Başarı hikayesi → paylaş

**4.3 Periodic Background Sync (Chrome)**
- Günde 1 kez compliance summary fetch → arka planda cache'le

**4.4 Badging API**
- Okunmamış mesaj sayısını app icon badge'ine yansıt (`navigator.setAppBadge`)

**4.5 Wake Lock (opsiyonel)**
- Ölçüm girişi sırasında ekranı uyutma (`navigator.wakeLock.request("screen")`)

---

### Teknik notlar (geliştirici için)

- **TanStack Start SSR uyumu:** SW kaydı sadece `typeof window !== "undefined" && !inIframe && !isLovablePreview` koşulunda. Preview iframe'de eski SW'ler `getRegistrations().unregister()` ile temizlenmeye devam edecek.
- **Build:** vite-plugin-pwa `strategies: "generateSW"`, `registerType: "prompt"` (otomatik update yerine kullanıcıya soralım — çünkü diyet planı veri tutarlılığı kritik).
- **Push güvenlik:** `push_subscriptions` RLS — kullanıcı sadece kendi abonelikleri; staff tümünü okur. VAPID private key sadece edge function'da.
- **Bundle:** web-push npm Cloudflare Worker uyumlu değil; bunun yerine Deno edge function'da `npm:web-push@3.6` veya manuel Web Crypto + JWT (ES256) imzalama kullanırız. Plan: `npm:web-push` dene, çalışmazsa manuel JWT'ye düşeriz.
- **Migration:** `push_subscriptions` tablosu + RLS + unique index (user_id, endpoint).
- **Test:** Lovable preview iframe'de offline/install/push test edilemez — sadece published URL'de (https://diyet.czmdigital.com) çalışır. Bu önemli, kullanıcıyı uyarmalıyız.

---

### Öneri: Aşamalı uygulama

Tek mesajda 4 fazı birden yapmak çok büyük (10+ dosya, migration, edge function, SW config). Öneri:

| Adım | Kapsam | Tahmini dosya |
|---|---|---|
| **A** | Faz 1 (installable + SW base + install prompt) | 5 dosya |
| **B** | Faz 2 (offline + outbox + workbox caching) | 4 dosya |
| **C** | Faz 3 (push notifications uçtan uca) | 6 dosya + 1 migration + 1 edge function |
| **D** | Faz 4 (native UX cilası) | 3-4 dosya |

Hangi adımdan başlayalım? Hepsini sırayla tek tek mi yoksa A+B birleşik mi?

