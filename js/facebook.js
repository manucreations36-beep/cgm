// =========================================================
// facebook.js — Facebook Page plugin, loaded only when the
// section scrolls into view (keeps the page fast and private).
// =========================================================
import { site } from './site.js';

export function initFacebookFeed() {
  const mount = document.querySelector('[data-mount="facebook"]');
  if (!mount) return;

  const load = () => {
    mount.innerHTML = `<div class="fb-page" data-href="${site.facebook}" data-tabs="timeline" data-width="500" data-height="560"
      data-small-header="true" data-adapt-container-width="true" data-hide-cover="false" data-show-facepile="false">
      <blockquote cite="${site.facebook}" class="fb-xfbml-parse-ignore"><a href="${site.facebook}" target="_blank" rel="noopener noreferrer">${site.name} on Facebook</a></blockquote></div>`;
    if (window.FB?.XFBML) return window.FB.XFBML.parse(mount);
    if (document.getElementById('facebook-jssdk')) return;
    const script = document.createElement('script');
    script.id = 'facebook-jssdk';
    script.async = true;
    script.defer = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://connect.facebook.net/en_US/sdk.js#xfbml=1&version=v21.0';
    document.body.appendChild(script);
  };

  if (!('IntersectionObserver' in window)) return load();
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); load(); }
  }, { rootMargin: '300px' });
  io.observe(mount);
}
