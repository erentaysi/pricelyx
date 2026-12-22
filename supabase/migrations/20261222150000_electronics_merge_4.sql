-- Elektronikte mağazalar arası birleştirme, 4. tur (22 Aralık 2026): aynı marka + birebir aynı başlık ya da elle seçilmiş tam model kodu.
-- 80 grup okundu; belleği/diski/işletim sistemi farklı olanlar ve fiyatı 2 kattan fazla ayrılanlar dışarıda. Hiçbir satır silinmez.
-- Yedek: archive.mcm4_20261222_*; geri alma: docs/sql/20261222_electronics_merge_4_rollback.sql
create table archive.mcm4_20261222_map (dup_id uuid primary key, keep_id uuid not null);
insert into archive.mcm4_20261222_map (dup_id, keep_id) values
('95337962-e94f-4547-b4de-935b9ad760d8','05c1326f-2327-472c-be70-318ef040adab'),
('0a3cdd9e-17d4-4104-adf1-13b0db89319d','221e7412-d5bb-4c51-b047-96252759c9cc'),
('bde6141a-9f6c-438b-a231-bb508aa01a1c','0ba31394-a0c4-4242-a648-686007cb9740'),
('0c74764d-4982-4192-aec5-fb68e43b19f1','7dd98dc4-2b48-4d33-88b7-08698f07b562'),
('b9e2544a-1b47-4c8e-bad4-3020a333ee77','47f097d2-1371-4357-b6f4-daf1340508f7'),
('c6412053-809f-460c-ac24-6df670a537ee','57f12978-67d2-4dea-86e5-b5de6bd945e5'),
('bf966893-13c1-4db8-a692-4cb04a3f07fd','038debe4-4160-4327-aa50-a615bfd2af0f'),
('04e1b816-f651-47fc-88fc-dd2f41d25cea','7978e793-def6-4bb9-ac84-f8ca143d17c7'),
('5af7857d-076d-4227-a816-5f9c3514e349','054dd0b0-1446-496e-a57e-040dfbf22ce0'),
('1373413c-855b-430d-bea5-855cb70d24ae','0578c4f4-2515-4873-abae-0359e02bcccc'),
('d8e4e00a-7916-4cff-8797-92ac945699e7','0781e0dc-439b-470b-b5f7-1bb793746256'),
('35246dc9-0447-47ef-9384-5e4ccd807557','0dadbf12-d91d-40f7-8939-449b2ad97578'),
('bb3ccf7e-8207-481e-91d2-6e802443c868','0db2705d-bd4c-4a03-9646-4c3ecf7e267e'),
('8277bb61-23cf-485c-be98-3ee516c1935d','0ed60259-a7b1-4bdd-b733-7c5bcc8004a5'),
('11243274-a149-45ec-a4ad-c458fc8372fd','df03bdf0-8273-450d-84ea-0ca6a524980e'),
('f708bf65-e41c-4461-94ae-830e9533abef','1437efb8-70ed-489f-a634-599db8ade4fa'),
('1eadab8a-522b-4c41-8974-ea53f00c2148','3bfee1e3-d25c-41d6-973a-bf3f5f8eeec4'),
('1fe7a155-8b00-4198-9a0d-560b4ad1f85c','5b2ad056-7b18-435f-ae19-2570b3ee295a'),
('c11c533a-ac87-41d7-af82-422ce7b601b1','214f5039-4743-49ce-af08-dea4d9bb23f9'),
('dc1b8494-fa52-4c17-90e5-4ff18a5f9bb8','21d7c539-6c78-479c-9e6d-da709b4c0a7b'),
('2335d68a-9540-47b2-8eb0-c4c262377489','503a7969-30ee-4b45-86c8-ac7afaac182f'),
('25cb4839-103c-4488-8c3a-5175efaf651e','688c8aa3-4de4-4455-b487-0c1f4e5f68d8'),
('29db6f0b-a10c-450c-a92c-aa62aeb4838f','f6be2625-929d-47d4-b738-c9cdb92f17a4'),
('2f5c56a3-c5af-425b-85e1-b03aaacb3fb8','f6e555bc-3910-467a-986e-ffb1f712338d'),
('aca34b8a-d58b-44f8-85bc-47e5e145bade','32da38d0-f577-4bd6-b53e-016eb6706541'),
('df350473-dd9b-4d10-82e2-4ab9578c185e','3516ab8a-3af1-4595-be20-a856fd480835'),
('38be5975-a1de-4aa2-abc4-bc81a091a1a9','e6cf9dc4-a2fd-463e-b351-7b6b33fce429'),
('61a1300f-360a-4cc9-8d7a-2eb84bc4f09f','3a0b8b4e-509b-41bb-80d1-5e4629c39dc0'),
('d15f5029-6a8d-43d8-8bdb-166a83c8abc0','3b5ffb52-482a-4039-8edd-69e26ba22ed3'),
('47f36532-313c-474f-8f05-e7d7215bdc3b','7b2e24d7-dfa9-4f48-928e-f02779ca98b4'),
('e3c1ac33-5341-47aa-a2e6-78a421c1aefe','4e4f8493-dca4-498d-84e5-8d4786019e19'),
('50fef215-2baf-460f-acc1-9ee4727028fa','a0af66c0-b3e9-4d04-8576-916052ceb14e'),
('56037d82-7809-427f-85c5-cd2eace85103','fdfbace2-b3be-4451-846e-fc9de16647f0'),
('562b8bae-dbe2-44f7-8990-d4ebfae39195','aba64053-d839-403c-be4c-410240ea8083'),
('5cb80c43-684d-4be6-be2f-4e6922adeb49','7e756bb4-e129-4e21-a88a-2eb0cb9eeb44'),
('a76630d7-40ae-4c89-b96f-395cad759b8b','5cd78954-d7a7-4897-8087-f2e0ffe1df14'),
('8ddd37ee-a40e-4055-8500-e94466d08763','5eb9b500-446f-4284-b903-0c31da7649dd'),
('7c2a99c0-5875-4241-83fb-d0b0bb66f5a3','f9d09f17-d0f0-498a-b7a1-884271be97d1'),
('ec8d4b67-a0aa-4d74-97c8-76bbc263432f','83a53deb-4989-4df4-92ff-c5667a719c8c'),
('9a1e039e-908b-43bf-9817-34d587481182','8601050e-a455-4a75-99be-aaa146961f28'),
('9e82dca7-4ea8-4330-9184-74ff62a2f766','91ac48ac-689e-480d-8ba8-ba601dfbd11f'),
('93971bf6-29c7-4c18-9eae-cf5d0f20dcbc','91f59edc-279b-435a-ac07-15c330111e5a'),
('935bad62-07e2-4a13-b02e-38e2da3558e7','bb9400c0-0330-4738-b5d8-d20d45b23ea4'),
('d259e495-3203-4a63-a7b0-b37b8bd7912e','94bafe33-4fb2-4333-b55b-32f92c1bd6c5'),
('95cedc5f-20e9-4d3e-b4b9-328f24cec786','f111b009-d56a-4c4c-83a1-31030bccc073'),
('9e24dc31-759a-48e3-a11b-48a2edb2336a','a0bac299-9be9-4de4-8672-1d8435cfdc7d'),
('efba7c8c-b35b-4458-a179-427c0002cb99','9f7b66e8-8b9c-4954-885f-d247f0bfb75d'),
('e92b2c1f-ba26-4c8b-9e7e-149702f882cd','220a8dd6-aef4-43de-b4ce-7e616110a928'),
('bf3c29b5-4ffc-456e-abab-542155769429','3571c0d9-414d-4fcc-8bb9-4fe38ee5f5e4'),
('838203b0-e648-4448-8cc2-09389e0b10e7','cd09bbad-7f42-45e8-8c9e-173ea9bc7458'),
('8aaeb6a1-4a4a-4351-946a-e6497632ab43','eb3c5c2d-f0ca-447b-ae49-6a2d3488adbb'),
('8fe6767e-e946-4189-9fec-96af4b3c85c5','9a213da8-34b1-42b3-b80f-c4b75b05bf98'),
('06dec962-69d5-4723-9675-666184dd42a5','caf82a76-7239-49dc-b32b-7be7a9c8b920'),
('213edf31-98c2-4315-9375-4d81c6ebf47a','7e0af670-b117-4d38-ba61-2df9218167ce'),
('23095c23-70f6-466f-bf82-0c284e31d0a2','82b45c69-27e6-417c-942e-c1d163ef119c'),
('5a76a6c5-b81c-49bf-a236-2ac17f6b88fa','2f9e8a3b-021d-454c-b14f-6b4cb83d5f72'),
('1438c41b-6ab3-4017-ac91-aa523806cf5e','7fddf7d0-f9e0-4117-a2b4-56c3b1fc67f8'),
('21545e71-9590-4765-a1ee-60cf8bfc8398','dda38b54-4b09-475d-b18d-b1f600436bce'),
('5bda7c33-53f3-4906-aca1-e3c7f767c0ab','f4d88ec1-8a43-494b-9d34-3d92e2514fe7'),
('a8473e9e-9f3b-46fb-a5a7-9cae76e9235a','b30e8fa1-87a2-4d5c-b58f-44538dc97eb0'),
('b86ae128-534e-4ebe-a426-31281c99f3e2','e6e16e1e-0003-4985-901c-93865c722751'),
('bed4c737-75da-4e98-a491-387bc0adcf09','c450872e-f9b3-4769-92e3-d6e365c25681'),
('c203ce36-239a-4a8e-96dd-5319d6b73025','eb21549f-cc84-44f0-9200-f49e1cc9fa91'),
('fb6273ad-02d7-471a-8aa7-2afe49a933e0','c3a26cb8-1a20-4dff-863e-172fadd1d454'),
('ee30fe59-d4a3-4cbb-8538-70fac1519d12','cff69be8-20a2-4f4c-8ca1-acbb98c59de8'),
('d68b91dd-8bef-4191-a5bf-6505a760a18c','d9254d00-a587-4ddf-8bc3-c69ebc5b9597'),
('d8f639f3-29e9-4311-8cf8-19418616f02e','dbfe93f2-6240-431b-9b0b-8bd12eb2c0ae'),
('f71be094-484a-496d-a42b-8de4b97c5a37','da129133-94b2-4e69-ac88-0347e43bb0e5'),
('e468523b-445d-41de-a7c4-6631a826756c','f54543a5-7389-4632-8afa-763a9113161f'),
('f9409f20-085d-466c-a57d-01bf3ff05c3a','f1d3c501-c808-454b-a44b-79b55888a7ec'),
('3fb62c85-4dcf-445d-afa7-0d09bfce4a8c','6a8f9e50-e1ef-4512-9d2d-4eb09ac581ee'),
('50baa775-4393-4cee-bd57-eee09a541c5b','ca4171a2-4626-4f0d-9188-bdfff03394d3'),
('3b7802b6-0e49-48bf-821b-3e7e433b4b6e','aacca1af-82e0-4e0b-abaf-fcd8a70fce0f'),
('41001834-a7a1-4dce-a086-a9ab60417998','6fef3002-155b-4a5a-bc25-daed599e175a'),
('4add0001-6d7e-4fad-9bb0-acfd2438eff8','eae07080-a0c6-4f05-860e-b862818f6b94'),
('bc64ea19-191f-4e98-afbf-e49fdabfe18d','c5c5bb97-f37f-49e2-bd80-dc78842cb252'),
('f6eee792-d7b5-4bd0-be6d-107817b9bd30','e155fe40-4831-4b5b-be4b-6e2ab057834d'),
('5c475546-4299-4ae8-ad29-41fb9e751764','5b79ef04-d5a9-400c-bdae-d1e6b0fc49b5'),
('9fea4566-d1a9-47b7-8391-51e71d3e6ac8','6d5a7289-fb7c-438c-954e-1c9f609fcb40'),
('fd38ef1a-c485-4e8e-93e4-b97cad6f520a','748fe55a-8ddf-4579-bfc9-5b0bf9b27950');
create table archive.mcm4_20261222_products_bak as select id, canonical_id from public.products
  where id in (select dup_id from archive.mcm4_20261222_map) or canonical_id in (select dup_id from archive.mcm4_20261222_map);
create table archive.mcm4_20261222_prices_bak as select * from public.product_prices where product_id in (select dup_id from archive.mcm4_20261222_map);
create table archive.mcm4_20261222_move as select id, keep_id, vendor_id, dup_id from (
  select pp.id, m.keep_id, pp.vendor_id, m.dup_id,
         row_number() over (partition by m.keep_id, pp.vendor_id order by (pp.product_url <> '') desc, pp.last_updated_at desc nulls last) rn
  from public.product_prices pp join archive.mcm4_20261222_map m on m.dup_id = pp.product_id
  where not exists (select 1 from public.product_prices k where k.product_id = m.keep_id and k.vendor_id = pp.vendor_id)) x where rn = 1;
create table archive.mcm4_20261222_history_moved as select h.id, h.product_id from public.price_history h
  join archive.mcm4_20261222_move mv on mv.dup_id = h.product_id and mv.vendor_id = h.vendor_id;
update public.product_prices pp set product_id = mv.keep_id from archive.mcm4_20261222_move mv where pp.id = mv.id;
update public.price_history h set product_id = mv.keep_id from archive.mcm4_20261222_move mv where h.product_id = mv.dup_id and h.vendor_id = mv.vendor_id;
update public.product_prices set product_url = '', affiliate_url = null
  where product_id in (select dup_id from archive.mcm4_20261222_map) and product_url <> '';
update public.products p set canonical_id = m.keep_id from archive.mcm4_20261222_map m where p.canonical_id = m.dup_id;
update public.products p set canonical_id = m.keep_id from archive.mcm4_20261222_map m where p.id = m.dup_id;
select public.refresh_product_offer(id) from (select keep_id id from archive.mcm4_20261222_map union select dup_id from archive.mcm4_20261222_map) z;
