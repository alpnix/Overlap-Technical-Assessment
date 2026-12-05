"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Clock3, TrendingDown, TrendingUp } from "lucide-react";
import {
  formatDateTime,
  formatDuration,
  formatNumber,
  formatRatio,
  formatTime,
  getBreakout
} from "../lib/breakout";

const breakout = getBreakout();

export function BreakoutPanel() {
  // Frontend-only demo: "adding to plan" just marks the action as done.
  const [planned, setPlanned] = useState<string[]>([]);

  const togglePlanned = (id: string) =>
    setPlanned((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );

  const { momentum } = breakout;

  return (
    <section className="breakout" aria-labelledby="breakout-title">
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
        <div className="breakout-meta">
          <span className="live-pill">
            <i aria-hidden="true" />
            Breaking out
          </span>
          <span>
            {breakout.platform} · {breakout.handle}
          </span>
          <span>Posted {formatDateTime(breakout.postedAt)}</span>
        </div>

        <h2 id="breakout-title" className="breakout-headline">
          <strong>{formatRatio(breakout.viewsRatio)}</strong> your typical views
        </h2>
        <p className="breakout-summary">
          {formatNumber(breakout.views)} views on a clip where your typical {breakout.platform} post
          gets {formatNumber(breakout.typicalViews)} (based on your last {breakout.baselineSampleSize}{" "}
          posts).
        </p>
        <p className="breakout-caption">{breakout.caption}</p>

        <div className="signal-grid">
          {breakout.signals.map((signal) => (
            <div className={`signal-tile tone-${signal.tone}`} key={signal.label}>
              <span>{signal.label}</span>
              <strong>{signal.value}</strong>
              <small>{signal.detail}</small>
            </div>
          ))}
        </div>

        <div className="momentum-strip">
          <p>
            {momentum.isTailingOff ? (
              <TrendingDown aria-hidden="true" size={15} strokeWidth={2} />
            ) : (
              <TrendingUp aria-hidden="true" size={15} strokeWidth={2} />
            )}
            <span>
              <strong>{momentum.isTailingOff ? "Cooling off." : "Still climbing."}</strong> About{" "}
              {formatNumber(momentum.recentViewsPerHour)} views/hour now, vs{" "}
              {formatNumber(momentum.averageViewsPerHour)}/hour on average since posting.
            </span>
          </p>
          <span className="window-chip">
            <Clock3 aria-hidden="true" size={14} strokeWidth={2} />
            Window closes {formatTime(momentum.windowClosesAt)} · {formatDuration(momentum.minutesLeft)} left
          </span>
        </div>
      </div>

      <aside className="breakout-actions" aria-labelledby="next-actions-title">
        <div className="breakout-actions-header">
          <h3 id="next-actions-title">What to do next</h3>
          <a href={breakout.postUrl} target="_blank" rel="noreferrer">
            View on {breakout.platform}
            <ArrowUpRight aria-hidden="true" size={13} strokeWidth={2} />
          </a>
        </div>
        <ol>
          {breakout.actions.map((action, index) => {
            const isPlanned = planned.includes(action.id);
            return (
              <li key={action.id}>
                <span className="action-step">{index + 1}</span>
                <div>
                  <strong>{action.title}</strong>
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
                        Added to plan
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
      </aside>
    </section>
  );
}
