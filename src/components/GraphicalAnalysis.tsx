import React from 'react';
import {
  BarChart3,
  Clock,
  Layers,
  PieChart,
  TrendingUp,
  Workflow,
} from 'lucide-react';
import type { AnalysisPayload } from '../shared/types';

interface GraphicalAnalysisProps {
  payload: AnalysisPayload;
  isDark: boolean;
}

export const GraphicalAnalysis: React.FC<GraphicalAnalysisProps> = ({ payload, isDark }) => {
  const {
    concepts,
    topicDistribution,
    timeline,
    numericalCharts,
    processDiagram,
    visualizationsAvailable,
  } = payload;

  const topConcepts = [...concepts]
    .sort((a, b) => b.importanceScore - a.importanceScore)
    .slice(0, 8);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Concept Importance Ranking */}
        {visualizationsAvailable.conceptImportance && topConcepts.length > 0 && (
          <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                  <TrendingUp className="w-4 h-4 text-zinc-500 dark:text-[#A1A1AA]" />
                  Concept Importance Ranking
                </div>
                <p className="text-xs text-zinc-500 dark:text-[#71717A] mt-0.5">
                  AI-estimated heuristic weight based on document emphasis and structural centrality.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {topConcepts.map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-zinc-800 dark:text-[#F5F5F5] truncate">
                      {c.name}
                    </span>
                    <span className="font-mono text-zinc-500 dark:text-[#A1A1AA] shrink-0">
                      {c.importanceScore}/100 · {c.sourcePage}
                    </span>
                  </div>
                  <div className="h-2 rounded bg-zinc-100 dark:bg-[#101112] overflow-hidden border border-black/5 dark:border-[#292C2E]">
                    <div
                      className="h-full rounded bg-zinc-800 dark:bg-zinc-300 transition-all duration-300"
                      style={{ width: `${Math.max(4, Math.min(100, c.importanceScore))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Topic Distribution */}
        {visualizationsAvailable.topicDistribution && topicDistribution.length > 0 && (
          <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                <PieChart className="w-4 h-4 text-zinc-500 dark:text-[#A1A1AA]" />
                Topic Distribution
              </div>
              <p className="text-xs text-zinc-500 dark:text-[#71717A] mt-0.5">
                {topicDistribution[0]?.methodExplanation ||
                  'Estimated thematic share across document sections.'}
              </p>
            </div>

            <div className="space-y-3">
              {topicDistribution.map((item, idx) => {
                const shades = isDark
                  ? ['#F5F5F5', '#D4D4D8', '#A1A1AA', '#71717A', '#52525B']
                  : ['#18181B', '#3F3F46', '#52525B', '#71717A', '#A1A1AA'];
                const barColor = shades[idx % shades.length];
                return (
                  <div key={`${item.topic}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-zinc-800 dark:text-[#F5F5F5] font-medium truncate">
                        {item.topic}
                      </span>
                      <span className="font-mono text-zinc-500 dark:text-[#A1A1AA] shrink-0">
                        {item.percentage}%
                      </span>
                    </div>
                    <div className="h-2 rounded bg-zinc-100 dark:bg-[#101112] overflow-hidden border border-black/5 dark:border-[#292C2E]">
                      <div
                        className="h-full rounded transition-all duration-300"
                        style={{
                          width: `${Math.max(4, Math.min(100, item.percentage))}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Real Numerical Data Charts (only rendered when extracted quantitative data exists) */}
      {visualizationsAvailable.dataAnalysis && numericalCharts.length > 0 && (
        <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
            <BarChart3 className="w-4 h-4 text-zinc-500 dark:text-[#A1A1AA]" />
            Document Quantitative Analysis
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {numericalCharts.map((chart, cIdx) => {
              const maxVal = Math.max(...chart.data.map((d) => Math.abs(d.value)), 1);
              return (
                <div
                  key={`${chart.title}-${cIdx}`}
                  className="rounded-lg border border-black/10 dark:border-[#292C2E] bg-zinc-50 dark:bg-[#141516] p-4 space-y-3"
                >
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                      {chart.title}
                    </h4>
                    <p className="text-[11px] text-zinc-500 dark:text-[#71717A]">
                      {chart.sourceNote}
                    </p>
                  </div>

                  {chart.chartType === 'line' ? (
                    <svg viewBox="0 0 360 150" className="w-full h-36">
                      <line
                        x1="28"
                        y1="120"
                        x2="340"
                        y2="120"
                        stroke={isDark ? '#292C2E' : '#E4E4E7'}
                        strokeWidth="1"
                      />
                      <polyline
                        fill="none"
                        stroke={isDark ? '#F5F5F5' : '#18181B'}
                        strokeWidth="2"
                        points={chart.data
                          .map((d, i) => {
                            const x =
                              chart.data.length === 1
                                ? 180
                                : 42 + (i / (chart.data.length - 1)) * 280;
                            const y = 112 - (d.value / maxVal) * 86;
                            return `${x},${y}`;
                          })
                          .join(' ')}
                      />
                      {chart.data.map((d, i) => {
                        const x =
                          chart.data.length === 1
                            ? 180
                            : 42 + (i / (chart.data.length - 1)) * 280;
                        const y = 112 - (d.value / maxVal) * 86;
                        return (
                          <g key={`${d.label}-${i}`}>
                            <circle cx={x} cy={y} r="3.8" fill={isDark ? '#F5F5F5' : '#18181B'} />
                            <text
                              x={x}
                              y={y - 8}
                              textAnchor="middle"
                              fontSize="9"
                              fill={isDark ? '#A1A1AA' : '#52525B'}
                              className="font-mono"
                            >
                              {d.value.toLocaleString()}
                            </text>
                            <text
                              x={x}
                              y="136"
                              textAnchor="middle"
                              fontSize="9"
                              fill={isDark ? '#71717A' : '#71717A'}
                            >
                              {d.label.slice(0, 12)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  ) : (
                    <div className="space-y-2">
                      {chart.data.map((d, i) => (
                        <div key={`${d.label}-${i}`} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-zinc-700 dark:text-[#A1A1AA] truncate">
                              {d.label}
                            </span>
                            <span className="font-mono text-zinc-900 dark:text-[#F5F5F5]">
                              {d.value.toLocaleString()}
                            </span>
                          </div>
                          <div className="h-2 rounded bg-zinc-200 dark:bg-[#101112] overflow-hidden">
                            <div
                              className="h-full rounded bg-zinc-800 dark:bg-zinc-200"
                              style={{ width: `${Math.max(4, (Math.abs(d.value) / maxVal) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Timeline (only when explicit dates/periods exist) */}
      {visualizationsAvailable.timeline && timeline.length > 0 && (
        <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
            <Clock className="w-4 h-4 text-zinc-500 dark:text-[#A1A1AA]" />
            Chronological Timeline
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {timeline.map((ev, idx) => (
              <div
                key={`${ev.dateOrPeriod}-${idx}`}
                className="rounded-lg border border-black/10 dark:border-[#292C2E] bg-zinc-50 dark:bg-[#141516] p-3.5 space-y-1.5"
              >
                <div className="text-xs font-mono text-zinc-500 dark:text-[#A1A1AA]">
                  {ev.dateOrPeriod} · {ev.pageRef}
                </div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                  {ev.title}
                </div>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                  {ev.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Process Diagram (only when explicit workflow/steps exist) */}
      {visualizationsAvailable.processDiagram && processDiagram.length > 0 && (
        <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
            <Workflow className="w-4 h-4 text-zinc-500 dark:text-[#A1A1AA]" />
            Process & Workflow Sequence
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {processDiagram.map((step, idx) => (
              <div
                key={step.id}
                className="rounded-lg border border-black/10 dark:border-[#292C2E] bg-zinc-50 dark:bg-[#141516] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-[#71717A]">
                  <span>{step.phase}</span>
                  <span>Step {idx + 1}</span>
                </div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                  {step.title}
                </div>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Chapter Structural Overview */}
      {visualizationsAvailable.chapterMap && payload.chapters.length > 0 && (
        <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
            <Layers className="w-4 h-4 text-zinc-500 dark:text-[#A1A1AA]" />
            Chapter & Section Architecture
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {payload.chapters.map((ch) => (
              <div
                key={ch.id}
                className="rounded-lg border border-black/10 dark:border-[#292C2E] bg-zinc-50 dark:bg-[#141516] p-3.5 space-y-1"
              >
                <div className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A]">
                  {ch.pageRange}
                </div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                  {ch.title}
                </div>
                <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                  {ch.summary}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
