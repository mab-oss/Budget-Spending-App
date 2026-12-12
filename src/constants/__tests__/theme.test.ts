import { BackgroundThemes, THEME_NAMES } from '../theme';

// theme.ts imports the app's global CSS, which Jest cannot parse.
jest.mock('@/global.css', () => ({}));

describe('BackgroundThemes', () => {
  it('has a light and a dark palette for every theme name', () => {
    for (const name of THEME_NAMES) {
      expect(BackgroundThemes[name].light).toBeDefined();
      expect(BackgroundThemes[name].dark).toBeDefined();
      expect(BackgroundThemes[name].light.background).toBeTruthy();
      expect(BackgroundThemes[name].dark.background).toBeTruthy();
    }
  });
});
