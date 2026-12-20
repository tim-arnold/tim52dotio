import '@testing-library/jest-dom'
import { TextEncoder, TextDecoder } from 'node:util'

// jsdom doesn't expose TextEncoder/TextDecoder, which react-dom/server needs internally.
if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = TextEncoder
}
if (typeof global.TextDecoder === 'undefined') {
  global.TextDecoder = TextDecoder
}

// jsdom doesn't expose MessageChannel, which react-dom/server needs internally.
// A minimal synchronous polyfill is enough for renderToStaticMarkup in tests.
if (typeof global.MessageChannel === 'undefined') {
  class FakeMessagePort {
    onmessage = null
    postMessage(data) {
      setTimeout(() => {
        if (this._other && this._other.onmessage) {
          this._other.onmessage({ data })
        }
      }, 0)
    }
  }
  global.MessageChannel = class FakeMessageChannel {
    constructor() {
      this.port1 = new FakeMessagePort()
      this.port2 = new FakeMessagePort()
      this.port1._other = this.port2
      this.port2._other = this.port1
    }
  }
}

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
}

// Mock requestAnimationFrame. Must return the timer id (not undefined), or
// cancelAnimationFrame(id) below silently cancels nothing.
global.requestAnimationFrame = (callback) => {
  return setTimeout(callback, 0)
}

global.cancelAnimationFrame = (id) => {
  clearTimeout(id)
}

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // Deprecated
    removeListener: jest.fn(), // Deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
})

// Mock scrollTo
global.scrollTo = jest.fn()