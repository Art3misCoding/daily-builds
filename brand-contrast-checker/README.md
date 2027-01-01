# Brand Contrast Checker

Checks every pair of colors in a brand palette for readable contrast. When a pair fails, it suggests the closest shade that passes. It runs in the browser and as a command that can fail a build.

![Brand Contrast Checker showing a grid of color pairs and the closest shades that pass](https://brettwarnebold.com/wp-content/uploads/2027/01/Brand-Contrast-Checker-Lab-Project-By-Brett-Warnebold.webp)

- [View the demo](https://art3miscoding.github.io/daily-builds/brand-contrast-checker/demo/) (the sample brand is made up)
- Built with JavaScript, HTML and CSS, with no build step and no dependencies
- The command needs Node 20 or later

## How It Works

1. **It reads the palette you already have.** Paste CSS variables, Sass, Elementor global colors or a plain list. A color it can't check, such as a see-through one, is listed instead of being dropped.
2. **It measures every pair.** The ratio comes from the WCAG 2.2 formula: 4.5 for body text, 3 for large text and icons, and 7 for the strict AAA level. Ratios are cut to two decimals, never rounded, so 4.499 can't show up as a pass.
3. **It looks for the closest shade that passes.** In the OKLCH color space, it moves the color lighter and darker while keeping the same hue, then picks the smaller change. Every suggestion is checked again as its final hex code.
4. **It shows the side effects.** Changing one brand color affects every pair that uses it, so each suggestion says which other pairs start or stop passing. It also warns when the new shade looks like a different color.
5. **It edits only the color.** Using a suggestion swaps that one value in your text and leaves the names, comments and layout alone.

## Use It

Open the demo and paste your colors. **Copy report** gives you a Markdown table for a ticket or a style guide, and **Copy link** puts the palette in the address so you can share it. Nothing is sent to a server.

### Check Colors In A Build

List the pairs the site really uses. `use` can be `body`, `large` or `enhanced`.

```json
[
  { "text": "Ink", "background": "Cream", "use": "body" },
  { "text": "Cream", "background": "Poppy", "use": "large" }
]
```

```
node check.mjs sample/brand.css sample/pairs.json
```

```
FAIL  3.58  Lagoon on Cream (body, needs 4.5)
      Closest Lagoon that passes: #007f7b
```

The command exits with 1 when a pair fails and 2 when it can't read the files. The sample has one failing pair on purpose.

## Good To Know

- Contrast is one part of accessibility. Passing here doesn't make a page accessible on its own.
- Large text means 24px and up, or about 18.7px and up in bold.
- Named colors such as `red`, and newer formats such as `oklch()`, aren't read yet.

## Tests

```
node --test tests/run.mjs
```

The tests cover color formats, known WCAG ratios, rounding, suggested shades for 60 random pairings at every level, side effects, editing a palette in place and the command's exit codes.

## Credits

The starting idea was freeCodeCamp's [Build a Color Picker App](https://www.freecodecamp.org/learn) lab. This version adds palette reading, contrast checks, shade suggestions and a build check. The OKLab color conversion uses [Björn Ottosson's published formulas](https://bottosson.github.io/posts/oklab/).

Licensed under MIT.
