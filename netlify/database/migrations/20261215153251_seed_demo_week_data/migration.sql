-- Seed randomized demo week data for demo@thedailymi.com (2026-12-14 to 2026-12-20).
-- Production deploys apply this migration automatically; data is scoped to user_id = 'demo-user'.

INSERT INTO "habits" ("id", "user_id", "name") VALUES
('bbc32156-50e9-451a-aff8-f523af84afaf', 'demo-user', 'Journal 3 lines'),
('d166541b-d485-4404-a4b4-c45cff287837', 'demo-user', 'Drink 2L water'),
('2c8739da-656e-4a27-9a40-9cd002fc6abe', 'demo-user', 'Morning walk'),
('faff789c-2341-4b1d-aa50-5d35c5111350', 'demo-user', 'Read 20 pages'),
('29b15d18-a521-44bc-b397-73f13fc19bc4', 'demo-user', 'Lights out by 23:00')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "habit_versions" ("id", "habit_id", "effective_from", "weekdays", "archived") VALUES
('305481fb-8540-4582-adca-46d1338bc67c', 'bbc32156-50e9-451a-aff8-f523af84afaf', '2026-12-14', 127, false),
('5d97efd2-292a-4abc-9d48-4f84407c948b', 'd166541b-d485-4404-a4b4-c45cff287837', '2026-12-14', 127, false),
('7854ebb2-93f6-48fd-9834-baf30112dfff', '2c8739da-656e-4a27-9a40-9cd002fc6abe', '2026-12-14', 127, false),
('1c6568b8-a9c6-48ae-ab26-b952c762ff57', 'faff789c-2341-4b1d-aa50-5d35c5111350', '2026-12-14', 47, false),
('f316f8b4-3eb2-43ae-a3cc-48d51dbf16d9', '29b15d18-a521-44bc-b397-73f13fc19bc4', '2026-12-14', 15, false)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "habit_ticks" ("id", "habit_id", "occurrence_date") VALUES
('3e04687e-e8d7-4c7c-92cf-ff82bec53347', 'bbc32156-50e9-451a-aff8-f523af84afaf', '2026-12-14'),
('68a52d80-ee6c-4c79-a689-bb4f5388437a', 'd166541b-d485-4404-a4b4-c45cff287837', '2026-12-15'),
('8e3470e6-533d-4d01-ae0b-28b0dd3c219f', '2c8739da-656e-4a27-9a40-9cd002fc6abe', '2026-12-14'),
('3c340fa3-7961-4b0d-bf9c-ce3afd211e55', '2c8739da-656e-4a27-9a40-9cd002fc6abe', '2026-12-15'),
('8b7ab0bb-4e3e-4c29-87a1-c7a6691d158a', 'faff789c-2341-4b1d-aa50-5d35c5111350', '2026-12-14'),
('ad8f1ed4-c34e-408a-95f7-0ef5a9051fd5', '29b15d18-a521-44bc-b397-73f13fc19bc4', '2026-12-14'),
('70d0d378-f64f-4094-af93-a2c60e49e943', '29b15d18-a521-44bc-b397-73f13fc19bc4', '2026-12-15')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "todos" ("id", "user_id", "day", "title", "note", "completed_at", "created_at", "updated_at") VALUES
('541783e2-1100-4fbb-bd0e-3d2d937a3dc0', 'demo-user', '2026-12-14', 'Update portfolio', null, '2026-12-14T17:15:00+07:00', '2026-12-14T07:00:00+07:00', '2026-12-14T17:15:00+07:00'),
('66530c16-1d4b-4320-8516-d9a7ece0145f', 'demo-user', '2026-12-14', 'Draft project brief', null, '2026-12-14T20:00:00+07:00', '2026-12-14T07:20:00+07:00', '2026-12-14T20:00:00+07:00'),
('67543696-1591-45be-b457-47d87e6e08f1', 'demo-user', '2026-12-14', 'Call mom', null, null, '2026-12-14T08:10:00+07:00', '2026-12-14T08:10:00+07:00'),
('c8e7ef00-20ac-4cfc-b805-bccf7027af28', 'demo-user', '2026-12-15', 'Water the plants', 'Check the link in the email', null, '2026-12-15T08:20:00+07:00', '2026-12-15T08:20:00+07:00'),
('43fc71b5-89f0-4b20-8b84-c97012881e2c', 'demo-user', '2026-12-15', 'Meal prep for tomorrow', 'Quick win', null, '2026-12-15T07:10:00+07:00', '2026-12-15T07:10:00+07:00'),
('1d2315bd-1063-42f9-b48b-c055093bb5b0', 'demo-user', '2026-12-15', 'Follow up with client', null, null, '2026-12-15T08:30:00+07:00', '2026-12-15T08:30:00+07:00'),
('2a9aefba-4290-48b4-8025-b7ec6a4b6132', 'demo-user', '2026-12-15', 'Clean the desk', 'Need about 30 minutes', null, '2026-12-15T08:30:00+07:00', '2026-12-15T08:30:00+07:00'),
('75b36f22-7144-45db-92d9-94aa9bfbc565', 'demo-user', '2026-12-16', 'Buy printer paper', null, null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('4188a797-6503-464c-88c8-1b118fdbbe84', 'demo-user', '2026-12-16', 'Draft project brief', 'Check the link in the email', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('507ea06a-bc3f-4c85-8526-f239970418f7', 'demo-user', '2026-12-16', 'Send birthday card', 'Do after the standup', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('759a486b-aeb0-4c4c-8c47-2d49b2ba652d', 'demo-user', '2026-12-16', 'Finish invoice', null, null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('c57ab8a5-7fe7-4b73-bfa4-8742f2330103', 'demo-user', '2026-12-16', 'Plan the week', null, null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('7e823a6d-dba5-4308-84b0-e775e4e7fec4', 'demo-user', '2026-12-17', 'Send birthday card', 'Do after the standup', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('95dacf9d-4381-4e06-a99f-9b09038a3c8e', 'demo-user', '2026-12-17', 'Prepare dinner', null, null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('158ccb34-18e8-4c31-af23-b3108b6df666', 'demo-user', '2026-12-17', 'Organize photos', 'Ask Maya for details', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('b0e08ab3-ab03-4854-8b5b-14214f6b1a2c', 'demo-user', '2026-12-18', 'Renew gym membership', null, null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('d88983ec-cc48-4f59-b61c-d9981b7afd0b', 'demo-user', '2026-12-18', 'Water the plants', 'Check the link in the email', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('454277b5-cefb-46b3-b835-dccfb4193547', 'demo-user', '2026-12-18', 'Plan the week', 'Need about 30 minutes', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('e2c5b586-a7b8-4bda-b9eb-b41cfb28b858', 'demo-user', '2026-12-19', 'Send birthday card', null, null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('ebd48b0d-b806-40fc-af44-3c7f1958d2da', 'demo-user', '2026-12-19', 'Call mom', 'Need about 30 minutes', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('a7fd661c-180e-438a-a72a-e22ed46a209b', 'demo-user', '2026-12-19', 'Reply to emails', 'Quick win', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('7327173d-909a-43fa-b453-e4062711c47d', 'demo-user', '2026-12-19', 'Buy printer paper', 'Low priority', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('74fad41c-6055-45e6-819a-e232dae9e5b6', 'demo-user', '2026-12-20', 'Backup laptop', null, null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('dfd0b1cb-c217-471e-9aa1-42aeee71e06d', 'demo-user', '2026-12-20', 'Write blog post', 'Nothing urgent', null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z'),
('be30ad5c-15d6-4aa9-bbf3-5c8570f7e71b', 'demo-user', '2026-12-20', 'Review pull requests', null, null, '2026-12-15T08:33:07.629Z', '2026-12-15T08:33:07.629Z')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "events" ("id", "user_id", "source_uid", "title", "is_all_day", "starts_at", "ends_at", "start_date", "end_date", "location", "notes") VALUES
('fbf2d3da-e747-4b1e-b7cb-db015ac5e125', 'demo-user', 'demo-seed-bc69d22f-37a4-4683-96f5-fe58003245db', 'Study session', false, '2026-12-14T09:38:00+07:00', '2026-12-14T03:08:00.000Z', null, null, null, 'Bring laptop and charger'),
('67f2e9b4-99c5-48f0-b34f-e86fe5020a93', 'demo-user', 'demo-seed-41807371-2808-4b56-955c-280b0b220ec5', 'Website audit', false, '2026-12-14T19:00:00+07:00', '2026-12-14T12:45:00.000Z', null, null, 'Online', null),
('6e584ad9-7090-41bb-ad58-af38b422978e', 'demo-user', 'demo-seed-24f98bd7-87af-4b14-9571-f00f73576ed5', 'Project deadline', false, '2026-12-14T18:56:00+07:00', '2026-12-14T12:56:00.000Z', null, null, null, null),
('86cc3702-1886-4806-9b57-070289667aa4', 'demo-user', 'demo-seed-61b95109-f9f1-471b-a16b-8848db8f30c2', 'Dinner with family', false, '2026-12-14T19:12:00+07:00', '2026-12-14T14:12:00.000Z', null, null, 'City park', null),
('8bd2cc75-5d8b-4bc4-86dd-36b09735a9a6', 'demo-user', 'demo-seed-e2779996-37f7-4f8b-aab7-bcbbd42ed0fb', 'Deep work day', true, null, null, '2026-12-14', '2026-12-15', 'Cafe Kopi', 'Prepare slides beforehand'),
('f7f0d890-c8e9-4d60-8cc2-d7d6975f70dd', 'demo-user', 'demo-seed-828aee9b-60be-4075-8bc7-a5d83db6c742', 'Sprint planning', false, '2026-12-15T09:31:00+07:00', '2026-12-15T04:01:00.000Z', null, null, 'Community gym', null),
('dfae8306-e469-4695-92dc-a1c737fc6477', 'demo-user', 'demo-seed-a7fbbbaf-2a0a-4fb0-a783-8d24fee31909', 'Movie night', false, '2026-12-15T19:20:00+07:00', '2026-12-15T14:20:00.000Z', null, null, null, null),
('ad7225d5-889a-4b23-9fc6-7ce65a925eaf', 'demo-user', 'demo-seed-08dd2533-00b5-4bb9-bdbb-a4c1c06aa4ed', 'Study session', false, '2026-12-15T20:46:00+07:00', '2026-12-15T14:46:00.000Z', null, null, 'Library', null),
('43f2d92e-1679-480e-bdeb-fe8f6a5bc042', 'demo-user', 'demo-seed-846a74a2-4099-450b-96fa-6a577056791b', 'Gym session', false, '2026-12-15T15:51:00+07:00', '2026-12-15T09:21:00.000Z', null, null, null, null),
('7eed372d-8a6e-4493-bc3a-a8c514485eb4', 'demo-user', 'demo-seed-e90d4cdd-396f-4d84-80f5-9d45a3da5c11', 'Physio session', false, '2026-12-15T19:34:00+07:00', '2026-12-15T14:34:00.000Z', null, null, null, 'Check parking options'),
('3a8235a5-191c-46d8-8072-458d58dff5af', 'demo-user', 'demo-seed-a07a75bb-c6e3-43d9-927e-9b38df016f17', 'Dentist appointment', false, '2026-12-16T07:23:00+07:00', '2026-12-16T00:53:00.000Z', null, null, 'Yoga studio', null),
('318f68a3-6d1e-4ceb-836f-b6c5f6b7c127', 'demo-user', 'demo-seed-c0287864-d598-4baa-b87c-954db29049d4', 'Flight to Bali', false, '2026-12-16T15:02:00+07:00', '2026-12-16T09:02:00.000Z', null, null, null, null),
('4e6f84ec-411c-4242-9b9f-73c52f228160', 'demo-user', 'demo-seed-47848140-7443-43f2-8106-eb55312a677a', 'Book club', false, '2026-12-16T11:23:00+07:00', '2026-12-16T06:23:00.000Z', null, null, 'Library', 'Ask for the updated agenda'),
('71e72c6b-f1b9-4b87-a470-fbeb8810d23b', 'demo-user', 'demo-seed-6b203e5a-24af-4e26-a6bc-9b3f4bb4ac8e', 'Sprint planning', false, '2026-12-16T13:48:00+07:00', '2026-12-16T07:48:00.000Z', null, null, null, null),
('52ed8ca5-e1c6-4153-bd14-47ca31cc4a28', 'demo-user', 'demo-seed-3389b324-1fc8-4664-ace2-8ba6991ac613', 'Yoga class', false, '2026-12-17T20:25:00+07:00', '2026-12-17T15:25:00.000Z', null, null, null, null),
('71c92d1e-3ee3-4390-ab17-a3a7e6860d3d', 'demo-user', 'demo-seed-b2491d92-387e-4d72-873f-e5661faee11f', 'Workshop: pricing', false, '2026-12-17T18:49:00+07:00', '2026-12-17T12:49:00.000Z', null, null, null, null),
('7ebfa1d9-c384-4de2-b129-7d7f67249790', 'demo-user', 'demo-seed-f670a24a-2308-4613-b7a2-077f1cbae581', 'Movie night', false, '2026-12-17T14:51:00+07:00', '2026-12-17T08:21:00.000Z', null, null, null, 'Bring ID card'),
('7d82936d-d7f3-44e9-8096-9ff08eae1ae1', 'demo-user', 'demo-seed-b86d44c8-a36e-4ec6-b667-8e9beada1776', 'Team standup', false, '2026-12-17T10:59:00+07:00', '2026-12-17T05:29:00.000Z', null, null, null, 'Bring laptop and charger'),
('901fb669-be9d-466a-b81f-bd049da951c3', 'demo-user', 'demo-seed-95f26c70-1fdb-471e-b29f-dbd64ad65581', 'Podcast recording', false, '2026-12-18T09:15:00+07:00', '2026-12-18T03:00:00.000Z', null, null, null, 'Need to leave 10 minutes early'),
('1a11fae3-6fd1-40f8-ae04-c50f7de7c693', 'demo-user', 'demo-seed-4d479980-d8e7-4f90-b12a-8e9f89c13760', 'Flight to Bali', false, '2026-12-18T13:10:00+07:00', '2026-12-18T08:10:00.000Z', null, null, 'Airport', null),
('338bc3df-4396-4049-aeb1-f5dc45c8c763', 'demo-user', 'demo-seed-2aa4dede-fc77-4611-bc21-d5aed17f8d09', 'Dentist appointment', false, '2026-12-18T10:05:00+07:00', '2026-12-18T03:50:00.000Z', null, null, null, null),
('0d000aeb-6d9b-474b-9b7c-551e4fc3ad60', 'demo-user', 'demo-seed-84c718aa-944a-47d5-9e1e-8350a2caf1f2', 'Movie night', false, '2026-12-18T07:20:00+07:00', '2026-12-18T02:20:00.000Z', null, null, null, null),
('0ae9dead-2307-4185-bb2d-a94a8128d266', 'demo-user', 'demo-seed-031ae3be-672d-4178-a4fc-2dd07352d5af', 'Code review', false, '2026-12-18T20:41:00+07:00', '2026-12-18T15:41:00.000Z', null, null, 'Yoga studio', 'Check parking options'),
('9cc7d675-9ab0-4d93-95c1-3ee692432c4d', 'demo-user', 'demo-seed-d4df0e76-f6c5-4827-9613-406052ae6150', 'Home renovation', true, null, null, '2026-12-18', '2026-12-19', 'Meeting room B', 'Bring laptop and charger'),
('415eed0d-8cfd-4af0-8450-cc29dc4042e4', 'demo-user', 'demo-seed-4de8cacc-ca81-4d2a-ad4b-5e36984e0f87', 'Study session', false, '2026-12-19T15:53:00+07:00', '2026-12-19T10:23:00.000Z', null, null, 'Community gym', 'Quick catch-up'),
('d82cc8fa-ac04-46e6-be55-f2e884203ffd', 'demo-user', 'demo-seed-d1594441-27ef-45b9-82a5-0c33b0f3d492', 'Product sync', false, '2026-12-19T11:15:00+07:00', '2026-12-19T04:45:00.000Z', null, null, 'Office', 'Coffee provided'),
('faa63297-b109-47a6-b53a-caf7d86b8970', 'demo-user', 'demo-seed-d6d6a5f0-b0de-42e6-8476-0d4ebb66d252', 'Volunteer shift', false, '2026-12-19T18:57:00+07:00', '2026-12-19T13:57:00.000Z', null, null, 'Client office', 'Review notes after'),
('8917fe77-dced-426e-9636-c4638050d3c3', 'demo-user', 'demo-seed-30bde41f-3486-44a7-8640-54c8a752da67', '1:1 with Alex', false, '2026-12-19T18:33:00+07:00', '2026-12-19T13:03:00.000Z', null, null, null, 'Need to leave 10 minutes early'),
('b1f5b916-836d-438e-bd98-09248462ff11', 'demo-user', 'demo-seed-7a1859d1-1b8b-45be-9190-fd3447bdf2b5', 'Team offsite', true, null, null, '2026-12-19', '2026-12-20', null, 'Bring ID card'),
('e543cbe7-9d33-4095-a997-df3393e3355f', 'demo-user', 'demo-seed-a36f48b3-37e9-4230-a842-4bd3261d286e', 'Code review', false, '2026-12-20T14:38:00+07:00', '2026-12-20T09:08:00.000Z', null, null, 'City park', 'Review notes after'),
('cad1d2e7-5b64-43f4-968b-82a26f1661c8', 'demo-user', 'demo-seed-c2bf7a3b-35fa-4c0c-9275-2ec9317dff43', 'Podcast recording', false, '2026-12-20T07:52:00+07:00', '2026-12-20T02:22:00.000Z', null, null, 'Yoga studio', null),
('9977f4b5-e682-4740-8dfd-ea99239f39b3', 'demo-user', 'demo-seed-13bcf52d-1ff7-4ca1-8ee9-4c300580355a', 'Dentist follow-up', false, '2026-12-20T17:04:00+07:00', '2026-12-20T12:04:00.000Z', null, null, 'Airport', null),
('4f8e82df-1bf1-4fcd-963c-143afb73585b', 'demo-user', 'demo-seed-2bdf1c5c-4d11-4366-9993-32aa907a99f4', 'Website audit', false, '2026-12-20T12:26:00+07:00', '2026-12-20T07:26:00.000Z', null, null, 'Downtown studio', 'Reschedule if running late'),
('419a2a58-07b5-4a9f-8142-318c735ffdfb', 'demo-user', 'demo-seed-ab701337-f0a2-4371-b362-294c3b403197', 'Quarterly planning', true, null, null, '2026-12-20', '2026-12-21', 'Cafe Kopi', 'Coffee provided')
ON CONFLICT ("id") DO NOTHING;
