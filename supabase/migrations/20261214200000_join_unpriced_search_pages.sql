-- Google'da görünen ama fiyatı olmayan 30 kart, aynı ürünün fiyatlı kartına bağlanır (eski sayfa oraya yönlenir).
-- Eşleşmeler 14 Aralık 2026'da elle kontrol edildi. Hiçbir satır silinmez. Yedek: archive.join_unpriced_20261214
begin;
create temp table j(src uuid, dst uuid) on commit drop;
insert into j values
  ('e8fe4c02-138d-4b2e-9c92-ea2e998635a6'::uuid, 'c6f47469-ea84-468d-8354-b614f08f406c'::uuid),
  ('48f63ac0-2a14-45c6-a09c-f4bd1b7d9794'::uuid, '0d19481e-0d26-4b6f-8523-70c8a0c3bdb5'::uuid),
  ('3b60aee9-ee31-4dba-97e3-da3a81bdf14e'::uuid, '15cb379c-5011-4e84-93de-00f9710812e8'::uuid),
  ('c7b3ce67-0c5e-451c-a6e0-2ce92f487978'::uuid, '21591485-f84e-4786-9e91-3a1b0b07999a'::uuid),
  ('fbc4d42a-a561-4942-adec-1d35f5b44c9e'::uuid, '0d19481e-0d26-4b6f-8523-70c8a0c3bdb5'::uuid),
  ('b716aaed-c258-466e-8bef-c3ef47f26a1c'::uuid, '24f033f9-9f4f-4f03-9922-24d366c90a64'::uuid),
  ('19e9e16e-1009-44fb-8316-faa1b8f6565a'::uuid, '17fc71ae-ee6d-4896-b7d0-bb799be61d15'::uuid),
  ('432ac376-f4f1-42b8-bbdf-b44e289b7f82'::uuid, '10c82223-0fef-48b5-a9b5-1636670e2661'::uuid),
  ('45183160-1b0b-44cb-b5af-eaf79d21d5b8'::uuid, '89efb58c-919e-427e-9fdf-4768b22825f9'::uuid),
  ('3452b746-33aa-41ff-8818-689e9bc5f423'::uuid, '0d19481e-0d26-4b6f-8523-70c8a0c3bdb5'::uuid),
  ('553940e7-bee4-4b61-9943-6b2eb6b85a17'::uuid, 'd2703360-0b68-4016-9d1d-bec2a57ea82e'::uuid),
  ('8853a16c-32dc-4eaf-92ea-eee6e1fa0b57'::uuid, '52eabbf2-14a1-428b-a74c-aca8042a0867'::uuid),
  ('77ce00d9-1d7d-4e55-b050-fa822e084334'::uuid, 'cd7bb2e8-b2e9-469c-9eec-084978f29dff'::uuid),
  ('8b7a68cb-1d7e-4474-88e3-e0673e611ce2'::uuid, '720596dd-fcfb-40ef-b875-e0a7efc82a98'::uuid),
  ('cb77ff8d-594d-47de-8286-f7ca574549e1'::uuid, '12898cf9-e67e-49e5-b66d-c7aa2b800673'::uuid),
  ('2f6f061a-6eed-4e36-a52e-b4b56b5d95d0'::uuid, 'b006b499-2b96-44c6-a2c4-45e2eae03963'::uuid),
  ('7e202686-c1e1-4a64-9ff6-63ac520a4c8b'::uuid, 'a941c175-061d-40ed-8c59-fbeb309839ff'::uuid),
  ('3aceab10-9bf8-4d6f-818f-1b6557d6b5e9'::uuid, '7b3a3e3c-b9ba-4724-9b62-58b0857294d8'::uuid),
  ('a952f665-af8a-49bb-9be3-8e9e85c2bef7'::uuid, 'cf94ae22-a83f-436c-a660-bb929f1ba0f2'::uuid),
  ('84d14cf7-8df7-498b-bcfc-c23e27743bb4'::uuid, '37cdf17c-550e-46f2-aa09-58c8c3dc1c59'::uuid),
  ('206f451d-bc05-43ea-9f2b-5d71e6c0180d'::uuid, '1aa3942b-5464-4e7b-a6e9-d387cbee943a'::uuid),
  ('d0508945-de4b-4684-9236-c22e9567e6f4'::uuid, '1aa3942b-5464-4e7b-a6e9-d387cbee943a'::uuid),
  ('222d2a99-5882-47b1-9db7-6e2f4f79e117'::uuid, 'd1477adb-10a9-45ab-8679-1181d21cfe14'::uuid),
  ('238d9eb7-6f14-44cd-8724-780b6a447165'::uuid, '9b2d9bda-b572-487b-8298-d3319ae091df'::uuid),
  ('5c851b8b-0957-48ce-8525-bca9c58a936d'::uuid, '0366585c-543b-42e6-8bc4-8c4e508af442'::uuid),
  ('7a3f99ba-8cb0-4e98-9595-ed1e1f35e281'::uuid, 'e083bcbc-a2a9-4226-8686-e7c769a7dcca'::uuid),
  ('cf288309-d59b-4b33-a86f-024b4fd653a0'::uuid, 'a1305461-859c-4641-95fb-7341a7fe8237'::uuid),
  ('3b6fc98f-4982-4009-847e-5f568a008d96'::uuid, '5a5344f3-8e62-4062-8aaf-385aea148936'::uuid),
  ('89353970-0c9d-48e0-b251-9cde348d7aa4'::uuid, '270f49db-7fa7-4ed9-a7d8-5ccf6bc53187'::uuid),
  ('ed4a6fea-ce40-4d0d-856c-3f4e64b5f997'::uuid, 'e083bcbc-a2a9-4226-8686-e7c769a7dcca'::uuid);
create table if not exists archive.join_unpriced_20261214 as
  select p.id, p.canonical_id, j.dst from public.products p join j on p.id = j.src or p.canonical_id = j.src;
update public.products p set canonical_id = j.dst from j
  where (p.id = j.src and p.canonical_id is null) or p.canonical_id = j.src;
commit;
