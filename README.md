# LLM Internals

Follow **“The capital of France is”** through a tiny transformer that predicts
` Paris`, `.`, then `<end>`. This is a teaching model, not a pretrained LLM,
a model API call, or a record of private thoughts. All calculations run in the
browser using hand-set weights. No account, API key or external service is needed.

## Run locally

Use Node.js 22.12+ and npm. In the repository root:

```sh
npm ci
npm run dev
```

Open the URL Vite prints (normally `http://localhost:5173`). To check the
production build, run `npm run build` and then `npm run preview`.

## Try it

1. Select a token to see its exact text, ID and position. A `·` represents one
   space. Compare the IDs for `·is` and `·France` with their positions.
2. Use **Next step** or any stage of the diagram. Compare vectors, choose
   a query token, and switch attention layers. Open **Show calculation** to
   see the values behind the diagram.
3. Change the temperature. The probabilities move, but the highest score
   stays highest, so greedy decoding still chooses the same token.
4. At **Generation**, generate one token at a time. Return to earlier stages
   to inspect the longer input. Undo a token, or switch to Italy or Japan
   in the prompt menu to restart with a different country.

**Play walkthrough** advances automatically. Pause with the same button or
interact with an inspector. The guide opens with a button and closes with
Escape. The interface supports keyboard navigation and reduced motion.

## What the model computes

`model.js` supplies the entire numerical trace. Its fixed vocabulary
recognizes only the examples in the prompt menu and their continuations.
Unlike real subword tokenizers, this one mostly matches complete words.

- Look up an eight-number vector by token ID. Add `0.05 × position` to
  the last coordinate, starting at position zero.
- In each of three blocks, take query coordinates 6 and 8, key coordinates
  7 and 8 (one-based), and the whole input as the value. Apply softmax to
  `dot(query, key) / sqrt(2)` over the current and earlier positions only.
- Compute the context as the weighted sum of visible values. Add it to the
  input with gain 0.36, 0.30 or 0.24 respectively. For this toy feed-forward
  update, add 4% of the positive part of each resulting coordinate.
- Scale and shift the first five coordinates of the last output vector to
  produce scores for Paris, Rome, Tokyo, a period and the end marker.
  Apply softmax at the chosen temperature and append the leading token.
  The end marker is displayed for inspection but is not printed as text
  or fed back to the model. The demo has a six-token safety limit.

Unlike most production transformers, the toy model has no learned
projections, layer normalization or large feed-forward networks. The
country and city features are explicitly designed for these examples.
Values are rounded only for display.

## Test

```sh
npm test                   # Node tests for the math and decoding
npx playwright install chromium
npm run test:ui            # starts Vite if needed
```

With Chrome already installed, use `PLAYWRIGHT_CHANNEL=chrome npm run test:ui`
instead of installing Chromium. The browser tests cover controls, playback,
keyboard navigation, generation, mobile layout and axe accessibility scans.
