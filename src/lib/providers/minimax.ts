export const MINIMAX_OPENAI_BASE_URL = 'https://api.minimax.io/v1'
export const MINIMAX_CN_OPENAI_BASE_URL = 'https://api.minimaxi.com/v1'
export const MINIMAX_ANTHROPIC_BASE_URL = 'https://api.minimax.io/anthropic'
export const MINIMAX_CN_ANTHROPIC_BASE_URL = 'https://api.minimaxi.com/anthropic'

export type MiniMaxReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export function isMiniMaxAnthropicEndpoint(endpoint: string | null | undefined): boolean {
  return (endpoint || '').trim().replace(/\/+$/, '').toLowerCase().endsWith('/anthropic')
}

/**
 * MiniMax M4 and M3.1-Flash use adaptive thinking. The OpenAI-compatible API uses
 * reasoning_effort, while the Anthropic-compatible API uses output_config.effort.
 * The app's thinking control exposes low/medium/high; an unset value keeps the
 * documented default of max. M3 intentionally receives no effort field.
 */
export function resolveMiniMaxReasoningEffort(
  model: string | null | undefined,
  thinkingLevel: string | null | undefined,
): MiniMaxReasoningEffort | null {
  const id = model?.trim().toLowerCase()
  if (id !== 'minimax-m4' && id !== 'minimax-m3.1-flash') return null
  if (thinkingLevel === 'xhigh' || thinkingLevel === 'max') return thinkingLevel
  if (thinkingLevel === 'medium' || thinkingLevel === 'high') return thinkingLevel
  return thinkingLevel === 'low' || thinkingLevel === 'minimal' ? 'low' : 'max'
}
