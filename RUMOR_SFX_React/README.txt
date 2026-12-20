Copy public/sfx and src/app/useGameSfx.ts into the matching folders in your project.
In src/app/App.tsx add this import:
import { useGameSfx } from './useGameSfx'

Inside App(), immediately after the useGameStore() line, add:
  useGameSfx(state)

Run npm run dev. Adjust levels in useGameSfx.ts.