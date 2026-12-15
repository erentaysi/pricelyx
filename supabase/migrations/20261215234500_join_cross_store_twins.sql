-- Tek mağazada görünen ürünün başka mağazadan gelen ikiz kartı, en çok mağazası olan karta bağlanır.
-- 15 Aralık 2026: marka + model/stok kodu aynı, mağazalar farklı, renk/cinsiyet/kapasite çelişmeyen 91 grup elle gözden geçirildi.
-- Dışarıda bırakılanlar: ASD09691 (iki farklı kulaklık), FC9332/07 (hediyeli set), GTI321 (farklı laptoplar),
-- XC8057 ("uyumlu" filtre), SX7667100 (tekli/3'lü çorap). Ek olarak Dyson V12 Detect Slim Absolute'un iki kartı.
-- Hiçbir satır silinmez. Yedek: archive.join_cross_store_twins_20261215
begin;
create temp table j(src uuid, dst uuid) on commit drop;
insert into j values
  ('cc06754d-8e5f-4279-b557-a232593a8665'::uuid, '37b0f5db-f165-4ecd-b1e1-6f7f28737412'::uuid), -- A620AMB
  ('4afe6f94-94da-4127-9a76-e20f953d45f2'::uuid, '5fac826c-05be-44e0-a960-bb14e30cf9ea'::uuid), -- AR4075
  ('3f2f839f-b0b1-43ec-9b27-f3ace547c0a4'::uuid, '1ec44231-58a4-40b1-978e-e148cba35fc4'::uuid), -- BBS712XTR
  ('d2d7d347-c662-48f7-a3da-14787f3e830f'::uuid, '5f1c754d-9722-4071-a6c6-8e35c8ede0c1'::uuid), -- DH2987001
  ('2fc95d10-f23e-4d41-922d-973723de25b8'::uuid, '3a311eb9-1e09-4c1a-9ba8-383db76e2060'::uuid), -- DR1352463
  ('a38edded-cebe-48d3-abfb-8444ef3d9c2c'::uuid, '7a470438-6979-4d6e-85b1-650f35fc8b6c'::uuid), -- DX2038010
  ('a0a0d449-072f-46a3-8ccd-35c92d33d921'::uuid, '28b45fae-a94b-4f26-a440-be35342697ce'::uuid), -- DYSON V12 ABSOLUTE
  ('b55b57ce-4bf7-4b27-a1a9-bbe8ad9bc8b7'::uuid, '2c39bb25-7eb3-4358-9f42-391204977806'::uuid), -- EQYJV04118NGR0
  ('de2e4bda-61de-4580-8449-882183d0ef77'::uuid, '9a32641d-0e04-4ece-85c2-9d1ea71ba2a6'::uuid), -- EQYJV04217BLC2
  ('178a6c27-084c-4410-b0b5-881c33bebb5e'::uuid, '86552692-a931-4663-ba1e-04913e191083'::uuid), -- EQYZT08182WBB0
  ('bbc77158-cdab-485a-b38b-4dc8f3af1e36'::uuid, '85cd0f9a-fb01-419e-af4e-6fbecf4e7e72'::uuid), -- FD2995010
  ('fa92095e-519f-486a-a9f2-3f84644e6242'::uuid, 'a9bef35b-c45e-4402-ad0d-bad3c4611b22'::uuid), -- FN3787063
  ('5f5c9abd-1b94-4de0-aff6-60b1c7a8d5ae'::uuid, '6e299027-7d06-4429-9a9c-96d9134745bf'::uuid), -- FN3801063
  ('d425a544-c0bd-47fb-aff1-cae02d445b97'::uuid, '0732f9da-352d-478c-b83b-c8d8108f104d'::uuid), -- HQ2315
  ('730411a6-b1bf-41f1-a7ce-aa736d84fa92'::uuid, '1a983d20-ab6f-425f-b233-1df105a2778a'::uuid), -- HQ7360
  ('b8a839b0-c728-43d3-a745-5f0b9ce8f549'::uuid, 'c5356eda-8e36-4eed-a4d2-ffe66605c51e'::uuid), -- HQ7901101
  ('7e4e42d6-214c-4c23-8bd4-80aabcc06536'::uuid, 'a54b4fe1-51f4-4b52-9b93-db3d3b3386cb'::uuid), -- ID0895
  ('8401263e-00ae-4823-ae64-8ab5bdbd0d90'::uuid, 'd6f2ef7e-5bdb-401f-9895-ee086df3dc00'::uuid), -- ID6278
  ('c0262eb7-6997-4579-8bf2-861783644d2f'::uuid, 'f9e50b4c-3f1d-4ffc-86ae-23f1ba70f19a'::uuid), -- ID6285
  ('d2976a7e-daaa-4707-9417-cd5f4c9b15cc'::uuid, '88e802c5-4186-437d-8ad6-43c814342a34'::uuid), -- IF1401
  ('cbe3e507-d385-4603-8bc8-ed2b8dc404f8'::uuid, '8673beb5-3933-47de-a5c8-58a25c61ac25'::uuid), -- IF1406
  ('3d1dcfd8-ceb5-451b-9337-c08dc2e037eb'::uuid, '87b305de-23b0-43d6-92ef-d97fee3c6fb7'::uuid), -- IF1661
  ('1d6713d3-f23e-4e33-8700-481a1835d0df'::uuid, 'c960ac59-5541-40f4-8aa5-3d73743771d0'::uuid), -- IF2628100
  ('1aad1dab-14e1-4dcc-92c4-69c4cab0999c'::uuid, 'ff7bd1d0-ba09-4e76-ba2e-d438000ff76a'::uuid), -- IH2874
  ('6e9e3800-3192-43ed-96a7-bcb9d112e1b4'::uuid, '2419332a-6cef-4d2d-8761-dfc7ed335170'::uuid), -- IH4278
  ('a095601d-bc92-425f-b2f6-5d5162684bf2'::uuid, '03147d17-2bca-4b1e-8836-fd8e5f892111'::uuid), -- IH5466
  ('5d1ea15d-ba1b-47f8-8901-2ca821fa6203'::uuid, '43a286ce-6b89-4fde-8fa2-6c28173c2894'::uuid), -- IH6008
  ('be26eb51-3a8b-4db2-bbf9-a581d6072522'::uuid, '6e5670d3-3ad5-4a18-bbc4-d84465aeaf34'::uuid), -- IH9527
  ('526c5c71-f117-4e4e-9807-26ce903ad935'::uuid, '1a4b26cb-e05b-4111-8436-466c99663cd1'::uuid), -- IH9794
  ('4a99e223-2b9b-4204-8dd8-4c4a33c92e52'::uuid, '01ce44b6-2f4c-4da8-b773-4b1df832f370'::uuid), -- IH9812
  ('cdffdd8f-7f48-4b2b-8aee-48c6ac25a73e'::uuid, '79f17eff-37bf-4df8-bbb5-72f26da5182f'::uuid), -- IH9995
  ('64200d83-b377-485c-b248-c82cb36608b9'::uuid, '625096ef-afd5-4ff4-94b6-79dd7cdb9f68'::uuid), -- IM5130601
  ('413440f5-d17e-4390-9a66-0c1def35bf06'::uuid, 'b134fc8f-0327-4d0d-a97a-9bc8d8cdca58'::uuid), -- IM7046010
  ('c0538e0d-82ca-44d0-b551-ea11149089b3'::uuid, '21ccced2-bb8e-480e-a77c-4529f1d0d427'::uuid), -- IM8497063
  ('f2725b0c-eb20-4680-a2a8-d93b827f32a3'::uuid, '4e730373-fa32-4f42-8aac-12df3082ff85'::uuid), -- IM8499001
  ('e5cab9b4-c0d6-4185-98e8-bf186b86bd4a'::uuid, '9e749081-35eb-43f1-9371-06c9513539f6'::uuid), -- IM8499259
  ('a555f303-298c-4318-ab42-629c5c7b6aa9'::uuid, 'dc5df1fd-c1cd-4840-9442-8063ed786773'::uuid), -- IR5118001
  ('baf2e996-a80a-413e-a84a-ba1a2c1a7eff'::uuid, '3f08108a-ac6a-4d33-bf44-ae34fc70909f'::uuid), -- JH6847
  ('79fab7ca-57b6-4e7c-a321-6c950044fc1c'::uuid, 'ebe47827-f80d-4da9-8e29-f9b0ab817696'::uuid), -- JH6911
  ('3b2aef36-c1b2-41bb-9b8d-34a39c75a0a2'::uuid, 'ebe47827-f80d-4da9-8e29-f9b0ab817696'::uuid), -- JH6911
  ('34145efc-8206-4899-8eed-d3862bff330f'::uuid, '47b05a42-c108-4a02-8be0-cc443b6ab74e'::uuid), -- JH8847
  ('1800e0b8-43ee-41d4-abf1-cf42c9d40f66'::uuid, '60b4705e-e79b-4b09-895c-e5c48cd08d2c'::uuid), -- JI4541
  ('4457080a-f315-4610-bd02-d22ab37f930c'::uuid, '2b018b08-843f-4173-aa24-da2795762d81'::uuid), -- JP6278
  ('f77395eb-b69d-4e82-b763-7837a0d4c1c6'::uuid, 'ba1c411c-ec44-465e-b053-ee5d912c9c2d'::uuid), -- JP6524
  ('d56b1556-86bd-450b-88cd-9ee92f52a6a7'::uuid, 'ba1c411c-ec44-465e-b053-ee5d912c9c2d'::uuid), -- JP6524
  ('7966dcf3-4f74-454f-ae70-ef59046ce876'::uuid, '04e3dbe8-da41-44aa-8e26-75c242e40fb5'::uuid), -- JP6525
  ('1d9bfa97-df1f-47d5-8226-b6bc222768d3'::uuid, '9eace865-cb92-45e5-bfb3-453935e6152c'::uuid), -- JP7536
  ('6b27df48-f035-4f0e-84a5-855ea754c73d'::uuid, '7b807c8e-1183-44f8-9c3f-686958221748'::uuid), -- JP7629
  ('59f2e9af-305e-4b83-a551-4696a64c9e7a'::uuid, 'ed28ca2c-babe-4c9e-8ce4-52be05ae8977'::uuid), -- JP8275
  ('3f4da3da-76fb-42bc-817a-70f20727d521'::uuid, 'bc578c1e-d198-4f03-a714-539eb930d27d'::uuid), -- JP9771
  ('82861740-ccb5-494f-bbce-4b6dfc3e399f'::uuid, 'fcacb2b9-b9ba-4c58-a10c-d682bc091a8f'::uuid), -- JQ2210
  ('bc4fcfa9-0232-450a-98e9-550655ffb1d4'::uuid, '54c62143-d480-4801-a5a6-c19d735f2da9'::uuid), -- JQ2225
  ('c0e954b6-26b2-4cad-b6d2-185215b71307'::uuid, 'ae645eca-cc7d-47e0-9370-238052ad6a71'::uuid), -- JQ5482
  ('86ee0634-a822-4c5e-ae72-088593c9d008'::uuid, '2fbd3a49-2f5e-44bb-a1e9-5baed01ad7ed'::uuid), -- JQ9401
  ('1ae8fc87-5de2-4e99-bb98-5b9675e9ea9b'::uuid, 'f0ba8134-65b1-4352-9809-8762d9ae24c9'::uuid), -- JR3101
  ('26debd83-7049-4d68-a665-92d58995152a'::uuid, 'e9f7a1b9-1236-445f-9f26-279c85e655a8'::uuid), -- JR5911
  ('f4cb6b5b-b2d5-44f8-9f78-bb02c69837bf'::uuid, '99f9087e-d358-400d-98ed-9319e3640865'::uuid), -- JR7151
  ('060f632f-c451-469c-91e4-16389de4d82b'::uuid, 'ac72f2c1-bfc7-4906-969f-c4ba43cc3878'::uuid), -- JR7228
  ('02c02a21-b57b-415e-9a2e-1f4105152db3'::uuid, 'bb80f7e1-bd56-40d1-8f9c-fc268da781ff'::uuid), -- JR9819
  ('82fbf704-9b42-4227-a240-21c25fcc355b'::uuid, '8cad0321-83cf-49bf-8b81-a55b2141ee2d'::uuid), -- JW1530
  ('27353015-3947-41d6-806c-5e36575f1cd4'::uuid, '8f576a33-741b-4c4c-80e3-0ba9a68484cb'::uuid), -- KB2502
  ('56eb38d7-4081-421a-a838-448af31d944c'::uuid, '48eee4bb-46f9-4dca-a51d-74b1614f1298'::uuid), -- KCC4317
  ('feb61a97-e7a3-4778-864f-bd1fe61eda66'::uuid, 'b818b4e4-efbc-42e8-b5e7-2079b2b5456e'::uuid), -- KE9764
  ('238c9894-01e0-4407-b66a-14c5c5dfd527'::uuid, '909aba10-30ce-49b7-9621-2addfab006e8'::uuid), -- KJ8939
  ('187211f7-0b21-4f2b-b5b5-cb840ba2fff0'::uuid, '2675da7f-0f3d-4775-b009-889ed2be7374'::uuid), -- KQ6741
  ('f018ca67-f8c8-466c-984e-f22fc65859e1'::uuid, 'acfc95e3-d395-4415-a536-1431198527f5'::uuid), -- KS2760
  ('f02b0d47-7d82-4549-9eaf-1f93cce4f026'::uuid, '36556a54-9d48-4cfb-8d8f-bd2eaf770024'::uuid), -- KV9015
  ('8baddc1c-a94b-4dba-a1fa-c737661a1375'::uuid, '4d3536cf-f340-458e-a223-41db4d8bd61e'::uuid), -- KVC4040BLF
  ('0e735469-8747-4481-b00b-09292b50a4a0'::uuid, 'c09be2e0-45cf-4b80-b47f-3e65a54f2cec'::uuid), -- L45447500
  ('cecdec54-e4a3-47d6-8f49-6a13638c23b5'::uuid, '9c164060-a985-4fd8-8104-98e16650bfbc'::uuid), -- L47153600
  ('771e895c-b136-4bb4-97d4-6676a1948631'::uuid, 'c041be88-b74c-4333-a6b3-92ca5d98f187'::uuid), -- L47270100
  ('cfbc919c-823b-4f33-937a-671337edeb30'::uuid, '4567323f-8d56-4eb7-9a34-b0a7a4b5f82b'::uuid), -- L47448300
  ('76fb1d26-b348-4901-9467-9a8be6aac93a'::uuid, '1378731c-f84f-4b48-892f-303f3dbed2f8'::uuid), -- L47693900
  ('8661193e-0874-4d4a-8852-b02574a3f788'::uuid, '2cdf3c92-e071-4348-9f9b-844f676915ab'::uuid), -- L47742600
  ('aaa52b91-3856-4b64-bece-d54f73d38784'::uuid, '328f2c38-cfda-4044-a475-8380f5861842'::uuid), -- L47744700
  ('b72e74a6-5cd9-4da9-9f8a-4b50b8d0754f'::uuid, '0c33cbc2-5457-41ce-9fd3-6b981e30a6ac'::uuid), -- L47963800
  ('a1054c92-2f8a-4c1d-9f1c-53c930f9cc73'::uuid, '6e7dbceb-4d96-4ea1-ba02-1336e07f0447'::uuid), -- L49143700
  ('8456c6e0-7789-4133-9cc1-c71a08973c2e'::uuid, '60b37797-80de-4f6e-b096-5a7b953d8671'::uuid), -- L49300300
  ('705fd3c1-9124-4b2f-b377-4d318aeb2251'::uuid, 'f43eabcc-356d-4040-8df8-e1e2722f1cf7'::uuid), -- MB166CR
  ('e42ffa36-5ace-4e2e-a95b-3961b14f20e2'::uuid, '2db9f710-ead0-453e-969b-9a38e5b0b767'::uuid), -- MCC807
  ('a0415e62-2aad-4953-a03f-d948ef6ad9a1'::uuid, '6169e84c-04c3-4edd-80d9-8d75be67b836'::uuid), -- MCE1206
  ('0f6a9b1b-bcae-4981-9af3-f8c52f6d76c5'::uuid, 'd28780a4-f9b2-4ebf-9ba5-7fe2ee0804c2'::uuid), -- MCE1403
  ('8a9d00a2-695f-4db5-b60c-e1b28f78c7e0'::uuid, '219ef485-9672-42cc-a42f-d4eb90a8f563'::uuid), -- MH2300
  ('d6f051b1-92e1-44cd-bd9a-a117127c9ece'::uuid, '18874189-28fd-4f44-bb36-515dd9eb45a7'::uuid), -- ML565BLK
  ('ab515a9c-c243-48d5-9e1f-e3f79d98663a'::uuid, '89366849-bafc-4f51-b5ff-a99953fb3323'::uuid), -- TAT2236PK/00
  ('75948fae-d6d8-4bec-80f6-36c1dd1dea62'::uuid, '051a2630-b0e1-4a55-a784-a0a0e8c5c95a'::uuid), -- VG259QM5A
  ('1cc2490e-9960-43c4-a9d9-37be23508c65'::uuid, '4f2a7851-1bd3-4033-97f0-f867e17b461a'::uuid), -- VG4252L
  ('e4c57f83-f402-42f6-af84-288a78bbeb51'::uuid, 'ed60c664-c00e-4208-8ac4-f43210358f05'::uuid), -- VN000D49YB21
  ('3b143e7a-38c5-4a8a-ab61-352918f58ee3'::uuid, 'e2c60871-63ef-42dd-8436-f2b81466bd6a'::uuid), -- VN000D7QB9M1
  ('3e93c499-9612-4b05-86c1-3b1a66ee27ac'::uuid, 'a82d0855-855a-4bfa-83bf-154a5f5d2f14'::uuid), -- VN000D7QKOU1
  ('127d57cd-6859-4546-b80a-1f942be5788a'::uuid, '0947aae3-0959-45d4-a80a-aa3ebf46bdc6'::uuid), -- VN000DC4BA21
  ('8dd4f466-1064-406e-8a18-6168056eab6f'::uuid, '3d02ae52-0257-43a5-9570-a552e42b56e8'::uuid), -- VN000VA3WWW1
  ('fc8999a6-2b3f-47c3-9b81-983ad76481cc'::uuid, 'c19d701a-6c52-4fcc-ace5-d2fbb5c86c35'::uuid), -- VN000Y7HBA21
  ('badcb49f-0b24-4810-9953-e8515187af1e'::uuid, '2ba14a9d-2639-40c9-a35b-a9070a6aa05c'::uuid); -- WH1000XM6
create table if not exists archive.join_cross_store_twins_20261215 as
  select p.id, p.canonical_id, j.dst from public.products p join j on p.id = j.src or p.canonical_id = j.src;
update public.products p set canonical_id = j.dst from j
  where (p.id = j.src and p.canonical_id is null) or p.canonical_id = j.src;
commit;
