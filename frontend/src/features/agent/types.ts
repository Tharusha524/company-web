export const AGENT_STATES = ['idle', 'listening', 'thinking', 'speaking', 'executing', 'error'] as const
export type AssistantState = (typeof AGENT_STATES)[number]
export type AnimationQuality = 'high' | 'medium' | 'low'
