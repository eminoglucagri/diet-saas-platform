
Kullanıcı `diyet.czmdigital.com` custom domain'inde de yayında olduğunu doğruladı — yani SW gerçekten kayıt olmalı ama olmuyor. Bu bilgi planı değiştirmiyor, sadece teyit ediyor: sorun host filtresi değil, SW kayıt mantığının kendisi.

## Kalıcı Çözüm Planı — SW & Push Bildirim

### Kök Neden
1. `pwa-register.ts` dynamic `import("virtual:pwa-register")` kullanıyor — eğer `vite-plugin-pwa` kurulu değilse veya yanlış konfigüre edilmişse sessizce başarısız oluyor, hata UI'ya yansımıyor.
2. SW kaydı asenkron — kullanıcı "Aç" tuşuna SW hazır olmadan basıyor, timeout patlıyor.
3. iOS Safari kuralı: `Notification.requestPermission()` **kullanıcı tıklamasının senkron akışında** çağrılmalı. Şu an önce SW bekleniyor (await ediliyor), kullanıcı gesture'ı kaybediliyor → iOS izin penceresi gösterilmiyor.

### Düzeltme Stratejisi

**1. `src/lib/push.ts` — `subscribePush` akışını yeniden sıralama**
   - **ÖNCE** `Notification.requestPermission()` çağır (user gesture hala canlıyken — iOS için kritik)
   - **SONRA** SW registration'ı al; yoksa orada `navigator.serviceWorker.register('/sw.js')` ile kendin kaydet (self-healing)
   - SW `active` olana kadar maks 10sn bekle
   - `pushManager.subscribe()` + DB kayıt
   - Her hata branch'inde loading state'in mutlaka resetlendiğinden emin ol

**2. `src/lib/pwa-register.ts` — Boot kaydını sağlamlaştır**
   - `virtual:pwa-register` import'u başarısız olursa fallback olarak `navigator.serviceWorker.register('/sw.js', { scope: '/' })` çağır
   - Console'a net log bas (başarı/hata) — teşhis için

**3. `vite.config.ts` doğrulaması**
   - `VitePWA` plugin'inin gerçekten kurulu ve doğru config'lendiğini kontrol et (gerek varsa düzelt: `registerType: 'prompt'`, `injectRegister: null`, `workbox.navigateFallback`, `globPatterns`)

**4. `NotificationSettings.tsx` — UX kilit garantisi**
   - "Bildirimler açılıyor…" state'i her durumda (success/error/timeout) reset olsun
   - Başarı sonrası `PushDiagnostics` otomatik refresh olsun (event veya callback ile)

### Neden Bu Sefer Kalıcı Çözecek
- iOS izin penceresi artık gösterilecek çünkü permission isteği user gesture'ın ilk işi olacak
- "SW hazır değil" ölmez kilit kalmayacak çünkü SW yoksa orada anında register edilecek
- Boot SW kaydı başarısız olsa bile subscribe akışı kendi başına SW kuracak

### Değişecek Dosyalar
- `src/lib/push.ts` (akış sırası + self-healing register)
- `src/lib/pwa-register.ts` (fallback register)
- `src/components/pwa/NotificationSettings.tsx` (loading reset garantisi + diagnostics refresh)
- `vite.config.ts` (gerekirse VitePWA config kontrolü)

### Test Adımları (yayın sonrası)
1. iPhone'da PWA'yı tamamen kapat → ana ekrandan aç → 5sn bekle
2. `/panel/profil` → Teşhis paneli: "Service Worker kayıtlı" yeşil olmalı
3. "Bildirimleri aç" → iOS izin penceresi **anında** açılmalı
4. İzin ver → "Push aboneliği aktif" yeşile dönmeli
5. Admin panelden test bildirimi gönder
