import { serve } from './serve.mjs'
await serve(+process.argv[2] || 4871)
