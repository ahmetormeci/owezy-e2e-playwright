import { test as base, expect, type BrowserContext } from "@playwright/test";

// Contexts opened during a test are closed automatically when it ends.
const openContexts: BrowserContext[] = [];

export function trackContext(context: BrowserContext) {
  openContexts.push(context);
}

export const test = base.extend<{ closeTrackedContexts: void }>({
  closeTrackedContexts: [
    async ({}, use) => {
      await use();
      await Promise.all(openContexts.splice(0).map((context) => context.close()));
    },
    { auto: true },
  ],
});

export { expect };
