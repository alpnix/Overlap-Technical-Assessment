"use client";

import { useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis
} from "recharts";
import { ArrowUpRight, Check, Clock3, ListChecks, TrendingDown, TrendingUp, X } from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from "./ui/chart";
import {
  formatDateTime,
  formatDuration,
  formatNumber,
  formatTime,
  getBreakout
} from "../lib/breakout";

const breakout = getBreakout();

const curveConfig = {
  views: {
    label: "This post",
    color: "var(--chart-1)"
  },
  typical: {
    label: "Typical post",
    color: "var(--muted)"
  }
} satisfies ChartConfig;

function hoursLabel(hour: number) {
  return hour === breakout.hoursLive ? "Now" : `${Math.round(hour)}h after posting`;
}

function ViewsCurveChart() {
  const lastPoint = breakout.curve[breakout.curve.length - 1];

  return (
    <ChartContainer
      aria-label="Views since posting, this post compared with a typical post"
      className="post-curve"
      config={curveConfig}
    >
      <AreaChart data={breakout.curve} margin={{ bottom: 0, left: 4, right: 12, top: 22 }}>
        <defs>
          <linearGradient id="curve-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%" stopColor="var(--color-views)" stopOpacity={0.28} />
            <stop offset="90%" stopColor="var(--color-views)" stopOpacity={0.03} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          axisLine={false}
          dataKey="hour"
          domain={[0, Math.ceil(breakout.closesAtHour) + 2]}
          tick={{ fill: "var(--muted)", fontSize: 11 }}
          tickFormatter={(hour: number) => `${hour}h`}
          tickLine={false}
          tickMargin={8}
          ticks={[0, 6, 12, 18, 24]}
          type="number"
        />
        <YAxis domain={[0, "dataMax + 1500"]} hide />
        <ChartTooltip
          content={({ active, label, payload }) => (
            <ChartTooltipContent active={active} label={hoursLabel(Number(label))} payload={payload} />
          )}
          cursor={{ stroke: "var(--border)", strokeDasharray: "4 4" }}
        />
        <ReferenceLine
          label={{
            value: "Closes",
            position: "top",
            fill: "var(--live-fg)",
            fontSize: 11
          }}
          stroke="var(--live-fg)"
          strokeDasharray="4 4"
          x={breakout.closesAtHour}
        />
        <Area
          dataKey="typical"
          fill="none"
          stroke="var(--color-typical)"
          strokeDasharray="4 4"
          strokeWidth={1.5}
          type="monotone"
        />
        <Area
          dataKey="views"
          fill="url(#curve-fill)"
          fillOpacity={1}
          stroke="var(--color-views)"
          strokeWidth={2.5}
          type="monotone"
        />
        <ReferenceDot
          fill="var(--color-views)"
          label={{ value: "Now", position: "bottom", fill: "var(--foreground)", fontSize: 11 }}
          r={4}
          stroke="var(--card)"
          strokeWidth={2}
          x={lastPoint.hour}
          y={lastPoint.views}
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function BreakoutPanel() {
  // Frontend-only demo: "adding to plan" just marks the action as done.
  const [planned, setPlanned] = useState<string[]>([]);
  // Native <dialog>: showModal() gives Esc-to-close and keeps keyboard focus
  // inside the drawer without extra code.
  const drawerRef = useRef<HTMLDialogElement>(null);

  const togglePlanned = (id: string) =>
    setPlanned((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );

  const { momentum } = breakout;
  const MomentumIcon = momentum.isTailingOff ? TrendingDown : TrendingUp;

  return (
    <section className="breakout" aria-label="Breaking out post">
      <div className="breakout-media">
        {/* The mp4 is ~95 MB, so nothing downloads until the user presses play. */}
        <video
          className="breakout-video"
          controls
          muted
          playsInline
          poster={breakout.thumbnailUrl}
          preload="none"
          src={breakout.mediaUrl}
        />
      </div>

      <div className="breakout-body">
        <header className="breakout-header">
          <div className="breakout-meta">
            <span className="live-pill">
              <i aria-hidden="true" />
              Breaking out
            </span>
            <span>
              {breakout.platform} · {breakout.handle} · {formatDateTime(breakout.postedAt)}
            </span>
          </div>
          <div className="breakout-header-actions">
            <a className="breakout-link" href={breakout.postUrl} rel="noreferrer" target="_blank">
              View on {breakout.platform}
              <ArrowUpRight aria-hidden="true" size={13} strokeWidth={2} />
            </a>
            <button
              className="steps-button"
              onClick={() => drawerRef.current?.showModal()}
              type="button"
            >
              <ListChecks aria-hidden="true" size={15} strokeWidth={2} />
              Next steps
              <span className="steps-count">{breakout.actions.length}</span>
            </button>
          </div>
        </header>

        <p className="breakout-caption" title={breakout.caption}>
          {breakout.caption}
        </p>

        <div className="stat-row">
          {breakout.stats.map((stat) => (
            <div className="stat-cell" key={stat.label}>
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
              {stat.ratio ? (
                <em className={`ratio-badge tone-${stat.tone}`}>{stat.ratio} typical</em>
              ) : null}
            </div>
          ))}
        </div>

        <div className="post-chart">
          <div className="post-chart-header">
            <div>
              <h3>Views since posting</h3>
              <div className="curve-legend">
                <span><i />This post</span>
                <span><i className="dashed" />Typical post</span>
              </div>
            </div>
            <div className="post-chart-chips">
              <span className="chip">
                <MomentumIcon aria-hidden="true" size={14} strokeWidth={2} />
                {momentum.isTailingOff ? "Cooling off" : "Climbing"} ·{" "}
                {formatNumber(momentum.recentViewsPerHour)} views/h
              </span>
              <span className="chip">
                <Clock3 aria-hidden="true" size={14} strokeWidth={2} />
                {formatTime(momentum.windowClosesAt)} · {formatDuration(momentum.minutesLeft)} left
              </span>
            </div>
          </div>
          <ViewsCurveChart />
          <small className="post-chart-note">
            Curve estimated from total views and current pace.
          </small>
        </div>
      </div>

      <dialog
        aria-labelledby="next-steps-title"
        className="steps-drawer"
        // A click on the backdrop lands on the <dialog> itself: close it.
        onClick={(event) => event.target === event.currentTarget && drawerRef.current?.close()}
        ref={drawerRef}
      >
        {/* Fills the drawer, so only clicks on the backdrop reach the <dialog>. */}
        <div className="steps-drawer-inner">
          <div className="steps-drawer-header">
            <div>
              <h3 id="next-steps-title">Next steps</h3>
              <p>
                For your {breakout.platform} post breaking out at {breakout.stats[0].ratio} typical views
              </p>
            </div>
            <button
              aria-label="Close"
              className="drawer-close"
              onClick={() => drawerRef.current?.close()}
              type="button"
            >
              <X aria-hidden="true" size={16} strokeWidth={2} />
            </button>
          </div>
          <ol>
            {breakout.actions.map((action, index) => {
              const isPlanned = planned.includes(action.id);
              return (
                <li key={action.id}>
                  <span className="action-step">{index + 1}</span>
                  <div>
                    <strong>{action.title}</strong>
                    <span className="action-tag">{action.tag}</span>
                    <p>{action.detail}</p>
                    <button
                      aria-pressed={isPlanned}
                      className={isPlanned ? "action-button done" : "action-button"}
                      onClick={() => togglePlanned(action.id)}
                      type="button"
                    >
                      {isPlanned ? (
                        <>
                          <Check aria-hidden="true" size={14} strokeWidth={2.2} />
                          Planned
                        </>
                      ) : (
                        action.cta
                      )}
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </dialog>
    </section>
  );
}
