const VERBS: Record<string, string> = {
  kubectl_apply: 'Apply',
  kubectl_create: 'Create',
  kubectl_delete: 'Delete',
  kubectl_patch: 'Patch',
  kubectl_replace: 'Replace',
  kubectl_scale: 'Scale',
}

interface Named {
  tool: string
  resource: string
  namespace: string
}

/** What a request wants, in words: "Delete deployment/checkout in shop". */
export function describe({ tool, resource, namespace }: Named): string {
  const verb = VERBS[tool] ?? tool
  return `${verb} ${resource || 'a resource'} in ${namespace}`
}

/** The arguments of the tool call, or null when the payload isn't a call with arguments. */
export function argumentsOf(payload: string): [string, string][] | null {
  try {
    const args = JSON.parse(payload)?.params?.arguments
    if (!args || typeof args !== 'object' || Array.isArray(args)) return null
    return Object.entries(args).map(([name, value]) => [name, typeof value === 'string' ? value : JSON.stringify(value, null, 2)])
  } catch {
    return null
  }
}

/**
 * Shows characters that could hide something from a reviewer: invisible ones, and
 * those that make text run the other way.
 */
export function reveal(text: string): string {
  return text.replace(
    /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )
}

/** The server sends UTC without saying so. */
export const time = (value: string) => new Date(/Z|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`)

export const secondsLeft = (expires: string, now: number) => Math.max(0, Math.ceil((time(expires).getTime() - now) / 1000))

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const dateTime = (value: string) =>
  time(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** "EXECUTION_STARTED" and "ExecutionStarted" both become "Execution started". */
export function eventName(type: string): string {
  const words = type.includes('_') || type === type.toUpperCase() ? type.split('_') : type.split(/(?=[A-Z])/)
  const text = words.join(' ').toLowerCase()
  return text[0].toUpperCase() + text.slice(1)
}
