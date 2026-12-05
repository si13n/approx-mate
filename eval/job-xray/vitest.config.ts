import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["eval/job-xray/live.eval.ts"],
    testTimeout: 600_000,
  },
})
