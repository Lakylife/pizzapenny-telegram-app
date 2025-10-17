import { describe, it, expect } from 'vitest'

describe('environment', () => {
  it('exposes Vite env at runtime', () => {
    expect(import.meta.env).toBeDefined()
  })
})

