// =========================================================
// admin-schema.js, describes what staff can manage. Add a field or a new
// content type here and the admin screen is generated automatically.
//
// Field types: text · textarea · number · date · datetime · checkbox ·
//              select · slug · image · file · private (members-only file) · list (one item per line)
// =========================================================
const published = { key: 'published', label: 'Published (visible on the website)', type: 'checkbox' };

export const adminTables = {
  sermons: {
    label: 'Sermons', singular: 'sermon', icon: 'fa-book-bible', order: ['date_preached', false], titleKey: 'title',
    columns: [['title', 'Title'], ['speaker', 'Speaker'], ['date_preached', 'Date', 'date'], ['published', 'Status', 'status']],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'slug', label: 'Web address (slug)', type: 'slug', from: 'title', required: true },
      { key: 'speaker', label: 'Speaker', type: 'text', required: true },
      { key: 'date_preached', label: 'Date preached', type: 'date', required: true },
      { key: 'series', label: 'Series', type: 'text' },
      { key: 'topic', label: 'Topic', type: 'text' },
      { key: 'scripture', label: 'Scripture', type: 'text', placeholder: 'e.g. John 6:63' },
      { key: 'youtube_url', label: 'YouTube link', type: 'text', placeholder: 'https://www.youtube.com/watch?v=…' },
      { key: 'thumbnail', label: 'Thumbnail', type: 'image' },
      { key: 'notes_url', label: 'Sermon notes (PDF)', type: 'file' },
      { key: 'description', label: 'Description', type: 'textarea' },
      published,
    ],
  },
  events: {
    label: 'Events', singular: 'event', icon: 'fa-calendar-days', order: ['event_date', false], titleKey: 'title',
    columns: [['title', 'Title'], ['event_date', 'Starts', 'datetime'], ['location', 'Location'], ['published', 'Status', 'status']],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'slug', label: 'Web address (slug)', type: 'slug', from: 'title', required: true },
      { key: 'event_date', label: 'Starts', type: 'datetime', required: true },
      { key: 'end_date', label: 'Ends (optional)', type: 'datetime' },
      { key: 'location', label: 'Location', type: 'text' },
      { key: 'category', label: 'Category', type: 'text', placeholder: 'e.g. Crusade, Conference, Outreach' },
      { key: 'image', label: 'Poster image', type: 'image' },
      { key: 'registration_link', label: 'External registration link (optional)', type: 'text' },
      { key: 'description', label: 'Description', type: 'textarea' },
      published,
    ],
  },
  ministries: {
    label: 'Ministries', singular: 'ministry', icon: 'fa-hands-praying', order: ['sort_order', true], titleKey: 'name',
    columns: [['name', 'Name'], ['leader', 'Leader'], ['sort_order', 'Order'], ['published', 'Status', 'status']],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'slug', label: 'Web address (slug)', type: 'slug', from: 'name', required: true },
      { key: 'tagline', label: 'Tagline', type: 'text' },
      { key: 'leader', label: 'Leader', type: 'text' },
      { key: 'sort_order', label: 'Display order (smaller shows first)', type: 'number' },
      { key: 'image', label: 'Image', type: 'image' },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'mission', label: 'Mission statement', type: 'textarea' },
      { key: 'activities', label: 'Activities (one per line)', type: 'list' },
      published,
    ],
  },
  blog_posts: {
    label: 'Blog', singular: 'article', icon: 'fa-pen-nib', order: ['created_at', false], titleKey: 'title',
    columns: [['title', 'Title'], ['category', 'Category'], ['created_at', 'Created', 'date'], ['published', 'Status', 'status']],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'slug', label: 'Web address (slug)', type: 'slug', from: 'title', required: true },
      { key: 'author', label: 'Author', type: 'text' },
      { key: 'category', label: 'Category', type: 'text', required: true, placeholder: 'e.g. Devotionals, News, Teaching' },
      { key: 'featured_image', label: 'Featured image', type: 'image' },
      { key: 'excerpt', label: 'Short summary', type: 'textarea', rows: 3 },
      { key: 'content', label: 'Article (leave a blank line between paragraphs)', type: 'textarea', rows: 12, blank: true },
      published,
    ],
  },
  gallery: {
    label: 'Gallery', singular: 'photo', icon: 'fa-images', order: ['uploaded_at', false], titleKey: 'title',
    columns: [['title', 'Caption'], ['category', 'Category'], ['uploaded_at', 'Added', 'date'], ['published', 'Status', 'status']],
    fields: [
      { key: 'title', label: 'Caption', type: 'text', required: true },
      { key: 'category', label: 'Category', type: 'text', required: true, placeholder: 'e.g. Crusades, Youth, Outreach' },
      { key: 'image', label: 'Photo', type: 'image', required: true },
      published,
    ],
  },
  resources: {
    label: 'Resources', singular: 'resource', icon: 'fa-file-arrow-down', order: ['created_at', false], titleKey: 'title',
    columns: [['title', 'Title'], ['category', 'Category'], ['published', 'Status', 'status']],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'category', label: 'Category', type: 'text', required: true, placeholder: 'e.g. Bible Studies, Prayer Guides' },
      { key: 'file_url', label: 'File (PDF, Word, …)', type: 'file' },
      { key: 'description', label: 'Description', type: 'textarea' },
      published,
    ],
  },
  testimonials: {
    label: 'Testimonies', singular: 'testimony', icon: 'fa-quote-left', order: ['created_at', false], titleKey: 'member_name',
    columns: [['member_name', 'Name'], ['role', 'Role'], ['testimony', 'Testimony'], ['approved', 'Status', 'approved']],
    fields: [
      { key: 'member_name', label: 'Name', type: 'text', required: true },
      { key: 'role', label: 'Role / description', type: 'text' },
      { key: 'image', label: 'Photo', type: 'image' },
      { key: 'testimony', label: 'Testimony', type: 'textarea', required: true },
      { key: 'approved', label: 'Approved (visible on the website)', type: 'checkbox' },
    ],
  },
  member_posts: {
    label: 'Member updates', singular: 'member update', icon: 'fa-lock', order: ['created_at', false], titleKey: 'title', leadersOnly: true, stampCreatedBy: true,
    columns: [['title', 'Title'], ['category', 'Category'], ['pinned', 'Pinned', 'bool'], ['published', 'Status', 'status']],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'category', label: 'Category', type: 'text', required: true, placeholder: 'e.g. Update, Leadership, Finance, Prayer' },
      { key: 'body', label: 'Message (leave a blank line between paragraphs)', type: 'textarea', rows: 10, required: true },
      { key: 'attachment_path', label: 'Attachment, private, members only (PDF, Word, …)', type: 'private', nameField: 'attachment_name' },
      { key: 'attachment_name', label: 'Attachment name shown to members', type: 'text', placeholder: 'e.g. Budget 2027.pdf' },
      { key: 'pinned', label: 'Pin to the top', type: 'checkbox' },
      { key: 'published', label: 'Published (visible to approved members only)', type: 'checkbox' },
    ],
  },
  announcements: {
    label: 'Announcements', singular: 'announcement', icon: 'fa-bullhorn', order: ['created_at', false], titleKey: 'title',
    columns: [['title', 'Title'], ['featured', 'Featured', 'bool'], ['published', 'Status', 'status']],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'body', label: 'Message', type: 'textarea', required: true },
      { key: 'featured', label: 'Show as banner on the Home page', type: 'checkbox' },
      published,
    ],
  },
};

// ---- Inbox: submissions from the public forms ----
export const inboxTables = {
  contact_messages: {
    label: 'Messages', icon: 'fa-envelope',
    columns: [['fullname', 'From'], ['email', 'Email'], ['phone', 'Phone'], ['subject', 'Subject'], ['message', 'Message', 'long'], ['created_at', 'Received', 'datetime']],
    toggle: { key: 'handled', label: 'Handled' },
    unread: ['handled', false],
  },
  prayer_requests: {
    label: 'Prayer requests', icon: 'fa-hands-praying',
    columns: [['fullname', 'From'], ['email', 'Email'], ['phone', 'Phone'], ['request', 'Request', 'long'], ['is_private', 'Private', 'bool'], ['created_at', 'Received', 'datetime']],
    status: { key: 'status', options: ['new', 'praying', 'answered', 'closed'] },
    unread: ['status', 'new'],
  },
  donations: {
    label: 'Giving pledges', icon: 'fa-hand-holding-heart',
    columns: [['donor_name', 'Giver'], ['email', 'Email'], ['phone', 'Phone'], ['amount', 'Amount', 'money'], ['purpose', 'Purpose'], ['message', 'Note', 'long'], ['created_at', 'Date', 'datetime']],
    status: { key: 'status', options: ['pledged', 'paid', 'failed', 'cancelled'] },
    unread: ['status', 'pledged'],
  },
  volunteers: {
    label: 'Volunteers', icon: 'fa-people-carry-box',
    columns: [['fullname', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['area', 'Area'], ['message', 'Message', 'long'], ['created_at', 'Received', 'datetime']],
  },
  event_registrations: {
    label: 'Event registrations', icon: 'fa-ticket', select: '*, events(title)',
    columns: [['events.title', 'Event'], ['fullname', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['guests', 'Guests'], ['notes', 'Notes', 'long'], ['created_at', 'Registered', 'datetime']],
  },
  newsletter_subscribers: {
    label: 'Newsletter', icon: 'fa-newspaper',
    columns: [['email', 'Email'], ['fullname', 'Name'], ['created_at', 'Subscribed', 'datetime']],
  },
};

// ---- Editable website images (slot names match the existing database) ----
export const siteImageSlots = [
  ['home_hero', 'Home banner'], ['home_welcome', 'Home welcome section'],
  ['about_hero', 'About banner'], ['about_story', 'About story'],
  ['about_mission', 'Mission card'], ['about_vision', 'Vision card'], ['about_beliefs', 'Beliefs card'],
  ['leader_senior', 'Senior pastor photo'], ['leader_associate', 'Associate pastor photo'], ['leader_youth', 'Youth leader photo'],
  ['ministries_hero', 'Ministries banner'], ['sermons_hero', 'Sermons banner'], ['events_hero', 'Events banner'],
  ['missions_hero', 'Missions banner'], ['spirit_life_hero', 'Spirit Life banner'], ['spirit_life_badge', 'Spirit Life badge'],
  ['gallery_hero', 'Gallery banner'], ['blog_hero', 'Blog banner'], ['resources_hero', 'Resources banner'],
  ['give_hero', 'Give banner'], ['contact_hero', 'Contact banner'], ['default_sermon', 'Default sermon image'],
].map(([slot, label]) => ({ slot, label }));
