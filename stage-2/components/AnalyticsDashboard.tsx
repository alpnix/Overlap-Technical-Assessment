"use client";

import Image from "next/image";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  XAxis,
  YAxis
} from "recharts";
import {
  ArrowUpRight,
  BarChart3,
  Bot,
  CalendarDays,
  ChartNoAxesCombined,
  CreditCard,
  Eye,
  FolderKanban,
  Home,
  Info,
  Plus,
  Search,
  Settings,
  UsersRound,
  Workflow,
  type LucideIcon
} from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from "./ui/chart";
import { BreakoutPanel } from "./BreakoutPanel";
import { formatNumber, formatRatio, getBreakout } from "../lib/breakout";

type AnalyticsTab = "overview" | "posts";

type HeadlineMetric = {
  label: string;
  value: string;
  delta?: string;
  icon: LucideIcon;
  note: string;
};

type SidebarItem = {
  label: string;
  icon: LucideIcon;
  active?: boolean;
};

const sidebarGroups: SidebarItem[][] = [
  [{ label: "Home", icon: Home }],
  [
    { label: "Workflow", icon: Workflow },
    { label: "Projects", icon: FolderKanban },
    { label: "Editing Agent", icon: Bot }
  ],
  [
    { label: "Social Calendar", icon: CalendarDays },
    { label: "Analytics", icon: BarChart3, active: true },
    { label: "Personas", icon: UsersRound }
  ],
  [
    { label: "Settings", icon: Settings },
    { label: "Billing", icon: CreditCard }
  ]
];

// All sample data below describes one small TikTok account, @volumebball,
// so the rest of the page agrees with the breakout's "typical 32 views" baseline.
const breakout = getBreakout();

// Daily totals for the last 30 days. The breakout post went live on May 31.
const seriesRows = [
  { date: "May 3", views: 41, posts: 1 },
  { date: "May 4", views: 56, posts: 2 },
  { date: "May 5", views: 38, posts: 1 },
  { date: "May 6", views: 62, posts: 2 },
  { date: "May 7", views: 47, posts: 1 },
  { date: "May 8", views: 71, posts: 2 },
  { date: "May 9", views: 52, posts: 1 },
  { date: "May 10", views: 44, posts: 1 },
  { date: "May 11", views: 66, posts: 2 },
  { date: "May 12", views: 58, posts: 2 },
  { date: "May 13", views: 49, posts: 1 },
  { date: "May 14", views: 73, posts: 2 },
  { date: "May 15", views: 61, posts: 2 },
  { date: "May 16", views: 45, posts: 1 },
  { date: "May 17", views: 57, posts: 1 },
  { date: "May 18", views: 68, posts: 2 },
  { date: "May 19", views: 52, posts: 1 },
  { date: "May 20", views: 80, posts: 2 },
  { date: "May 21", views: 64, posts: 2 },
  { date: "May 22", views: 48, posts: 1 },
  { date: "May 23", views: 59, posts: 1 },
  { date: "May 24", views: 75, posts: 2 },
  { date: "May 25", views: 63, posts: 2 },
  { date: "May 26", views: 54, posts: 1 },
  { date: "May 27", views: 70, posts: 2 },
  { date: "May 28", views: 66, posts: 2 },
  { date: "May 29", views: 58, posts: 1 },
  { date: "May 30", views: 61, posts: 2 },
  { date: "May 31", views: 5274, posts: 2 },
  { date: "Jun 1", views: 3301, posts: 1 }
];

const BREAKOUT_DATE = "May 31";
const previousPeriodViews = 1642;
const totalViews = seriesRows.reduce((sum, day) => sum + day.views, 0);
const totalPosts = seriesRows.reduce((sum, day) => sum + day.posts, 0);
const viewsChange = Math.round((totalViews / previousPeriodViews - 1) * 100);
const breakoutShare = Math.round((breakout.views / totalViews) * 100);

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1
});

const headlineMetrics: HeadlineMetric[] = [
  {
    label: "Views, last 30 days",
    value: compactNumber.format(totalViews).toLowerCase(),
    delta: `+${viewsChange}%`,
    icon: Eye,
    note: `${breakoutShare}% came from the breakout post`
  },
  {
    label: "Posts published",
    value: String(totalPosts),
    icon: CalendarDays,
    note: "Last 30 days, all on TikTok"
  },
  {
    label: "Typical views per post",
    value: formatNumber(breakout.typicalViews),
    icon: ChartNoAxesCombined,
    note: `Across your last ${breakout.baselineSampleSize} TikTok posts`
  }
];

const sourceRows = [
  {
    platform: "TikTok",
    handle: "@volumebball",
    followers: "1.2k",
    views: compactNumber.format(totalViews).toLowerCase(),
    posts: String(totalPosts),
    connected: true,
    logo: "/logos/tiktokLogo.png"
  },
  {
    platform: "Instagram",
    handle: "Not connected",
    followers: "N/A",
    views: "N/A",
    posts: "N/A",
    connected: false,
    logo: "/logos/instagram.webp"
  },
  {
    platform: "YouTube",
    handle: "Not connected",
    followers: "N/A",
    views: "N/A",
    posts: "N/A",
    connected: false,
    logo: "/logos/youtube.png"
  },
  {
    platform: "Facebook",
    handle: "Not connected",
    followers: "N/A",
    views: "N/A",
    posts: "N/A",
    connected: false,
    logo: "/logos/facebook.png"
  }
];

// Most recent posts. The breakout row uses the real trendingPost numbers.
const historyRows = [
  {
    title: "Colin Cowherd says Wemby is the best player in a potential Knicks-Spurs Finals",
    date: "May 31",
    views: breakout.views,
    likes: 140,
    comments: 30,
    shares: 3,
    isBreakout: true
  },
  { title: "Brunson's fourth quarter, every bucket", date: "May 31", views: 62, likes: 4, comments: 1, shares: 0 },
  { title: "Is Chet already the best rim protector in the West?", date: "May 30", views: 35, likes: 2, comments: 0, shares: 0 },
  { title: "Draft night sleeper picks, ranked", date: "May 30", views: 26, likes: 1, comments: 1, shares: 0 },
  { title: "Why the Knicks' bench is the real X-factor", date: "May 29", views: 58, likes: 3, comments: 0, shares: 1 },
  { title: "Shai's footwork, slowed down", date: "May 28", views: 41, likes: 2, comments: 0, shares: 0 }
];

const seriesConfig = {
  views: {
    label: "Views",
    color: "var(--chart-1)"
  },
  posts: {
    label: "Posts",
    color: "var(--chart-2)"
  }
} satisfies ChartConfig;

function Separator() {
  return <div className="separator" aria-hidden="true" />;
}

function AppSidebar() {
  return (
    <aside className="app-sidebar" aria-label="Main navigation">
      <div className="sidebar-brand">
        <Image
          src="/logos/overlapLogo.svg"
          alt="Overlap"
          width={32}
          height={32}
          priority
        />
        <span>Overlap</span>
      </div>

      <nav className="sidebar-nav" aria-label="Primary">
        {sidebarGroups.map((group, groupIndex) => (
          <div className="sidebar-group" key={`sidebar-group-${groupIndex}`}>
            {group.map((item) => (
              <div
                aria-current={item.active ? "page" : undefined}
                className={item.active ? "sidebar-item active" : "sidebar-item"}
                key={item.label}
              >
                <item.icon aria-hidden="true" size={17} strokeWidth={2} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer" aria-label="Workspace">
        <span className="sidebar-avatar">VB</span>
        <div>
          <strong>Volume Basketball</strong>
          <span>Creator workspace</span>
        </div>
      </div>
    </aside>
  );
}

function SignalGraph() {
  return (
    <ChartContainer
      aria-label="Daily views, last 30 days"
      className="signal-chart"
      config={seriesConfig}
    >
      <AreaChart
        accessibilityLayer
        data={seriesRows}
        margin={{ bottom: 0, left: 8, right: 12, top: 12 }}
      >
        <defs>
          <linearGradient id="views-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%" stopColor="var(--color-views)" stopOpacity={0.32} />
            <stop offset="88%" stopColor="var(--color-views)" stopOpacity={0.04} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          axisLine={false}
          dataKey="date"
          interval={6}
          minTickGap={24}
          tickLine={false}
          tickMargin={12}
        />
        <YAxis
          domain={[0, "dataMax + 600"]}
          hide
          yAxisId="views"
        />
        <YAxis domain={[0, 6]} hide orientation="right" yAxisId="posts" />
        <ReferenceLine
          label={{ value: "Breakout post", position: "insideTopLeft", fill: "var(--muted)", fontSize: 11 }}
          stroke="var(--live-fg)"
          strokeDasharray="4 4"
          x={BREAKOUT_DATE}
          yAxisId="views"
        />
        <ChartTooltip
          content={<ChartTooltipContent />}
          cursor={{ stroke: "var(--border)", strokeDasharray: "4 4" }}
        />
        <Area
          activeDot={{
            fill: "var(--color-views)",
            r: 4,
            stroke: "var(--background)",
            strokeWidth: 2
          }}
          dataKey="views"
          fill="url(#views-fill)"
          fillOpacity={1}
          stroke="var(--color-views)"
          strokeWidth={2.5}
          type="monotone"
          yAxisId="views"
        />
        <Line
          activeDot={{ fill: "var(--color-posts)", r: 4, strokeWidth: 0 }}
          dataKey="posts"
          dot={{ fill: "var(--color-posts)", r: 3, strokeWidth: 0 }}
          stroke="var(--color-posts)"
          strokeWidth={0}
          type="monotone"
          yAxisId="posts"
        />
      </AreaChart>
    </ChartContainer>
  );
}

function WorkspacePanel() {
  return (
    <div className="workspace-panel">
      <BreakoutPanel />

      <section className="metric-band">
        {headlineMetrics.map((stat) => (
          <article className="metric-cell" key={stat.label}>
            <div className="metric-symbol">
              <stat.icon aria-hidden="true" size={16} strokeWidth={2} />
            </div>
            <div>
              <p>{stat.label}</p>
              <div className="metric-line">
                <strong>{stat.value}</strong>
                {stat.delta ? <span>{stat.delta}</span> : null}
              </div>
              <small>{stat.note}</small>
            </div>
          </article>
        ))}
      </section>

      <section className="surface primary-surface">
        <div className="surface-header">
          <div className="surface-title">
            <p className="eyebrow">Views, last 30 days</p>
            <div className="headline-row">
              <strong>{formatNumber(totalViews)}</strong>
              <span className="lift-badge">+{viewsChange}% vs previous 30 days</span>
            </div>
          </div>

          <div className="control-cluster" aria-label="Analytics controls">
            <button className="pill-select" type="button">TikTok</button>
            <div className="range-shell">
              {["LIVE", "7d", "14d", "30d", "All Time"].map((range) => (
                <button
                  className={range === "30d" ? "range-chip active" : "range-chip"}
                  key={range}
                  type="button"
                >
                  {range}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Separator />

        <div className="surface-grid">
          <div className="visual-pane">
            <div className="legend-strip">
              <span><i />Views</span>
              <span><i className="dot-marker" />Posts</span>
            </div>
            <SignalGraph />
          </div>

          <aside className="side-pane">
            <div className="side-pane-header">
              <div>
                <h2>Social Platforms</h2>
                <p>1 of 9 platforms connected</p>
              </div>
              <button className="ghost-action" type="button">
                <Plus aria-hidden="true" size={14} strokeWidth={2} />
                Connect
              </button>
            </div>
            <Separator />
            <div className="source-grid">
              <div className="source-grid-head">
                <span>Platform</span>
                <span>Followers</span>
                <span>Views</span>
                <span>Posts</span>
              </div>
              {sourceRows.map((row) => (
                <div className={row.connected ? "source-row" : "source-row disconnected"} key={row.platform}>
                  <div className="source-name">
                    <span className="source-mark">
                      <Image
                        src={row.logo}
                        alt={`${row.platform} logo`}
                        width={18}
                        height={18}
                      />
                    </span>
                    <div>
                      <strong>{row.platform}</strong>
                      <small>{row.handle}</small>
                    </div>
                  </div>
                  <span>{row.followers}</span>
                  <span>{row.views}</span>
                  <span>{row.posts}</span>
                </div>
              ))}
            </div>
            <Separator />
            <div className="side-pane-footer">
              <span>Your breakout is only on TikTok</span>
              <button type="button">
                Cross-post it
                <ArrowUpRight aria-hidden="true" size={14} strokeWidth={2} />
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}

function ArchivePanel() {
  return (
    <section className="archive-panel">
      <div className="archive-tools">
        <div>
          <h2>Posts</h2>
          <p>Each post compared with your typical TikTok post ({formatNumber(breakout.typicalViews)} views).</p>
        </div>
        <div className="search-shell">
          <Search aria-hidden="true" size={15} strokeWidth={2} />
          <span>Search posts...</span>
        </div>
      </div>
      <div className="archive-grid">
        <div className="archive-head">
          <span>Post</span>
          <span>Views</span>
          <span>vs typical</span>
          <span>Likes</span>
          <span>Comments</span>
          <span>Shares</span>
        </div>
        {historyRows.map((post) => (
          <div className={post.isBreakout ? "archive-row is-breakout" : "archive-row"} key={post.title}>
            <div>
              <strong>{post.title}</strong>
              <small>
                {post.isBreakout ? <span className="row-badge">Breaking out</span> : null}
                TikTok · {post.date}
              </small>
            </div>
            {/* data-label is shown above each number on narrow screens. */}
            <span data-label="Views">{formatNumber(post.views)}</span>
            <span className={post.isBreakout ? "ratio-cell up" : "ratio-cell"} data-label="vs typical">
              {formatRatio(post.views / breakout.typicalViews)}
            </span>
            <span data-label="Likes">{post.likes}</span>
            <span data-label="Comments">{post.comments}</span>
            <span data-label="Shares">{post.shares}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AnalyticsDashboard() {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("overview");

  return (
    <main className="analytics-page">
      <AppSidebar />
      <div className="analytics-container">
        <div className="page-header">
          <div className="title-block">
            <h1>Analytics</h1>
            <Separator />
          </div>

          <div className="tab-toggle" role="tablist" aria-label="Analytics sections">
            <button
              aria-selected={activeTab === "overview"}
              className={activeTab === "overview" ? "tab-button active" : "tab-button"}
              onClick={() => setActiveTab("overview")}
              role="tab"
              type="button"
            >
              Overview
            </button>
            <button
              aria-selected={activeTab === "posts"}
              className={activeTab === "posts" ? "tab-button active" : "tab-button"}
              onClick={() => setActiveTab("posts")}
              role="tab"
              type="button"
            >
              Posts
            </button>
          </div>
        </div>

        {activeTab === "posts" ? (
          <div className="analytics-note">
            <span>
              <Info aria-hidden="true" size={14} strokeWidth={2} />
              Data as of the latest TikTok sync. Connect more platforms to compare across them.
            </span>
          </div>
        ) : null}

        {activeTab === "overview" ? <WorkspacePanel /> : <ArchivePanel />}
      </div>
    </main>
  );
}
