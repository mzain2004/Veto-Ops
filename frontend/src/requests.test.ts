import { describe as group, expect, it } from 'vitest'
import { explain } from './api'
import { argumentsOf, clock, describe, eventName, reveal, secondsLeft } from './requests'

group('describe', () => {
  it('says what a request wants', () => {
    expect(describe({ tool: 'kubectl_delete', resource: 'deployment/checkout', namespace: 'shop' })).toBe('Delete deployment/checkout in shop')
    expect(describe({ tool: 'helm_upgrade', resource: '', namespace: 'default' })).toBe('helm_upgrade a resource in default')
  })
})

group('argumentsOf', () => {
  it('lists the arguments of the call', () => {
    const payload = JSON.stringify({ params: { arguments: { namespace: 'shop', replicas: 0 } } })
    expect(argumentsOf(payload)).toEqual([['namespace', 'shop'], ['replicas', '0']])
  })
  it('gives up on anything else', () => {
    expect(argumentsOf('{')).toBeNull()
    expect(argumentsOf('{"params":{"arguments":[1]}}')).toBeNull()
  })
})

group('reveal', () => {
  it('shows hidden characters and leaves normal text alone', () => {
    expect(reveal('prod\u202e\u200b')).toBe('prod\\u202e\\u200b')
    expect(reveal('name: chéckout\n\tport: 80')).toBe('name: chéckout\n\tport: 80')
  })
})

group('time', () => {
  it('reads server times as UTC and never goes below zero', () => {
    const now = Date.UTC(2026, 0, 1, 12, 0, 0)
    expect(secondsLeft('2026-01-01T12:01:05', now)).toBe(65)
    expect(secondsLeft('2026-01-01T11:00:00', now)).toBe(0)
    expect(clock(65)).toBe('1:05')
  })
})

group('eventName', () => {
  it('reads both styles', () => {
    expect(eventName('EXECUTION_STARTED')).toBe('Execution started')
    expect(eventName('ProxyRequestReceived')).toBe('Proxy request received')
  })
})

group('explain', () => {
  it('uses the words of the server when there are any', () => {
    expect(explain('{"detail":"Unauthorized"}', 401)).toBe('Unauthorized')
    expect(explain('{"message":"expired request"}', 410)).toBe('expired request')
    expect(explain('{"detail":[{"loc":["body","email"],"msg":"is required"}]}', 422)).toBe('email: is required')
    expect(explain('<html>', 502)).toBe('The proxy has a problem (error 502).')
  })
})
