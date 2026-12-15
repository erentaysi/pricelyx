-- Aynı marka + aynı model kodu (ek dahil) + aynı renk/ölçü, farklı mağazalardan gelen kartlar tek sayfada.
-- 16 Aralık 2026: 26 grup elle gözden geçirildi; 6'sı bağlanmadı (GTI321 farklı laptoplar, VG4206FSA 850W/1000W,
-- Asics GT-1000 14/15 ve GT-2000 farklı modeller, SX7667 tekli/3'lü çorap, Asus B850M MAX/TUF farklı anakart).
-- Hiçbir satır silinmez. Yedek: archive.join_same_colour_twins_20261216
begin;
create temp table j(src uuid, dst uuid) on commit drop;
insert into j values
  ('12c2b3ff-4183-45d9-9b66-21c6fec25f57'::uuid, '0581d567-fd14-4128-acd9-d5b89135f640'::uuid), -- a1504mabq1248w
  ('af9958df-f8fc-4dc1-bf2c-161ed2056221'::uuid, '07968eac-e21c-432c-b2f3-97d5cc927ada'::uuid), -- d7500
  ('0aaed439-5cb2-4ed5-ba5e-f4579dad8d4e'::uuid, 'd634b915-21c6-4af3-9aff-7e2e8807043b'::uuid), -- x870pro
  ('56961856-95c3-445e-9ed9-cb8eb733c796'::uuid, '0cc9270d-b40c-4ede-a9d8-37846c24ba5c'::uuid), -- b850m
  ('fe90bcfa-66cf-476c-8fa7-46753debb633'::uuid, '0e0f05ff-deca-4ffc-9d12-839b2df72df3'::uuid), -- hc2930
  ('0edefba4-7835-43f7-9aa3-58d2a56fe783'::uuid, 'fa52da12-446b-4c0b-b5b3-1001a529e9d5'::uuid), -- a1000g
  ('1ce5618b-e00d-45b8-bac1-c90a0cc677bc'::uuid, '15967390-d9cf-4e6f-bd1b-fb94baaa38ee'::uuid), -- x1504vabq5382w
  ('51862f43-ac0b-4cbe-8362-fea9c3d7f1b3'::uuid, '1f8df844-3b80-4004-9404-9e003428c14a'::uuid), -- x1504vabq5392w
  ('d514402c-8fd6-4bc2-b8d7-94d689b1623b'::uuid, '34933add-ed14-4cdb-8081-d31f1c0bd0f9'::uuid), -- pa278cgrv
  ('3dc25508-960d-49eb-932b-4c8a30991753'::uuid, '43cab09b-3d14-4162-8061-121e4b611c8e'::uuid), -- mce1205
  ('82938009-ef98-4620-8e0f-b56b66b8df8b'::uuid, '5635773f-f93c-4574-baf5-9108f42a1e21'::uuid), -- z790p
  ('59a6f157-de09-4cb1-89f1-32f0fa13b16f'::uuid, 'cb6f294c-aa0b-41ba-a6ae-28a791fa7bc1'::uuid), -- lx6331
  ('5d279e60-fb8a-4827-b7ff-931a3f873150'::uuid, '8e16e387-5311-49ae-b8a4-807b9b653527'::uuid), -- b840mb
  ('78028b01-99c3-462d-b012-2dda71c08fbc'::uuid, '6dbf5af4-02c0-4d8f-b3f9-aca1c911fe4b'::uuid), -- h810me
  ('eca209b1-fb21-4499-8c33-0a8234ae859b'::uuid, '6f6457ab-a91b-4822-92b0-b556e9c18106'::uuid), -- e1504fabq4892
  ('73ded5f9-afee-4349-9173-12fcc4618ffc'::uuid, 'b225e43a-557a-47ce-b7eb-380ff55c299d'::uuid), -- x870ep
  ('d08bfa92-8b06-4f27-b1f2-f60414c78bb3'::uuid, '7bfbc724-b960-4c05-8b8a-6c339b6fd309'::uuid), -- a6400
  ('ebc5b896-928a-4d14-92e8-bbc89d140877'::uuid, '8a2689ae-e528-487c-a455-59aeb3ccafce'::uuid), -- b850pro
  ('e397353b-cd56-4bfa-a9f9-5e5e07dfb150'::uuid, 'b45b092b-a66a-4019-ae9e-cb5e3383a6a9'::uuid), -- b850mk
  ('f7974e5f-2d35-422d-b8af-7aac611e401c'::uuid, 'c395e077-afe7-416e-bcac-f4b06a80950d'::uuid); -- b850f
create table if not exists archive.join_same_colour_twins_20261216 as
  select p.id, p.canonical_id, j.dst from public.products p join j on p.id = j.src or p.canonical_id = j.src;
update public.products p set canonical_id = j.dst from j
  where (p.id = j.src and p.canonical_id is null) or p.canonical_id = j.src;
commit;
