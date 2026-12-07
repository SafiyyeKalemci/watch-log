-- =====================================================================
-- watch-log : Data API izinleri (migration 002)
--
-- Neden? Yeni Supabase projelerinde public şemadaki tablolar Data API'ye
-- otomatik açılmıyor. RLS kuralları "kim hangi satırı görür" sorusunu
-- cevaplar, ama rolün tabloya hiç erişim izni yoksa istek RLS'e bile
-- ulaşmadan "42501 permission denied" ile reddedilir.
--
-- İki katmanlı güvenlik:
--   1) GRANT  -> hangi rol hangi tabloya ne yapabilir (kaba kapı)
--   2) RLS    -> o rol hangi satırlara dokunabilir (ince kural)
-- =====================================================================

-- Ziyaretçi (anon) ve giriş yapmış kullanıcı: herkese açık tabloları okuyabilir
grant select on public.titles, public.shows, public.watch_entries
  to anon, authenticated;

-- Giriş yapmış kullanıcı: yazabilir (hangi satırlara yazabileceğini RLS belirler)
grant insert, update on public.titles to authenticated;
grant insert, update, delete on public.shows, public.watch_entries
  to authenticated;

-- Özel notlar: ziyaretçiye HİÇ izin yok (RLS'ten önce kapıda reddedilir)
grant select, insert, update, delete on public.private_notes to authenticated;
