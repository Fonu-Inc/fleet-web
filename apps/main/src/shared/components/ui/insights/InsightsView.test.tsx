import {
  render, screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import {
  describe, expect, it,
} from "vitest";

import { InsightsView } from "./InsightsView";

function renderView(loading: boolean) {
  return render(
    <MemoryRouter>
      <InsightsView
        kind="driver"
        title="Driver Insights"
        description="Your driving"
        subjects={[]}
        loading={loading}
        individual
      />
    </MemoryRouter>,
  );
}

describe(
  "insightsView",
  () => {
    it(
      "shows a loading state, not the empty state, until the first fetch settles",
      () => {
        renderView(true);

        expect(screen.getByTestId("insights-loading")).toBeInTheDocument();
        expect(screen.queryByText("No insights yet")).not.toBeInTheDocument();
      },
    );

    it(
      "shows the empty state once loaded with nothing recorded",
      () => {
        renderView(false);

        expect(screen.queryByTestId("insights-loading")).not.toBeInTheDocument();
        expect(screen.getByText("No insights yet")).toBeInTheDocument();
      },
    );
  },
);
