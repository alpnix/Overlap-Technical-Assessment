import { trendingPost } from "../data/trendingPost";

type TrendingPost = typeof trendingPost;

export type Tone = "good" | "warn" | "neutral";

export type Signal = {
  label: string;
  value: string;
  detail: string;
  tone: Tone;
};

export type NextAction = {
  id: string;
  title: string;
  detail: string;
  cta: string;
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
 * Turns the raw trending post into what the page shows: the headline numbers,
 * the signals behind them, how fast it is moving now, and what to do next.
 */
export function getBreakout(post: TrendingPost = trendingPost) {
  const trending = post.trending;
  const metrics = trending.metrics;
  const platform = platformNames[post.platform] ?? post.platform;

  const typicalViews = metrics.views / trending.viewsRatio;
  const engagementRate = (metrics.likes + metrics.comments + metrics.shares) / metrics.views;

  // Pace now: views gained in the last tracking interval (`elapsedHours`).
  // Average pace: all views since the post went live.
  const recentViewsPerHour = trending.metricDeltas.views / trending.elapsedHours;
  const averageViewsPerHour = metrics.views / (minutesBetween(post.createdAt, AS_OF) / 60);
  const minutesLeft = Math.max(0, minutesBetween(AS_OF, trending.expiresAt));

  const signals: Signal[] = [
    {
      label: "Velocity",
      value: formatRatio(trending.velocityRatio),
      detail: "faster than your usual post",
      tone: trending.velocityRatio >= 1 ? "good" : "warn"
    },
    {
      label: "Engagement rate",
      value: formatRatio(trending.engagementRateRatio),
      detail: `${(engagementRate * 100).toFixed(1)}% liked, commented or shared`,
      tone: trending.engagementRateRatio >= 1 ? "good" : "warn"
    },
    {
      label: "Share rate",
      value: formatRatio(trending.shareRateRatio),
      detail:
        trending.shareRateRatio >= 1
          ? `${metrics.shares} shares, above your usual rate`
          : `${metrics.shares} shares, below your usual rate`,
      tone: trending.shareRateRatio >= 1 ? "good" : "warn"
    },
    {
      // No baseline in the data for watch time, so it is shown without a ratio.
      label: "Avg. watch time",
      value: `${metrics.averageWatchTime.toFixed(1)}s`,
      detail: "per view, across all views",
      tone: "neutral"
    }
  ];

  // Each action is backed by one of the signals above, so a different post
  // would get a different list.
  const actions: NextAction[] = [];

  if (post.isTailingOff) {
    actions.push({
      id: "follow-up",
      title: "Post a follow-up while it's still hot",
      detail: `Momentum is slowing and the breakout window closes at ${formatTime(trending.expiresAt)}. Clip another moment from the same source video.`,
      cta: "Find more clips"
    });
  }

  if (trending.platforms.length === 1) {
    actions.push({
      id: "cross-post",
      title: "Cross-post to Reels and Shorts",
      detail: `It's only live on ${platform}. The rendered video is ready to reuse on other platforms.`,
      cta: "Schedule cross-post"
    });
  }

  if (trending.shareRateRatio < 1) {
    actions.push({
      id: "shares",
      title: "Ask viewers to share",
      detail: `People watch and like it, but share at ${formatRatio(trending.shareRateRatio)} your usual rate. Add a share prompt to the next caption.`,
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
    signals,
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
