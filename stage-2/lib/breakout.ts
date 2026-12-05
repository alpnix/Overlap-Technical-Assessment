import { trendingPost } from "../data/trendingPost";

type TrendingPost = typeof trendingPost;

export type Tone = "good" | "warn" | "neutral";

export type Stat = {
  label: string;
  value: string;
  // How this post compares with the account's typical post, e.g. "265×".
  ratio?: string;
  tone: Tone;
};

export type NextAction = {
  id: string;
  title: string;
  // A short label for the signal behind it, e.g. "TikTok only".
  tag: string;
  detail: string;
  cta: string;
};

export type CurvePoint = {
  hour: number;
  views: number;
  typical: number;
};

// The page is a snapshot: "now" is the latest scoring run in the data, not the
// real clock. With Date.now() every deadline in the data would already be past.
export const AS_OF = trendingPost.trending.updatedAt;

// The data's timestamps are in Pacific time (-07:00). Formatting with a fixed
// zone and locale also keeps the server and browser render identical.
const TIME_ZONE = "America/Los_Angeles";
const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hour: "numeric",
  minute: "2-digit"
});
const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

const platformNames: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  youtube: "YouTube"
};

export function formatTime(iso: string) {
  return timeFormat.format(new Date(iso));
}

export function formatDateTime(iso: string) {
  return dateTimeFormat.format(new Date(iso));
}

export function formatNumber(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

/** 264.66 -> "265×", 1.7459 -> "1.7×", 0.3542 -> "0.35×" */
export function formatRatio(ratio: number) {
  if (ratio >= 10) return `${Math.round(ratio)}×`;
  if (ratio >= 1) return `${ratio.toFixed(1)}×`;
  return `${ratio.toFixed(2)}×`;
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(Math.round(minutes) / 60);
  const rest = Math.round(minutes) % 60;
  return hours ? `${hours}h ${rest}m` : `${rest}m`;
}

function minutesBetween(fromIso: string, toIso: string) {
  return (new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000;
}

/**
 * The data has no hour-by-hour history, only the total views and the current
 * pace. This builds an illustrative curve that matches both: a "fast start,
 * then levelling off" shape, views(t) = ceiling * (1 - e^(-t / tau)), with tau
 * picked so the curve ends at the real total with the real current slope.
 */
function estimateViewsCurve(total: number, hoursLive: number, viewsPerHourNow: number, typical: number) {
  const hours = Array.from({ length: Math.floor(hoursLive) + 1 }, (_, hour) => hour);
  const toPoint = (hour: number, views: number): CurvePoint => ({
    hour,
    views: Math.round(views),
    typical: Math.round((views / total) * typical)
  });

  // The levelling-off shape only fits a post that is slowing down
  // (current pace below its average). Otherwise draw a straight line.
  if (viewsPerHourNow * hoursLive >= total) {
    return [...hours, hoursLive].map((hour) => toPoint(hour, (total * hour) / hoursLive));
  }

  // Find x = hoursLive / tau by bisection so the curve hits the real total.
  const missesTotalBy = (x: number) =>
    (total + (viewsPerHourNow * hoursLive) / x) * (1 - Math.exp(-x)) - total;
  let low = 0.01;
  let high = 50;
  for (let step = 0; step < 60; step++) {
    const mid = (low + high) / 2;
    if (missesTotalBy(mid) < 0) low = mid;
    else high = mid;
  }
  const tau = hoursLive / low;
  const ceiling = total + viewsPerHourNow * tau;

  return [
    ...hours.map((hour) => toPoint(hour, ceiling * (1 - Math.exp(-hour / tau)))),
    toPoint(hoursLive, total)
  ];
}

/**
 * Turns the raw trending post into what the page shows: the headline numbers,
 * how they compare with a typical post, how fast it is moving now, and what to
 * do next.
 */
export function getBreakout(post: TrendingPost = trendingPost) {
  const trending = post.trending;
  const metrics = trending.metrics;
  const platform = platformNames[post.platform] ?? post.platform;

  const typicalViews = metrics.views / trending.viewsRatio;
  const engagementRate = (metrics.likes + metrics.comments + metrics.shares) / metrics.views;

  // Pace now: views gained in the last tracking interval (`elapsedHours`).
  // Average pace: all views since the post went live.
  const hoursLive = minutesBetween(post.createdAt, AS_OF) / 60;
  const recentViewsPerHour = trending.metricDeltas.views / trending.elapsedHours;
  const averageViewsPerHour = metrics.views / hoursLive;
  const minutesLeft = Math.max(0, minutesBetween(AS_OF, trending.expiresAt));

  const stats: Stat[] = [
    {
      label: "Views",
      value: formatNumber(metrics.views),
      ratio: formatRatio(trending.viewsRatio),
      tone: trending.viewsRatio >= 1 ? "good" : "warn"
    },
    {
      label: "Engagement",
      value: `${(engagementRate * 100).toFixed(1)}%`,
      ratio: formatRatio(trending.engagementRateRatio),
      tone: trending.engagementRateRatio >= 1 ? "good" : "warn"
    },
    {
      label: "Shares",
      value: formatNumber(metrics.shares),
      ratio: formatRatio(trending.shareRateRatio),
      tone: trending.shareRateRatio >= 1 ? "good" : "warn"
    },
    {
      // No baseline in the data for watch time, so it has no ratio.
      label: "Avg. watch time",
      value: `${metrics.averageWatchTime.toFixed(1)}s`,
      tone: "neutral"
    }
  ];

  // Each action is backed by one of the signals, so the list is built from
  // conditions rather than fixed copy.
  const actions: NextAction[] = [];

  if (post.isTailingOff) {
    actions.push({
      id: "follow-up",
      title: "Post a follow-up clip",
      tag: `Closes ${formatTime(trending.expiresAt)}`,
      detail: "Momentum is slowing. Clip another moment from the same source.",
      cta: "Find more clips"
    });
  }

  if (trending.platforms.length === 1) {
    actions.push({
      id: "cross-post",
      title: "Cross-post to Reels & Shorts",
      tag: `${platform} only`,
      detail: "The rendered video can be reused as-is.",
      cta: "Schedule"
    });
  }

  if (trending.shareRateRatio < 1) {
    actions.push({
      id: "shares",
      title: "Ask viewers to share",
      tag: `Shares ${formatRatio(trending.shareRateRatio)} typical`,
      detail: "Viewers like it but rarely share it. Add a share prompt.",
      cta: "Draft caption"
    });
  }

  return {
    platform,
    handle: post.postUrl.match(/@[\w.]+/)?.[0] ?? "",
    postUrl: post.postUrl,
    mediaUrl: post.mediaUrl,
    thumbnailUrl: post.thumbnailUrl,
    caption: post.final_post_text,
    postedAt: post.createdAt,
    views: metrics.views,
    viewsRatio: trending.viewsRatio,
    typicalViews,
    baselineSampleSize: trending.baselineSampleSize,
    stats,
    curve: estimateViewsCurve(metrics.views, hoursLive, recentViewsPerHour, typicalViews),
    hoursLive,
    closesAtHour: hoursLive + minutesLeft / 60,
    momentum: {
      isTailingOff: post.isTailingOff,
      recentViewsPerHour,
      averageViewsPerHour,
      windowClosesAt: trending.expiresAt,
      minutesLeft
    },
    actions
  };
}

export type Breakout = ReturnType<typeof getBreakout>;
