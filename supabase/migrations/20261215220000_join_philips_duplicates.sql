-- Aynı Philips model kodu (sonek dahil, ör. XC6553/01) için açılmış kopya kartlar, en çok mağazası olan karta bağlanır.
-- 15 Aralık 2026: 26 çift kod elle gözden geçirildi. Setler, hediyeli paketler (+ HD7301, HDA150/61 hediye),
-- aksesuarlar (filtre seti, toz torbası, boru, tamir seti) bağlanmadı. Hiçbir satır silinmez.
-- Yedek: archive.join_philips_dups_20261215
begin;
create temp table j(src uuid, dst uuid) on commit drop;
insert into j values
  ('e862dcf9-fe93-4c58-bff5-177083fa569d'::uuid, 'c2b1784a-7b5b-4fc8-a6aa-561b2999f768'::uuid), -- CP0661/01 şarj aleti
  ('b6b76854-eb6c-4c38-b71b-a7c4fd9a7593'::uuid, '25d32245-6d93-491f-af3e-db62e0ab2da7'::uuid), -- CP0668/01 boru
  ('15b15265-a487-43e6-b49a-b792aa18e45a'::uuid, 'f87ff351-81e6-491e-a977-2f435fecb8f7'::uuid), -- FC9332/07
  ('b93231f9-b3b9-4cb1-ad94-f28d24e26609'::uuid, 'f87ff351-81e6-491e-a977-2f435fecb8f7'::uuid), -- FC9332/07
  ('8be47067-7223-4e21-93de-52a3c3637e51'::uuid, '0578d419-2a1d-453f-80b4-3b80e6233718'::uuid), -- FC9749/07
  ('ac79727b-4c3e-4854-ad7a-4d21377f16e8'::uuid, '0578d419-2a1d-453f-80b4-3b80e6233718'::uuid), -- FC9749/07
  ('69ef47bc-2dcc-4590-ba7c-e047492c0aea'::uuid, '722d2166-93f0-4f86-a3dd-d41b068a187b'::uuid), -- MG3920/15
  ('360251c2-6a3e-429b-8925-9795cbde568c'::uuid, 'dca12906-83cc-4764-81fe-0af02ed6d06e'::uuid), -- XB2123/09
  ('ba660452-b710-4fc2-93f8-868894528b2e'::uuid, '7e61110b-b507-45a1-8ef6-35b8f97e359d'::uuid), -- XB2142/10
  ('f2b04a35-24c1-461f-a464-b8e83bb49e9e'::uuid, '922e7e85-d35e-4edf-b651-e8e51d5bdc8f'::uuid), -- XB7151/07
  ('db9be6ce-8203-4591-8d78-1b7efa9802a7'::uuid, '62bc3d8b-4b24-46d1-9d57-a173d8150fa7'::uuid), -- XB9125/07
  ('1e912f65-e586-4399-a82b-e369f1da5608'::uuid, 'f3138d54-7d49-4af5-9c20-42164ea48595'::uuid), -- XC6451/10
  ('61891ad8-9e44-444c-86d2-a5188f780756'::uuid, '7b24ad31-1c04-4d40-a879-88902457f355'::uuid), -- XC6452/10
  ('548081f2-73c7-4689-8dd1-40502e578d19'::uuid, '5d635d09-7f03-4a31-b3b5-834950c76e3e'::uuid), -- XC6453/10
  ('0827fe35-3d10-4fd8-a063-5e324b0c70a8'::uuid, '05ce4af2-adbb-4181-8bc4-79f682e00908'::uuid), -- XC6456/10
  ('5dc13297-c2a3-4e9b-ba69-a124595b56e5'::uuid, 'c5c33261-db6b-44c8-a081-c4e5aa23d2c7'::uuid), -- XC6553/01
  ('c71a766d-be16-4617-b63d-67a68bc848bd'::uuid, 'c5c33261-db6b-44c8-a081-c4e5aa23d2c7'::uuid), -- XC6553/01
  ('4ac614da-f9d4-466b-90b9-0f5766a5719e'::uuid, 'f5b50164-4aa5-4d0a-901e-8d70d8618d28'::uuid), -- XC7040/01
  ('53b38fde-12a0-424f-bbb6-cadb55dd8048'::uuid, '65ae557f-2a78-4d2c-9c92-82d91d474cf5'::uuid), -- XC7053/01
  ('0ba0458e-687a-4e92-8ecf-a737741568b6'::uuid, '9705c181-ff3c-4755-929d-3b3f54e1b5e9'::uuid), -- XC7055/01
  ('c43a52b7-3319-4248-aa15-a679b1362680'::uuid, '9705c181-ff3c-4755-929d-3b3f54e1b5e9'::uuid), -- XC7055/01
  ('98026f81-a5c6-4bcf-90e0-b11091738591'::uuid, '9c593481-fdf1-4078-b403-f4b3a2c55928'::uuid), -- XC8153/10
  ('cf3a19bf-7928-4574-b0d6-0a0fe587a057'::uuid, 'c247b217-027d-47ff-8095-6a02ef3fcbc1'::uuid), -- XU5000/20
  ('c5297aaa-2a42-429f-8575-43a40a9f090b'::uuid, 'e3a3faa2-ef02-433f-91a9-e3e14a9f7186'::uuid), -- XU5100/10
  ('837ae0a6-6805-4e8e-8017-ebb80f49c20f'::uuid, '80aee7df-fa72-4a7a-8744-3e179c20b0a6'::uuid), -- XV5113/01
  ('29e37e42-2559-40ec-a12a-9309e29d5584'::uuid, '00d10e43-ffb9-4eeb-8ae9-5fd40ac77799'::uuid), -- XW9463/11
  ('107c61d9-0146-497b-937c-aa1dbf0d9c5b'::uuid, '00d10e43-ffb9-4eeb-8ae9-5fd40ac77799'::uuid); -- XW9463/11
create table if not exists archive.join_philips_dups_20261215 as
  select p.id, p.canonical_id, j.dst from public.products p join j on p.id = j.src or p.canonical_id = j.src;
update public.products p set canonical_id = j.dst from j
  where (p.id = j.src and p.canonical_id is null) or p.canonical_id = j.src;
commit;
