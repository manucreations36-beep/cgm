// =========================================================
// site.js, church details used across the whole website.
// Change a phone number, address or service time HERE and every page updates.
// =========================================================
export const site = {
  name: 'Christ Global Missions',
  short: 'CGM',
  tagline: 'Proclaiming Jesus, Changing Humanity',
  scripture: 'Matthew 28:18-20',
  theme: 'Spirit Life',
  themeScripture: 'John 6:63',
  location: 'Opposite Mephi Hospital, Kilifi, Kenya',
  mapQuery: 'Mephi%20Hospital%20Kilifi%20Kenya',
  phone: '+254 793 366 823',
  phoneRaw: '+254793366823',
  whatsapp: 'https://wa.me/254793366823',
  email: 'christglobalmissions3@gmail.com',
  facebook: 'https://www.facebook.com/p/Christ-Global-Missions-61551066383847/',
  youtube: 'https://www.youtube.com/@ChristGlobalMission-r3c',
  tiktok: 'https://www.tiktok.com/@christglobalmissions',
  instagram: 'https://www.instagram.com/christ_global_missions/',
  logo: 'assets/logos/cgm-logo-main.png',
  spiritLifeLogo: 'assets/logos/spirit-life-logo.png',
};

export const serviceTimes = [
  { day: 'Sunday', time: '7:00 - 8:30 am', label: "Ministers' Service" },
  { day: 'Sunday', time: '9:00 am - 12:30 pm', label: 'Main Service' },
  { day: 'Monday', time: '6:00 pm', label: 'Prayers' },
  { day: 'Tuesday', time: 'Evening', label: 'PW Praise & Prayer' },
  { day: 'Wednesday', time: '6:00 - 8:30 pm', label: 'Midweek Service' },
  { day: 'Thursday', time: '6:00 - 7:00 pm', label: 'Discipleship Class' },
  { day: 'Friday', time: '10:00 pm - 1:00 am', label: 'Friday Service' },
  { day: 'Saturday', time: '5:00 pm', label: 'Praise & Worship Practice' },
];

// `page` matches <body data-page="..."> so the current link is highlighted.
export const navLinks = [
  { page: 'home', href: 'index.html', label: 'Home' },
  { page: 'about', href: 'about.html', label: 'About' },
  { page: 'ministries', href: 'ministries.html', label: 'Ministries' },
  { page: 'sermons', href: 'sermons.html', label: 'Sermons' },
  { page: 'events', href: 'events.html', label: 'Events' },
  { page: 'missions', href: 'missions.html', label: 'Missions' },
  { page: 'spirit-life', href: 'spirit-life.html', label: 'Spirit Life' },
];
export const moreLinks = [
  { page: 'gallery', href: 'gallery.html', label: 'Gallery' },
  { page: 'blog', href: 'blog.html', label: 'Blog' },
  { page: 'resources', href: 'resources.html', label: 'Resources' },
  { page: 'contact', href: 'contact.html', label: 'Contact' },
];

export const givingPurposes = ['Tithe', 'Offering', 'Missions', 'Building Fund', 'Benevolence', 'Other'];
export const volunteerAreas = [
  'Children Ministry', 'Youth Ministry', 'Music & Worship', 'Prayer & Intercession',
  'Evangelism', 'Media', 'Hospitality & Ushering', 'Mercy & Outreach', 'Other',
];

// Suggested categories for confidential member updates (free text is allowed too)
export const memberCategories = ['Update', 'Leadership', 'Finance', 'Prayer', 'Events', 'Ministry'];
