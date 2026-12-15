-- Google'da görünen ama fiyatı olmayan 13 kart, aynı model kodlu fiyatlı karta bağlanır (eski sayfa oraya yönlenir).
-- 15 Aralık 2026: model kodu (sonek dahil) iki kartta birebir aynı olanlar elle kontrol edildi; renk/sürüm eki
-- farklı olanlar (QP2724/20-/10, HR2695/01-/00), set ve aksesuarlar bağlanmadı. Hiçbir satır silinmez.
-- Yedek: archive.join_unpriced_20261215
begin;
create temp table j(src uuid, dst uuid) on commit drop;
insert into j values
  ('9c62a5ab-7414-4ba8-825f-a95403b8e965'::uuid, '9eb2591d-2362-4fce-bb11-52bcae95b38f'::uuid), -- Philips XU5100/20
  ('3fb5e45a-d7e3-414a-bf56-19736aee0dac'::uuid, 'aa5887e6-b514-4860-8c59-dea8a9b54959'::uuid), -- Philips S3144/00
  ('22a1956d-b340-47ae-9929-08dd92ae1e11'::uuid, '922e7e85-d35e-4edf-b651-e8e51d5bdc8f'::uuid), -- Philips XB7151/07
  ('a492bb0d-f58f-4ce4-b871-f6894104bf70'::uuid, 'c2fff39b-2ac1-4d21-a677-394b1c73aa53'::uuid), -- TaoTronics TT-BH115 (aynı HB linki)
  ('2ab284e7-c16f-46da-95ec-11025e352818'::uuid, '221da07d-adc1-4768-8e12-69beab97e948'::uuid), -- Medion MD600002
  ('5a03ebc6-9018-47ef-9a4d-2e697dd66315'::uuid, '0934d2f0-6aed-46d1-99cc-89560ce37516'::uuid), -- Philips XB7150/07
  ('7a95a92c-b65c-4f1f-9f5d-93381e6c1f18'::uuid, '3473d52b-3f95-4829-a7b1-6710f7059eb3'::uuid), -- Philips DST7510/80
  ('ee83370a-3123-4154-808b-f00aeafe24a4'::uuid, '6151392d-1aff-4e86-bf93-da38968b68f8'::uuid), -- Philips XB9185/07 (aynı HB linki)
  ('06ac1e68-56c7-4308-a064-3a4523da53b9'::uuid, 'cd7bb2e8-b2e9-469c-9eec-084978f29dff'::uuid), -- Siemens VSM120B
  ('b2bdf76f-56cf-40b5-be2d-e5d159ffca61'::uuid, '7f29843f-c505-43ed-b2fb-a46045d3be23'::uuid), -- De'Longhi ECAM220.31.SB
  ('74b6389f-b11b-482c-a041-d73d59fd86cf'::uuid, 'f91bb0af-fed0-4077-8042-909ed406af3d'::uuid), -- Philips DST7511/80
  ('ad9af5c0-2a99-4415-bd07-96c62148d06e'::uuid, 'f91bb0af-fed0-4077-8042-909ed406af3d'::uuid), -- Philips DST7511/80
  ('a3d7b350-18bb-43dc-9ce3-35092d207a95'::uuid, '373d948f-adb0-4f69-baf0-9dbb33dd4edc'::uuid); -- Philips HD7461/20
create table if not exists archive.join_unpriced_20261215 as
  select p.id, p.canonical_id, j.dst from public.products p join j on p.id = j.src or p.canonical_id = j.src;
update public.products p set canonical_id = j.dst from j
  where (p.id = j.src and p.canonical_id is null) or p.canonical_id = j.src;
commit;
