import posthog from "posthog-js";

type PortfolioEvent =
  | "project_opened"
  | "portfolio_question_submitted"
  | "guide_opened";

export function capturePortfolioEvent(
  event: PortfolioEvent,
  properties?: Record<string, string>,
) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN || !process.env.NEXT_PUBLIC_POSTHOG_HOST) return;
  posthog.capture(event, properties);
}
