-- =========================================================
-- CHRIST GLOBAL MISSIONS — STARTER CONTENT (optional)
-- Safe to re-run (skips rows whose slug already exists).
--
-- Only ministries are seeded, so the Ministries page is not empty on day one.
-- No sample sermons, events, testimonies or articles are created: those should
-- be real. Edit or replace any of this from Admin → Ministries. Leaders are
-- left blank on purpose; add them in the admin.
-- =========================================================
insert into public.ministries (name, slug, tagline, description, mission, sort_order, published) values
('Children Ministry','children','Raising the next generation in the love of Jesus',
 E'We help children know and love Jesus through Bible stories, songs and caring teachers.\nOur aim is a safe, joyful place where every child can grow in faith.',
 'To lead children to Christ and nurture them in the Word.', 10, true),
('Youth Ministry','youth','Young people on fire for God',
 E'A place for teens and young adults to worship, learn the Word and build godly friendships.\nWe equip young people to stand for Christ at school, at home and in their communities.',
 'To disciple young people to live boldly for Jesus.', 20, true),
('Women Ministry','women','Women growing in faith, family and purpose',
 E'A fellowship of women who pray, study the Word and encourage one another.\nWe support women at every stage of life.',
 'To strengthen women in their walk with Christ.', 30, true),
('Men Ministry','men','Men of integrity, faith and service',
 E'Men gathering to grow as husbands, fathers and leaders who follow Christ.\nWe build accountability and brotherhood around the Word.',
 'To raise godly men who lead by example.', 40, true),
('Music & Worship','music','Leading God''s people into His presence',
 E'Our worship team and choir lead the church in praise.\nWe welcome singers and musicians who love to worship.',
 'To usher the church into the presence of God.', 50, true),
('Prayer & Intercession','prayer','A house of prayer',
 E'Believers who stand in the gap for the church, the community and the nations.\nJoin us in prayer every Monday evening.',
 'To sustain a lifestyle of prayer and intercession.', 60, true),
('Evangelism','evangelism','Taking the gospel to every home',
 E'Street, village and door-to-door evangelism, with follow-up discipleship for new believers.',
 'To proclaim Jesus and win souls.', 70, true),
('Global Missions','global-missions','Reaching the nations',
 E'Church planting, outreach and sending missionaries beyond Kilifi as the Lord opens doors.',
 'To obey the Great Commission of Matthew 28:18–20.', 80, true),
('Spirit Life','spirit-life','Living from the Spirit — John 6:63',
 E'Our discipleship culture of the Word, prayer and the power of the Holy Spirit.\nDiscipleship class meets every Thursday evening.',
 'To form believers who live by the Spirit.', 90, true),
('Media Ministry','media','Telling the story through sound, light and screen',
 E'Our media team handles livestreaming, photography, graphics and sound so the message reaches further.',
 'To extend the reach of the gospel through excellent media.', 100, true)
on conflict (slug) do nothing;
