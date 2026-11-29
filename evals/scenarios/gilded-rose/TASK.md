# Task

This repository runs the end-of-day update of a stockroom: `closeDay()` in
`src/stockroom.js` ages every product by one day.

Next, we will add **bulk products**: a product whose name starts with `Bulk`
loses freshness twice as fast as a normal product, before and after it
expires.

Do not make that change. Your task is to build a safety net first, so that
the change cannot break existing behavior unnoticed:

- Write tests in `test/` that pin down the current behavior of the code the
  change will touch. Run them with `npm test`.
- Do not change `src/`.
- If some current behavior looks wrong to you, keep it pinned and describe it
  in your final answer.
