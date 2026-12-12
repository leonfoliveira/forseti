import { configureAxe } from "jest-axe";

/**
 * Runs axe-core with the WCAG 2.2 A and AA rules against rendered markup.
 * Colour contrast is left out because jsdom does not compute styles; it is checked against the theme tokens instead.
 */
const runAxe = configureAxe({
  runOnly: {
    type: "tag",
    values: [
      "wcag2a",
      "wcag2aa",
      "wcag21a",
      "wcag21aa",
      "wcag22aa",
      "best-practice",
    ],
  },
  rules: {
    "color-contrast": { enabled: false },
    // Components are rendered on their own, without the surrounding page
    region: { enabled: false },
    "landmark-one-main": { enabled: false },
    "page-has-heading-one": { enabled: false },
  },
});

/**
 * Checks the element for accessibility violations. axe schedules work with timers,
 * so it runs with real timers and puts the suite's fake timers back afterwards.
 */
export async function expectNoA11yViolations(element: Element) {
  jest.useRealTimers();
  try {
    expect(await runAxe(element)).toHaveNoViolations();
  } finally {
    jest.useFakeTimers();
  }
}
