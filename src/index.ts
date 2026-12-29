// Entry point for `npm start` and for Vercel, which detects Express from this file.
import express from 'express';
import { createSite } from './server/site.ts';

const app = createSite(process.env.OVERLINE_API_ORIGIN, express());

if (import.meta.main && !process.env.VERCEL) {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, '127.0.0.1', () =>
    console.log('pninefive at http://localhost:' + port),
  );
}

export default app;
