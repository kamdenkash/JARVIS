interface ModelContextTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  execute: (input: Record<string, unknown>) => Promise<string>
}

interface Document {
  modelContext?: {
    registerTool(tool: ModelContextTool, options?: { signal?: AbortSignal }): Promise<void>
  }
}

interface DeviceOrientationEvent {
  webkitCompassHeading?: number
}
