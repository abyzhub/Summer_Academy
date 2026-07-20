"use client";

import React from "react";

export interface RadarSkillItem {
  name: string;
  proficiency: number; // 0 to 100
}

interface Props {
  skills: RadarSkillItem[];
  size?: number;
}

export function SkillRadarChart({ skills, size = 300 }: Props) {
  if (!skills || skills.length === 0) {
    return (
      <div className="h-[260px] flex items-center justify-center text-xs text-muted-foreground font-medium border border-dashed border-border rounded-xl">
        No skill proficiency data recorded yet.
      </div>
    );
  }

  const center = size / 2;
  const radius = center - 45;
  const totalAxes = skills.length;
  const angleStep = (Math.PI * 2) / totalAxes;

  // Helper to convert polar coordinates to SVG points
  const getCoordinates = (index: number, valPercent: number) => {
    const angle = index * angleStep - Math.PI / 2;
    const r = (valPercent / 100) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return { x, y };
  };

  // Concentric background webs (20%, 40%, 60%, 80%, 100%)
  const webLevels = [20, 40, 60, 80, 100];

  const webPolygons = webLevels.map((level) => {
    const points = skills
      .map((_, i) => {
        const { x, y } = getCoordinates(i, level);
        return `${x},${y}`;
      })
      .join(" ");
    return { level, points };
  });

  // Value polygon points
  const polygonPoints = skills
    .map((skill, i) => {
      const { x, y } = getCoordinates(i, Math.max(10, skill.proficiency));
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="flex flex-col items-center justify-center relative">
      <svg width={size} height={size} className="overflow-visible">
        {/* Background concentric web polygons */}
        {webPolygons.map(({ level, points }) => (
          <polygon
            key={level}
            points={points}
            className="fill-none stroke-border/60"
            strokeWidth={level === 100 ? "1.5" : "1"}
            strokeDasharray={level < 100 ? "3,3" : undefined}
          />
        ))}

        {/* Axis Lines */}
        {skills.map((_, i) => {
          const { x, y } = getCoordinates(i, 100);
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              className="stroke-border/60"
              strokeWidth="1"
            />
          );
        })}

        {/* Skill Value Fill Polygon */}
        <polygon
          points={polygonPoints}
          className="fill-primary/25 stroke-primary"
          strokeWidth="2.5"
        />

        {/* Vertex Dots & Axis Labels */}
        {skills.map((skill, i) => {
          const point = getCoordinates(i, Math.max(10, skill.proficiency));
          const labelPoint = getCoordinates(i, 118);

          return (
            <g key={skill.name}>
              {/* Point marker */}
              <circle
                cx={point.x}
                cy={point.y}
                r="4.5"
                className="fill-primary stroke-background"
                strokeWidth="2"
              />

              {/* Axis Label */}
              <text
                x={labelPoint.x}
                y={labelPoint.y}
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-foreground text-[10px] font-extrabold"
              >
                {skill.name} ({Math.round(skill.proficiency)}%)
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
