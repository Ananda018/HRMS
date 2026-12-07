const SOCIAL_PLATFORM_RULES = [
  { key: 'whatsapp', label: 'WhatsApp', appTerms: ['whatsapp'], urlTerms: ['whatsapp.com', 'web.whatsapp.com', 'wa.me'] },
  { key: 'facebook', label: 'Facebook', appTerms: ['facebook'], urlTerms: ['facebook.com', 'fb.com', 'fb.watch'] },
  { key: 'instagram', label: 'Instagram', appTerms: ['instagram'], urlTerms: ['instagram.com'] },
  { key: 'linkedin', label: 'LinkedIn', appTerms: ['linkedin'], urlTerms: ['linkedin.com', 'lnkd.in'] },
  { key: 'youtube', label: 'YouTube', appTerms: ['youtube'], urlTerms: ['youtube.com', 'youtu.be', 'music.youtube.com'] },
  { key: 'x', label: 'X / Twitter', appTerms: ['twitter'], urlTerms: ['x.com', 'twitter.com', 't.co'] },
  { key: 'telegram', label: 'Telegram', appTerms: ['telegram'], urlTerms: ['t.me', 'telegram.org', 'web.telegram.org'] },
  { key: 'messenger', label: 'Messenger', appTerms: ['messenger'], urlTerms: ['messenger.com'] },
  { key: 'discord', label: 'Discord', appTerms: ['discord'], urlTerms: ['discord.com', 'discordapp.com', 'discord.gg'] },
  { key: 'reddit', label: 'Reddit', appTerms: ['reddit'], urlTerms: ['reddit.com', 'redd.it'] },
  { key: 'tiktok', label: 'TikTok', appTerms: ['tiktok'], urlTerms: ['tiktok.com'] },
  { key: 'pinterest', label: 'Pinterest', appTerms: ['pinterest'], urlTerms: ['pinterest.com', 'pin.it'] },
  { key: 'snapchat', label: 'Snapchat', appTerms: ['snapchat'], urlTerms: ['snapchat.com'] },
  { key: 'threads', label: 'Threads', appTerms: ['threads'], urlTerms: ['threads.net'] },
];

function extractUrlHostAndPath(rawUrl) {
  const val = String(rawUrl || '').trim();
  if (!val) return '';

  try {
    const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    const parsed = new URL(withProto);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.slice(0, 60) : '';
    return host ? `${host}${path}` : val.slice(0, 120);
  } catch {
    return val.slice(0, 120);
  }
}

function matchSocialPlatform(appName, appUrl) {
  const lowerName = String(appName || '').toLowerCase();
  const lowerUrl = String(appUrl || '').toLowerCase();

  for (const rule of SOCIAL_PLATFORM_RULES) {
    if (rule.appTerms.some((term) => lowerName.includes(term))) {
      return rule;
    }
    if (rule.urlTerms.some((term) => lowerUrl.includes(term))) {
      return rule;
    }
  }
  return null;
}

/**
 * Aggregates app usage segments into Top 10 Apps, Top 10 Web URLs, and Social Platform Time.
 */
function summarizeAppUsage(rows = []) {
  const appTotals = new Map();
  const urlTotals = new Map();
  const socialTotals = new Map();

  let totalDurationSeconds = 0;
  let totalKeys = 0;
  let totalClicks = 0;
  let totalMoves = 0;

  for (const row of rows) {
    const appName = String(row.app_name || row.appName || 'Unknown').trim() || 'Unknown';
    const appUrl = String(row.app_url || row.appUrl || '').trim();
    const duration = Math.max(0, Number(row.duration_seconds ?? row.durationSeconds) || 0);
    const keys = Math.max(0, Number(row.key_press_count ?? row.keyPressCount) || 0);
    const clicks = Math.max(0, Number(row.mouse_click_count ?? row.mouseClickCount) || 0);
    const moves = Math.max(0, Number(row.mouse_move_count ?? row.mouseMoveCount) || 0);

    totalDurationSeconds += duration;
    totalKeys += keys;
    totalClicks += clicks;
    totalMoves += moves;

    const existingApp = appTotals.get(appName) || {
      label: appName,
      seconds: 0,
      keyPressCount: 0,
      mouseClickCount: 0,
      mouseMoveCount: 0,
    };
    existingApp.seconds += duration;
    existingApp.keyPressCount += keys;
    existingApp.mouseClickCount += clicks;
    existingApp.mouseMoveCount += moves;
    appTotals.set(appName, existingApp);

    const normalizedUrl = extractUrlHostAndPath(appUrl);
    if (normalizedUrl) {
      const existingUrl = urlTotals.get(normalizedUrl) || {
        label: normalizedUrl,
        rawUrl: appUrl,
        seconds: 0,
      };
      existingUrl.seconds += duration;
      urlTotals.set(normalizedUrl, existingUrl);
    }

    const social = matchSocialPlatform(appName, appUrl);
    if (social) {
      const existingSocial = socialTotals.get(social.key) || {
        key: social.key,
        label: social.label,
        seconds: 0,
      };
      existingSocial.seconds += duration;
      socialTotals.set(social.key, existingSocial);
    }
  }

  const sortDesc = (a, b) => b.seconds - a.seconds;
  const topApps = Array.from(appTotals.values()).sort(sortDesc).slice(0, 10);
  const topUrls = Array.from(urlTotals.values()).sort(sortDesc).slice(0, 10);
  const socialPlatforms = Array.from(socialTotals.values()).sort(sortDesc);
  const totalSocialSeconds = socialPlatforms.reduce((sum, item) => sum + item.seconds, 0);

  return {
    totalDurationSeconds,
    totalKeys,
    totalClicks,
    totalMoves,
    topApps,
    topUrls,
    socialActivity: {
      totalSeconds: totalSocialSeconds,
      platforms: socialPlatforms,
    },
  };
}

module.exports = {
  summarizeAppUsage,
};
