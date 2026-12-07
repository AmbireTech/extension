// jest-environment-jsdom doesn't expose TextEncoder/TextDecoder, which viem needs at import time
const { TextEncoder, TextDecoder } = require('node:util')

global.TextEncoder = global.TextEncoder || TextEncoder
global.TextDecoder = global.TextDecoder || TextDecoder

// The haptics service only has `.native` and `.web` files, which jest doesn't resolve
jest.mock('@common/services/haptics', () => ({
  playHaptic: jest.fn(),
  isHapticsEnabled: jest.fn(() => false),
  setHapticsEnabled: jest.fn()
}))
