import { useId } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DetectedChange } from "@/types/domain";

interface GovernanceChartsProps {
  changes: DetectedChange[];
}

/**
 * Restrained governance charts adapted from the supplied Recharts Dotted Bar
 * Chart and Donut Chart snippets. Uses 100% real backend counts and unique SVG
 * pattern IDs via React useId().
 */
export function DepartmentImpactsBarChart({ changes }: GovernanceChartsProps) {
  const patternId = `pcd-dots-${useId().replace(/:/g, "")}`;

  const counts = new Map<string, number>([
    ["Design", 0],
    ["Marketing", 0],
    ["Sales", 0],
    ["Commercial", 0],
  ]);

  for (const chg of changes) {
    if (chg.status === "unchanged") continue;
    for (const imp of chg.impacts) {
      counts.set(imp.department, (counts.get(imp.department) ?? 0) + 1);
    }
  }

  const data = Array.from(counts.entries())
    .filter(([, count]) => count > 0)
    .map(([department, count]) => ({ department, count }));

  if (data.length === 0) return null;

  return (
    <div className="rounded-[10px] border border-[#DFE1DC] bg-white p-4 shadow-sheet space-y-3">
      <div>
        <h3 className="text-[13px] font-semibold text-[#252D2B]">
          Impacts by department
        </h3>
        <p className="text-[11.5px] text-[#777D77]">
          Detected change impacts across active briefs
        </p>
      </div>
      <div className="h-[190px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
            <defs>
              <pattern
                id={patternId}
                x="0"
                y="0"
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill="#789581" opacity="0.14" />
                <circle cx="3" cy="3" r="1.3" fill="#789581" opacity="0.9" />
              </pattern>
            </defs>
            <XAxis
              dataKey="department"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#777D77", fontSize: 11.5 }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#949993", fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: "#F4F3EF" }}
              contentStyle={{
                borderRadius: 8,
                border: "1px solid #DFE1DC",
                backgroundColor: "#FFFFFF",
                fontSize: 12,
                color: "#252D2B",
                boxShadow: "0 8px 24px -8px rgba(37,45,43,0.12)",
              }}
            />
            <Bar
              dataKey="count"
              name="Impacts"
              fill={`url(#${patternId})`}
              stroke="#789581"
              strokeWidth={1}
              radius={[5, 5, 0, 0]}
              maxBarSize={42}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ReviewStatusDonutChart({ changes }: GovernanceChartsProps) {
  const stripeId = `pcd-stripe-${useId().replace(/:/g, "")}`;

  const pending = changes.filter((c) => c.status === "pending").length;
  const approved = changes.filter((c) => c.status === "approved").length;
  const rejected = changes.filter((c) => c.status === "rejected").length;
  const total = pending + approved + rejected;

  if (total === 0) return null;

  const data = [
    { name: "Pending", value: pending, fill: "#B58B43", dot: "#B58B43" },
    { name: "Approved", value: approved, fill: "#789581", dot: "#789581" },
    { name: "Rejected", value: rejected, fill: `url(#${stripeId})`, dot: "#B06055" },
  ].filter((d) => d.value > 0);

  return (
    <div className="rounded-[10px] border border-[#DFE1DC] bg-white p-4 shadow-sheet space-y-3">
      <div>
        <h3 className="text-[13px] font-semibold text-[#252D2B]">
          Review status
        </h3>
        <p className="text-[11.5px] text-[#777D77]">
          {total} {total === 1 ? "change" : "changes"} in governance queue
        </p>
      </div>
      <div className="h-[168px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <defs>
              <pattern
                id={stripeId}
                patternUnits="userSpaceOnUse"
                width="6"
                height="6"
              >
                <rect width="6" height="6" fill="#B06055" opacity="0.28" />
                <path
                  d="M0,6 L6,0 M-2,2 L2,-2 M4,8 L8,4"
                  stroke="#B06055"
                  strokeWidth="1.2"
                  opacity="0.85"
                />
              </pattern>
            </defs>
            <Tooltip
              contentStyle={{
                borderRadius: 8,
                border: "1px solid #DFE1DC",
                backgroundColor: "#FFFFFF",
                fontSize: 12,
                color: "#252D2B",
                boxShadow: "0 8px 24px -8px rgba(37,45,43,0.12)",
              }}
            />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={44}
              outerRadius={66}
              cornerRadius={4}
              paddingAngle={3}
              stroke="#FFFFFF"
              strokeWidth={2}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12px] text-[#5E6560]">
        {data.map((item) => (
          <span key={item.name} className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: item.dot }}
              aria-hidden="true"
            />
            <span>{item.name}</span>
            <span className="tabular-nums font-medium text-[#252D2B]">
              {item.value}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
