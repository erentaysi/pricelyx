-- Yol haritası 4–6. gün (17 Aralık 2026): en çok aranan 2.000 elektronik üründe başka mağazadan gelen ikiz kart.
-- Tarama tüm kategorilerde, barkod ya da stok/model kodu ile; 86 aday elle okundu, 21 kart (20 ürün) aynı ürün.
-- Dışarıda: farklı işlemci/RAM/GPU ya da işletim sistemi, farklı ek kod (PSG7300/20-/80, HDA150/60-/61, XU2000/15-/26),
-- setler (XB2142 + HDA150), Game Garaj'ın V2/V2.12/C1-C7 sürümleri farklıysa, yalnız MediaMarkt kazandıranlar (fiyatı sayılmıyor).
-- Hiçbir satır silinmez. Yedek: archive.join_top2000_twins_20261217
begin;
create temp table j(src uuid, dst uuid) on commit drop;
insert into j values
  ('9f63bb8b-5abd-4bfe-b0a9-5a2dcb0f2345'::uuid, '8c782734-d86e-4454-ae77-67d0375fd645'::uuid), -- ECAM322.70.SB
  ('4393acb3-1628-4a18-9061-b9a6265a9f54'::uuid, 'b15e852a-155b-41e1-8ede-3611fbd6a144'::uuid), -- 16-AP0002NT
  ('f6b75055-c628-4680-808a-111e20ec9159'::uuid, '6b11a803-f394-4df1-befb-24b30091601e'::uuid), -- BGS41POW2
  ('819ac552-552a-4f95-b94c-86a758f2cb14'::uuid, '8f75104f-8ec8-4349-b36c-3d5332eabbc3'::uuid), -- 83JE0128TR
  ('8310653d-fbaa-4d57-8e01-ef38bfb69c99'::uuid, '38b04112-ae91-45ed-9763-950f84133c90'::uuid), -- IdeaPad Slim 3 13420H 8/512 W11
  ('ab4e6cc0-0c2b-4ffb-9f03-8283887b3077'::uuid, '30a5d3bf-031f-423a-907d-8140d9321ac6'::uuid), -- AL15-71P-536Q
  ('9e927609-929e-4d2c-b028-1f462a83d286'::uuid, '06151e5e-bce3-4dbe-b793-8ae410a18972'::uuid), -- Slayer X7T-5070 C7
  ('0e2d4248-cffd-44de-b004-264c58bcd6e0'::uuid, '444179e9-5e01-4a9c-9e99-64f1bed3487f'::uuid), -- 83LT0046TR
  ('1415d6cb-831e-4437-8db0-f9e300194bf1'::uuid, '23796b61-7b75-478e-b86e-328805b0be4e'::uuid), -- X1504VA-BQ4126W
  ('19b5446a-e4f6-428e-83e4-b50b81e1d87d'::uuid, 'cd947601-5054-4edd-9542-962e7de7161e'::uuid), -- Slayer X5T-5060 C7
  ('b3a6dbc4-c79c-4970-be4d-9267309df005'::uuid, '0a5d98ed-459b-4ae6-a9b6-33e1b025c134'::uuid), -- 15IRH8 83EM00KYTR
  ('38a9d132-d041-4957-9672-3fba63901da5'::uuid, '4d594d34-0d96-48c6-9246-7052386ef9cd'::uuid), -- N1601PVNB3530U
  ('58130cb4-5bcb-4000-830a-9bc1462a9460'::uuid, '7251a879-2f3b-4fa8-a0df-6e78458a5074'::uuid), -- E1504FA-BQ4442
  ('e9c04348-3134-4dcc-ae23-052f53f095d1'::uuid, '4521f0f6-5d2d-4c62-a949-95bf51dd0433'::uuid), -- E1504FA-BQ4463
  ('04d02af1-5ef5-4f37-981f-2d6d1e24f323'::uuid, '16ec81da-ad8b-4588-9c67-f96aa81f71ac'::uuid), -- X1504VA-BQ3970W
  ('53b054ea-07c2-431d-b8e4-5724190c0444'::uuid, '66c756f1-b3eb-4544-a94d-e9a895490fb9'::uuid), -- X1504VA-BQ4101
  ('2ce4ee05-8738-40e5-82ac-fd9ca281e609'::uuid, '24a9c58f-95a9-4e7b-b14e-6ceaa9f9a3d2'::uuid), -- C3MG-039TR
  ('6151392d-1aff-4e86-bf93-da38968b68f8'::uuid, '25edbdcc-6b6b-4b15-b82c-eb1ee8351782'::uuid), -- XB9185/07
  ('dbd09651-a814-48c0-a99d-8b6cfbbf001c'::uuid, '1a499d98-ce21-45dc-8481-2118b08785b4'::uuid), -- OVDSS04
  ('7ea6a5e2-4efe-4ef3-940d-6c1f74241d25'::uuid, 'ba18f0c1-bf95-46ac-811a-be0c2e81465d'::uuid), -- BGL6POW1
  ('3a3c76f7-9cd1-4eb6-89e6-cabe1d64f398'::uuid, '4d594d34-0d96-48c6-9246-7052386ef9cd'::uuid); -- N1601PVNB3530U
create table if not exists archive.join_top2000_twins_20261217 as
  select p.id, p.canonical_id, j.dst from public.products p join j on p.id = j.src or p.canonical_id = j.src;
update public.products p set canonical_id = j.dst from j
  where (p.id = j.src and p.canonical_id is null) or p.canonical_id = j.src;
commit;
