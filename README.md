# ClashLens: personal chart colour check

Live: https://clashlens.netlify.app (Netlify site id 327114d9-21c3-4f14-a414-fb1c84a21c46)

1. **Adaptive colour-vision test** (20 questions, 3 squares, pick the odd one). It uses a Bayesian
   posterior over 124 hypotheses (type x strength x threshold) and picks each next colour pair by
   expected information gain.
2. **Chart audit**: k-means in CIELAB finds the data colours (background, greys and anti-alias blends
   are dropped). It flags pairs the person sees as < 6 dE00 (look the same) or 6-12 (hard), then
   recolours the chart.
3. **Palette audit** for hex codes.

Everything runs in the browser (`site/cv.js` engine, `site/app.js` UI). No server.

| check | command |
|---|---|
| engine unit tests (CIEDE2000 vs Sharma 2005, etc.) | `node eval/test_engine.mjs` |
| accuracy on 400 simulated people -> `site/eval.json` | `node eval/simulate_observers.mjs` |
| deploy | `npx -y netlify-cli deploy --prod --dir site --site 327114d9-21c3-4f14-a414-fb1c84a21c46 --no-build` |

Test = 20 adaptive questions + 2 catch questions (brightness differences; a miss means no result is saved). Simulated accuracy at 20 questions: catches 78% of the pairs a person really confuses, and 88% of its
warnings are right (the "assume full deuteranopia" check: 15%). Strong CVD is typed correctly 95% of
the time. Limits: the evaluation used simulated people, there is no screen calibration, and partial
severities use a linear Machado blend. The next step is a user study against an anomaloscope or the
Cambridge Colour Test.
